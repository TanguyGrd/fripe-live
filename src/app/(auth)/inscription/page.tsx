import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth/AuthForm";

export const metadata: Metadata = { title: "Inscription" };

export default function Page() {
  return (
    <Suspense>
      <AuthForm mode="inscription" />
    </Suspense>
  );
}
