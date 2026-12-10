"use client";

import Link from "next/link";
import { Eye, WifiOff, X } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { formatCount } from "@/lib/format";
import type { PublicProfile } from "@/types/app";

type Props = {
  seller: PublicProfile;
  title: string;
  isLive: boolean;
  viewers: number;
  reconnecting: boolean;
  closeHref: string;
};

export function LiveHeader({ seller, title, isLive, viewers, reconnecting, closeHref }: Props) {
  return (
    <header className="absolute inset-x-0 top-0 z-20 flex items-start gap-2 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] text-white">
      <Link
        href={`/u/${seller.username}`}
        className="flex min-w-0 items-center gap-2 rounded-full bg-black/35 py-1 pr-3 pl-1 backdrop-blur-md"
      >
        <Avatar className="size-8">
          {seller.avatar_url && <AvatarImage src={seller.avatar_url} alt="" />}
          <AvatarFallback className="text-xs">{seller.username.slice(0, 2)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <p className="truncate text-sm leading-tight font-semibold">@{seller.username}</p>
          <p className="max-w-40 truncate text-[11px] leading-tight text-white/70">{title}</p>
        </div>
      </Link>

      <div className="ml-auto flex items-center gap-1.5">
        {reconnecting && (
          <Badge variant="glass" className="text-amber-300">
            <WifiOff /> Reconnexion…
          </Badge>
        )}
        {isLive && (
          <Badge variant="live">
            <span className="size-1.5 animate-live-pulse rounded-full bg-white" /> En direct
          </Badge>
        )}
        <Badge variant="glass">
          <Eye /> {formatCount(viewers)}
        </Badge>
        <Link
          href={closeHref}
          aria-label="Quitter le live"
          className="flex size-8 items-center justify-center rounded-full bg-black/35 backdrop-blur-md"
        >
          <X className="size-4" />
        </Link>
      </div>
    </header>
  );
}
