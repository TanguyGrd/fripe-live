import Link from "next/link";
import { APP_NAME } from "@/lib/env";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="pt-safe mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-8 px-5 py-10">
      <Link href="/" className="text-center text-3xl font-black tracking-tight">
        {APP_NAME}
        <span className="ml-1 inline-block size-3 animate-live-pulse rounded-full bg-live align-middle" />
      </Link>
      {children}
    </main>
  );
}
