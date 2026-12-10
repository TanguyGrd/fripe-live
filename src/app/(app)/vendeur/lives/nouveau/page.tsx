import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PageHeader";
import { NewLiveForm } from "@/components/seller/NewLiveForm";

export const metadata: Metadata = { title: "Nouveau live" };

export default function NewLivePage() {
  return (
    <>
      <PageHeader title="Nouveau live" back="/vendeur" />
      <main className="mx-auto max-w-lg px-4 pb-6">
        <NewLiveForm />
      </main>
    </>
  );
}
