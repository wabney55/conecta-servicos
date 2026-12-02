"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

export function CopyCampaignLink({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return <button className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full border border-slate-200 px-4 text-xs font-semibold text-emerald-950 hover:bg-slate-50" onClick={copy} type="button">{copied ? <Check className="size-4" /> : <Copy className="size-4" />}{copied ? "Copiado" : "Copiar link"}</button>;
}
