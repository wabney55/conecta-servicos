"use client";

import { MessageCircle } from "lucide-react";

export function ContactLink({ slug, whatsapp }: { slug: string; whatsapp: string }) {
  const digits = whatsapp.replace(/\D/g, "");
  const href = `https://wa.me/${digits}`;

  return (
    <a
      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-emerald-700 px-5 text-sm font-semibold text-white transition hover:bg-emerald-800"
      href={href}
      rel="noreferrer"
      target="_blank"
      onClick={() => {
        void fetch("/api/marketplace/metric", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ slug, type: "contact" }),
          keepalive: true,
        });
      }}
    >
      <MessageCircle className="size-4" /> Chamar no WhatsApp
    </a>
  );
}
