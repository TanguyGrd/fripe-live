"use client";

import { Toaster as Sonner, type ToasterProps } from "sonner";

function Toaster(props: ToasterProps) {
  return (
    <Sonner
      position="top-center"
      richColors
      closeButton={false}
      toastOptions={{ classNames: { toast: "rounded-2xl! font-medium!" } }}
      {...props}
    />
  );
}

export { Toaster };
