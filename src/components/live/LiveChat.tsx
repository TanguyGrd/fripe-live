"use client";

import { useEffect, useRef, useState } from "react";
import { Ban, Send, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ChatMessage } from "@/types/app";

type Props = {
  messages: ChatMessage[];
  meId: string | null;
  isSeller: boolean;
  canWrite: boolean;
  onSend: (body: string) => Promise<boolean>;
  onDelete: (id: number) => void;
  onBan: (userId: string, username: string | null) => void;
  onRequireLogin: () => void;
};

/** Chat temps réel superposé en bas à gauche (les anciens messages s'estompent). */
export function LiveChatFeed({ messages, meId, isSeller, onDelete, onBan }: Omit<Props, "canWrite" | "onSend" | "onRequireLogin">) {
  const listRef = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<number | null>(null);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages.length]);

  return (
    <div
      ref={listRef}
      className="chat-fade no-scrollbar flex max-h-[30dvh] w-[78%] flex-col gap-1.5 overflow-y-auto overscroll-contain pt-8"
      aria-live="polite"
    >
      {messages.map((m) =>
        m.kind === "system" ? (
          <p
            key={m.id}
            className="w-fit max-w-full animate-chat-in rounded-xl bg-emerald-500/25 px-2.5 py-1 text-[13px] font-semibold text-mint backdrop-blur-sm"
          >
            {m.body}
          </p>
        ) : (
          <div key={m.id} className="animate-chat-in">
            <button
              type="button"
              onClick={() => isSeller && m.user_id !== meId && setSelected(selected === m.id ? null : m.id)}
              className={cn(
                "w-fit max-w-full rounded-xl bg-black/30 px-2.5 py-1 text-left text-[13px] leading-snug text-white backdrop-blur-sm",
                m.user_id === meId && "bg-emerald-900/40",
              )}
            >
              <span className="mr-1.5 font-semibold text-white/70">{m.username ?? "membre"}</span>
              {m.body}
            </button>
            {isSeller && selected === m.id && m.user_id && (
              <div className="mt-1 flex gap-1.5">
                <button
                  onClick={() => {
                    onDelete(m.id);
                    setSelected(null);
                  }}
                  className="flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-xs text-white"
                >
                  <Trash2 className="size-3" /> Supprimer
                </button>
                <button
                  onClick={() => {
                    onBan(m.user_id!, m.username);
                    setSelected(null);
                  }}
                  className="flex items-center gap-1 rounded-full bg-live/80 px-2.5 py-1 text-xs text-white"
                >
                  <Ban className="size-3" /> Bloquer
                </button>
              </div>
            )}
          </div>
        ),
      )}
    </div>
  );
}

export function LiveChatInput({ canWrite, onSend, onRequireLogin }: Pick<Props, "canWrite" | "onSend" | "onRequireLogin">) {
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canWrite) return onRequireLogin();
    const text = body.trim();
    if (!text || sending) return;
    setSending(true);
    const ok = await onSend(text);
    setSending(false);
    if (ok) setBody("");
  }

  return (
    <form onSubmit={submit} className="flex items-center gap-2">
      <input
        value={body}
        onChange={(e) => setBody(e.target.value)}
        onFocus={() => !canWrite && onRequireLogin()}
        maxLength={200}
        enterKeyHint="send"
        placeholder={canWrite ? "Écris un message…" : "Connecte-toi pour discuter"}
        aria-label="Message du chat"
        className="h-11 min-w-0 flex-1 rounded-full border border-white/15 bg-black/35 px-4 text-[15px] text-white placeholder:text-white/55 backdrop-blur-md outline-none focus:border-mint/60"
      />
      <button
        type="submit"
        aria-label="Envoyer"
        disabled={sending || (canWrite && !body.trim())}
        className="flex size-11 shrink-0 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md disabled:opacity-40"
      >
        <Send className="size-4" />
      </button>
    </form>
  );
}
