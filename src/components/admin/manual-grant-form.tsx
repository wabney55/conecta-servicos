"use client";

import { useState } from "react";
import { Check, LoaderCircle, ShieldPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type GrantResponse = { message?: string };

export function ManualGrantForm({ modules, defaultTenantSlug = "" }: { modules: { code: string; name: string }[]; defaultTenantSlug?: string }) {
  const [moduleCode, setModuleCode] = useState(modules[0]?.code ?? "");
  const [tenantSlug, setTenantSlug] = useState(defaultTenantSlug);
  const [days, setDays] = useState("");
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setIsSubmitting(true);
    try {
      const response = await fetch("/api/admin/entitlements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tenantSlug, moduleCode, days: days ? Number(days) : null, reason }),
      });
      const result = (await response.json()) as GrantResponse;
      setMessage(result.message ?? (response.ok ? "Acesso concedido." : "Não foi possível conceder o acesso."));
      setIsError(!response.ok);
      if (response.ok) {
        setTenantSlug(defaultTenantSlug);
        setDays("");
        setReason("");
      }
    } catch {
      setMessage("Não foi possível conectar. Tente novamente.");
      setIsError(true);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div>
      <form className="grid gap-3 md:grid-cols-2" onSubmit={submit}>
        <label className="space-y-1.5 text-xs font-semibold text-slate-700"><span>Identificador da organização</span><Input placeholder="Slug do tenant" required value={tenantSlug} onChange={(event) => setTenantSlug(event.target.value)} /></label>
        <label className="space-y-1.5 text-xs font-semibold text-slate-700"><span>Módulo</span><select className="h-12 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal outline-none focus:border-emerald-800" value={moduleCode} onChange={(event) => setModuleCode(event.target.value)}>{modules.map((module) => <option key={module.code} value={module.code}>{module.name}</option>)}</select></label>
        <label className="space-y-1.5 text-xs font-semibold text-slate-700"><span>Prazo em dias (vazio = permanente)</span><Input min={1} max={3650} placeholder="Ex.: 30" type="number" value={days} onChange={(event) => setDays(event.target.value)} /></label>
        <label className="space-y-1.5 text-xs font-semibold text-slate-700"><span>Justificativa obrigatória</span><Input maxLength={300} minLength={5} required value={reason} onChange={(event) => setReason(event.target.value)} /></label>
        <div className="md:col-span-2"><Button disabled={isSubmitting || !modules.length} type="submit">{isSubmitting ? <LoaderCircle className="size-4 animate-spin" /> : <ShieldPlus className="size-4" />} Conceder acesso</Button></div>
      </form>
      {message ? <p className={`mt-3 flex items-start gap-2 text-sm ${isError ? "text-red-700" : "text-emerald-800"}`} role="status">{isError ? null : <Check className="mt-0.5 size-4 shrink-0" />}{message}</p> : null}
    </div>
  );
}
