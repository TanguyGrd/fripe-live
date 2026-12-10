"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { PartyPopper, ShoppingBag } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useServerClock } from "@/hooks/useServerClock";
import { useCountdown } from "@/hooks/useCountdown";
import { isNewerOrSame, useRealtimeTopic } from "@/hooks/useRealtimeTopic";
import { isAuthError, isPaymentMethodError, rpcErrorMessage } from "@/lib/rpc-errors";
import { formatEUR } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { VideoStage, type VideoStageHandle } from "@/components/live/VideoStage";
import { LiveHeader } from "@/components/live/LiveHeader";
import { PinnedProductCard } from "@/components/live/PinnedProductCard";
import { BuyerActionBar } from "@/components/live/BuyerActionBar";
import { LiveChatFeed, LiveChatInput } from "@/components/live/LiveChat";
import { CartPill } from "@/components/live/CartPill";
import { SellerToolbar } from "@/components/live/SellerToolbar";
import { QuickAddProductSheet, type QuickAddValues } from "@/components/live/QuickAddProductSheet";
import { ProductQueueSheet } from "@/components/live/ProductQueueSheet";
import { AddCardSheet } from "@/components/live/AddCardSheet";
import type { ChatMessage, DbChange, Live, Order, Product, PublicProfile, Viewer } from "@/types/app";

export type LiveRoomProps = {
  /** « seller » = studio du vendeur ; « viewer » = expérience spectateur/acheteur. */
  role: "seller" | "viewer";
  initialLive: Live;
  seller: PublicProfile;
  initialProducts: Product[];
  initialMessages: ChatMessage[];
  initialCart: Order | null;
  viewer: Viewer | null;
};

// ---------------------------------------------------------------------------
// État de la salle (réducteur alimenté par le serveur + le temps réel)
// ---------------------------------------------------------------------------
type State = {
  live: Live;
  products: Record<string, Product>;
  messages: ChatMessage[];
  cart: Order | null;
};

type Action =
  | { type: "live"; live: Live }
  | { type: "product"; product: Product }
  | { type: "productDeleted"; id: string }
  | { type: "message"; message: ChatMessage }
  | { type: "messageDeleted"; id: number }
  | { type: "cart"; order: Order }
  | { type: "resync"; live: Live; products: Product[]; messages: ChatMessage[]; cart: Order | null };

const MAX_MESSAGES = 60;

function byId(products: Product[]) {
  return Object.fromEntries(products.map((p) => [p.id, p]));
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "live":
      // Événement en retard (updated_at plus ancien) : ignoré
      return isNewerOrSame(action.live.updated_at, state.live.updated_at) ? { ...state, live: action.live } : state;
    case "product": {
      const prev = state.products[action.product.id];
      if (prev && !isNewerOrSame(action.product.updated_at, prev.updated_at)) return state;
      return { ...state, products: { ...state.products, [action.product.id]: action.product } };
    }
    case "productDeleted": {
      const products = { ...state.products };
      delete products[action.id];
      return { ...state, products };
    }
    case "message":
      if (state.messages.some((m) => m.id === action.message.id)) return state;
      return {
        ...state,
        messages: [...state.messages, action.message].sort((a, b) => a.id - b.id).slice(-MAX_MESSAGES),
      };
    case "messageDeleted":
      return { ...state, messages: state.messages.filter((m) => m.id !== action.id) };
    case "cart":
      if (action.order.live_id !== state.live.id) return state;
      if (state.cart && state.cart.id === action.order.id && !isNewerOrSame(action.order.updated_at, state.cart.updated_at)) {
        return state;
      }
      return { ...state, cart: action.order };
    case "resync":
      return {
        live: action.live,
        products: byId(action.products),
        messages: action.messages.slice(-MAX_MESSAGES),
        cart: action.cart,
      };
  }
}

// ---------------------------------------------------------------------------
// Composant
// ---------------------------------------------------------------------------
export function LiveRoom({ role, initialLive, seller, initialProducts, initialMessages, initialCart, viewer }: LiveRoomProps) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const now = useServerClock(supabase);
  const stageRef = useRef<VideoStageHandle>(null);

  const [state, dispatch] = useReducer(reducer, {
    live: initialLive,
    products: byId(initialProducts),
    messages: initialMessages,
    cart: initialCart,
  });
  const { live, products, messages, cart } = state;
  const liveId = live.id;
  const isSeller = role === "seller";
  const isLive = live.status === "live";

  const [busy, setBusy] = useState(false);
  const [hasCard, setHasCard] = useState(viewer?.hasPaymentMethod ?? false);
  const [cardOpen, setCardOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const [livekitViewers, setLivekitViewers] = useState(0);
  const pendingAction = useRef<(() => void) | null>(null);

  // ---- Resynchronisation complète (après reconnexion réseau) ----------------
  const resync = useCallback(async () => {
    const [liveRes, productsRes, messagesRes, cartRes] = await Promise.all([
      supabase.from("lives").select("*").eq("id", liveId).single(),
      supabase.from("products").select("*").eq("live_id", liveId),
      supabase.from("chat_messages").select("*").eq("live_id", liveId).order("id", { ascending: false }).limit(40),
      viewer
        ? supabase.from("orders").select("*").eq("live_id", liveId).eq("buyer_id", viewer.id).order("created_at", { ascending: false }).limit(1).maybeSingle()
        : Promise.resolve({ data: null }),
    ]);
    if (!liveRes.data) return;
    dispatch({
      type: "resync",
      live: liveRes.data,
      products: productsRes.data ?? [],
      messages: (messagesRes.data ?? []).reverse(),
      cart: cartRes.data ?? null,
    });
  }, [supabase, liveId, viewer]);

  // ---- Temps réel : canal privé du live (articles, enchères, chat, statut) ---
  const onLiveChange = useCallback((change: DbChange) => {
    const record = change.record;
    const old = change.old_record;
    switch (change.table) {
      case "lives":
        if (record) dispatch({ type: "live", live: record as unknown as Live });
        break;
      case "products":
        if (change.operation === "DELETE" && old) dispatch({ type: "productDeleted", id: String(old.id) });
        else if (record) dispatch({ type: "product", product: record as unknown as Product });
        break;
      case "chat_messages":
        if (change.operation === "DELETE" && old) dispatch({ type: "messageDeleted", id: Number(old.id) });
        else if (record) dispatch({ type: "message", message: record as unknown as ChatMessage });
        break;
    }
  }, []);

  const { status: channelStatus, presenceCount } = useRealtimeTopic(`live:${liveId}`, {
    presenceKey: viewer?.id ?? null,
    onChange: onLiveChange,
    onResync: resync,
  });

  // Canal privé de l'acheteur : son panier se met à jour en direct
  const onUserChange = useCallback((change: DbChange) => {
    if (change.table === "orders" && change.record) dispatch({ type: "cart", order: change.record as unknown as Order });
  }, []);
  useRealtimeTopic(viewer && !isSeller ? `user:${viewer.id}` : null, { onChange: onUserChange });

  // ---- Article épinglé + chrono ---------------------------------------------
  const pinnedId = live.pinned_product_id;
  const pinned = pinnedId ? (products[pinnedId] ?? null) : null;

  // L'article épinglé peut arriver avant sa ligne (spectateur) : on la récupère
  useEffect(() => {
    if (!pinnedId || products[pinnedId]) return;
    supabase
      .from("products")
      .select("*")
      .eq("id", pinnedId)
      .maybeSingle()
      .then(({ data }) => data && dispatch({ type: "product", product: data }));
  }, [pinnedId, products, supabase]);

  const auctionActive = pinned?.sale_mode === "auction" && pinned.status === "active";
  const remaining = useCountdown(auctionActive ? pinned?.auction_ends_at : null, now);
  const auctionRunning = auctionActive && remaining !== null && remaining > 0;

  // Clôture à 0 s : le vendeur tout de suite, les spectateurs en secours (pg_cron garantit de toute façon)
  const closeRequested = useRef<string | null>(null);
  useEffect(() => {
    if (!pinned || !auctionActive || remaining !== 0 || !pinned.auction_ends_at) return;
    const key = `${pinned.id}:${pinned.auction_ends_at}`;
    if (closeRequested.current === key) return;
    closeRequested.current = key;
    const delay = isSeller ? 0 : 800 + Math.random() * 1200;
    const t = setTimeout(() => {
      supabase.rpc("close_auction", { p_product_id: pinned.id }).then(({ data }) => {
        if (data) dispatch({ type: "product", product: data });
      });
    }, delay);
    return () => clearTimeout(t);
  }, [pinned, auctionActive, remaining, isSeller, supabase]);

  // Notifications acheteur : surenchéri / remporté
  const prevPinned = useRef<Product | null>(null);
  useEffect(() => {
    const prev = prevPinned.current;
    prevPinned.current = pinned;
    if (!viewer || !pinned || !prev || prev.id !== pinned.id) return;
    if (prev.current_winner_id === viewer.id && pinned.current_winner_id !== viewer.id && pinned.status === "active") {
      toast.warning(`Tu as été surenchéri par @${pinned.current_winner_username} !`);
      navigator.vibrate?.([60, 40, 60]);
    }
    if (prev.status === "active" && pinned.status === "sold" && pinned.current_winner_id === viewer.id) {
      toast.success(`Bravo ! « ${pinned.title} » est dans ton panier 🎉`);
      navigator.vibrate?.(120);
    }
  }, [pinned, viewer]);

  // ---- Actions acheteur ------------------------------------------------------
  const loginHref = `/connexion?suivant=${encodeURIComponent(`/live/${liveId}`)}`;
  const requireLogin = useCallback(() => router.push(loginHref), [router, loginHref]);

  const withCard = useCallback(
    (action: () => void) => {
      if (!viewer) return requireLogin();
      if (!hasCard) {
        pendingAction.current = action;
        setCardOpen(true);
        return;
      }
      action();
    },
    [viewer, hasCard, requireLogin],
  );

  const handleRpcError = useCallback(
    (error: { message: string; details?: string | null; code?: string }, retry?: () => void) => {
      if (isAuthError(error)) return requireLogin();
      if (isPaymentMethodError(error)) {
        pendingAction.current = retry ?? null;
        setHasCard(false);
        setCardOpen(true);
        return;
      }
      toast.error(rpcErrorMessage(error));
    },
    [requireLogin],
  );

  const placeBid = useCallback(
    (amountCents: number) => {
      if (!pinned) return;
      const productId = pinned.id;
      const run = async () => {
        setBusy(true);
        const { data, error } = await supabase.rpc("place_bid", { p_product_id: productId, p_amount_cents: amountCents });
        setBusy(false);
        if (error) return handleRpcError(error, run);
        dispatch({ type: "product", product: data });
        navigator.vibrate?.(25);
      };
      withCard(run);
    },
    [pinned, supabase, withCard, handleRpcError],
  );

  const buyNow = useCallback(() => {
    if (!pinned) return;
    const productId = pinned.id;
    const run = async () => {
      setBusy(true);
      const { data: orderId, error } = await supabase.rpc("buy_now", { p_product_id: productId });
      setBusy(false);
      if (error) return handleRpcError(error, run);
      toast.success("Ajouté à ton panier ! Paiement groupé à la fin du live.");
      navigator.vibrate?.(60);
      const { data: order } = await supabase.from("orders").select("*").eq("id", orderId).single();
      if (order) dispatch({ type: "cart", order });
    };
    withCard(run);
  }, [pinned, supabase, withCard, handleRpcError]);

  const onCardSaved = useCallback(() => {
    setHasCard(true);
    setCardOpen(false);
    const action = pendingAction.current;
    pendingAction.current = null;
    action?.();
  }, []);

  // ---- Chat ------------------------------------------------------------------
  const sendMessage = useCallback(
    async (body: string) => {
      const { data, error } = await supabase.from("chat_messages").insert({ live_id: liveId, body }).select().single();
      if (error) {
        toast.error(rpcErrorMessage(error));
        return false;
      }
      dispatch({ type: "message", message: data });
      return true;
    },
    [supabase, liveId],
  );

  const deleteMessage = useCallback(
    async (id: number) => {
      const { error } = await supabase.from("chat_messages").delete().eq("id", id);
      if (error) toast.error(rpcErrorMessage(error));
      else dispatch({ type: "messageDeleted", id });
    },
    [supabase],
  );

  const banUser = useCallback(
    async (userId: string, username: string | null) => {
      const { error } = await supabase.from("seller_bans").insert({ user_id: userId });
      if (error && error.code !== "23505") toast.error(rpcErrorMessage(error));
      else toast.success(`@${username ?? "membre"} ne peut plus participer à tes lives`);
    },
    [supabase],
  );

  // ---- Actions vendeur -------------------------------------------------------
  const sellerRpc = useCallback(
    async <T,>(fn: () => PromiseLike<{ data: T | null; error: { message: string; code?: string } | null }>) => {
      setBusy(true);
      const { data, error } = await fn();
      setBusy(false);
      if (error) {
        toast.error(rpcErrorMessage(error));
        return null;
      }
      return data;
    },
    [],
  );

  const goLive = useCallback(async () => {
    const data = await sellerRpc(() => supabase.rpc("go_live", { p_live_id: liveId }));
    if (data) {
      dispatch({ type: "live", live: data });
      toast.success("Tu es en direct ! 🔴");
    }
  }, [sellerRpc, supabase, liveId]);

  const endLive = useCallback(async () => {
    const { error } = await supabase.rpc("end_live", { p_live_id: liveId });
    if (error) return toast.error(rpcErrorMessage(error));
    await resync();
  }, [supabase, liveId, resync]);

  const pin = useCallback(
    async (productId: string | null) => {
      // p_product_id = null pour désépingler (accepté par la fonction SQL)
      await sellerRpc(() => supabase.rpc("pin_product", { p_live_id: liveId, p_product_id: productId as string }));
      setQueueOpen(false);
    },
    [sellerRpc, supabase, liveId],
  );

  const startAuction = useCallback(
    async (productId: string) => {
      const data = await sellerRpc(() => supabase.rpc("start_auction", { p_product_id: productId }));
      if (data) dispatch({ type: "product", product: data });
      setQueueOpen(false);
    },
    [sellerRpc, supabase],
  );

  const addProduct = useCallback(
    async (values: QuickAddValues) => {
      if (!viewer) return false;
      let photoUrl: string | null = null;
      if (values.photo) {
        const path = `${viewer.id}/${crypto.randomUUID()}.jpg`;
        const { error } = await supabase.storage
          .from("product-photos")
          .upload(path, values.photo, { contentType: "image/jpeg", cacheControl: "31536000" });
        if (!error) photoUrl = supabase.storage.from("product-photos").getPublicUrl(path).data.publicUrl;
      }
      const position = Math.max(0, ...Object.values(products).map((p) => p.position)) + 1;
      const { data, error } = await supabase
        .from("products")
        .insert({
          live_id: liveId,
          seller_id: viewer.id,
          title: values.title,
          brand: values.brand || null,
          size_tag: values.sizeTag,
          condition: values.condition,
          sale_mode: values.saleMode,
          start_price_cents: values.startPriceCents,
          photo_url: photoUrl,
          position,
        })
        .select()
        .single();
      if (error) {
        toast.error(rpcErrorMessage(error));
        return false;
      }
      dispatch({ type: "product", product: data });
      if (values.pinNow && isLive) await pin(data.id);
      toast.success(values.pinNow && isLive ? "Article épinglé à l'écran 📌" : "Article ajouté à ta file");
      return true;
    },
    [viewer, supabase, products, liveId, isLive, pin],
  );

  const captureFrame = useCallback(async () => (await stageRef.current?.captureFrame()) ?? null, []);

  // ---- Rendu -----------------------------------------------------------------
  const viewers = Math.max(live.viewer_count, presenceCount, livekitViewers);
  const sellerProducts = Object.values(products);
  const soldProducts = sellerProducts.filter((p) => p.status === "sold");

  return (
    <div className="fixed inset-0 bg-black">
      <div className="relative mx-auto h-dvh w-full max-w-[calc(100dvh*9/16)] overflow-hidden bg-zinc-950 text-white">
        <VideoStage
          ref={stageRef}
          liveId={liveId}
          role={role}
          isLive={isLive}
          sellerName={seller.username}
          sellerAvatar={seller.avatar_url}
          onViewerCount={setLivekitViewers}
        />

        <LiveHeader
          seller={seller}
          title={live.title}
          isLive={isLive}
          viewers={viewers}
          reconnecting={channelStatus === "reconnecting"}
          closeHref={isSeller ? "/vendeur" : "/"}
        />

        {/* Zone basse : chat, étiquette épinglée, actions */}
        <div className="absolute inset-x-0 bottom-0 z-20 flex flex-col gap-2 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <LiveChatFeed messages={messages} meId={viewer?.id ?? null} isSeller={isSeller} onDelete={deleteMessage} onBan={banUser} />

          {!isSeller && <CartPill cart={cart?.status === "cart" ? cart : null} />}

          {pinned && <PinnedProductCard product={pinned} remainingMs={remaining} meId={viewer?.id ?? null} />}

          {isSeller ? (
            <SellerToolbar
              status={live.status}
              pinned={pinned}
              auctionRunning={auctionRunning}
              productCount={sellerProducts.length}
              busy={busy}
              onGoLive={goLive}
              onEndLive={endLive}
              onAdd={() => setAddOpen(true)}
              onOpenQueue={() => setQueueOpen(true)}
              onStartAuction={startAuction}
            />
          ) : (
            isLive && (
              <BuyerActionBar
                product={pinned}
                remainingMs={remaining}
                meId={viewer?.id ?? null}
                busy={busy}
                onBid={placeBid}
                onBuy={buyNow}
              />
            )
          )}

          {live.status !== "ended" && (
            <LiveChatInput canWrite={Boolean(viewer) && isLive} onSend={sendMessage} onRequireLogin={requireLogin} />
          )}
        </div>

        {/* Fin du live */}
        {live.status === "ended" && (
          <div className="absolute inset-0 z-30 flex items-end bg-black/70 p-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] backdrop-blur-sm">
            <div className="w-full animate-pop rounded-3xl bg-zinc-900 p-5 text-center">
              <PartyPopper className="mx-auto size-10 text-mint" />
              <h2 className="mt-2 text-xl font-bold">Le live est terminé</h2>
              {isSeller ? (
                <>
                  <p className="mt-1 text-sm text-white/70">
                    {soldProducts.length} article{soldProducts.length > 1 ? "s" : ""} vendu{soldProducts.length > 1 ? "s" : ""} ·{" "}
                    {formatEUR(soldProducts.reduce((s, p) => s + (p.sold_price_cents ?? 0), 0))}
                  </p>
                  <Button asChild size="lg" className="mt-4 w-full">
                    <Link href="/vendeur">Voir mes ventes</Link>
                  </Button>
                </>
              ) : cart && cart.status === "cart" && cart.item_count > 0 ? (
                <>
                  <p className="mt-1 text-sm text-white/70">
                    Tu as remporté {cart.item_count} article{cart.item_count > 1 ? "s" : ""} : un seul colis, un seul frais de port.
                  </p>
                  <Button asChild size="lg" className="mt-4 w-full">
                    <Link href={`/commandes/${cart.id}/paiement`}>
                      <ShoppingBag /> Payer mon panier · {formatEUR(cart.items_total_cents)}
                    </Link>
                  </Button>
                </>
              ) : (
                <>
                  <p className="mt-1 text-sm text-white/70">Merci d&apos;avoir regardé ! D&apos;autres lives t&apos;attendent.</p>
                  <Button asChild size="lg" className="mt-4 w-full">
                    <Link href="/">Découvrir les lives</Link>
                  </Button>
                </>
              )}
            </div>
          </div>
        )}

        {isSeller && (
          <>
            <QuickAddProductSheet open={addOpen} onOpenChange={setAddOpen} onCapture={captureFrame} onSubmit={addProduct} canPin={isLive} />
            <ProductQueueSheet
              open={queueOpen}
              onOpenChange={setQueueOpen}
              products={sellerProducts}
              pinnedId={pinnedId}
              auctionRunning={auctionRunning}
              isLive={isLive}
              onPin={pin}
              onStartAuction={startAuction}
            />
          </>
        )}
        {!isSeller && <AddCardSheet open={cardOpen} onOpenChange={setCardOpen} onSaved={onCardSaved} />}
      </div>
    </div>
  );
}
