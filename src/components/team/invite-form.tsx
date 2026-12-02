"use client";

import { useState } from "react";
import { Check, Copy, LoaderCircle, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type InviteResult = { inviteUrl?: string; expiresAt?: string; message?: string };

export function InviteForm() {
  const [role, setRole] = useState<"MEMBER" | "ADMIN">("MEMBER");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [inviteUrl, setInviteUrl] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setInviteUrl("");
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/team/invitations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, role }),
      });
      const result = (await response.json()) as InviteResult;
      if (!response.ok || !result.inviteUrl) {
        setError(result.message ?? "Não foi possível criar o convite.");
        return;
      }
      setInviteUrl(result.inviteUrl);
      setEmail("");
    } catch {
      setError("Não foi possível conectar. Tente novamente.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function copyInvite() {
    await navigator.clipboard.writeText(inviteUrl);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div>
      <form className="grid gap-3 sm:grid-cols-[1fr_10rem_auto]" onSubmit={submit}>
        <Input autoComplete="email" inputMode="email" placeholder="E-mail da pessoa" required type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
        <select className="h-12 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-emerald-800 focus:ring-4 focus:ring-emerald-900/10" value={role} onChange={(event) => setRole(event.target.value as "MEMBER" | "ADMIN")}>
          <option value="MEMBER">Colaborador</option>
          <option value="ADMIN">Administrador</option>
        </select>
        <Button disabled={isSubmitting} type="submit">
          {isSubmitting ? <LoaderCircle className="size-4 animate-spin" /> : <UserPlus className="size-4" />}
          Convidar
        </Button>
      </form>
      {error ? <p className="mt-3 text-sm text-red-700" role="alert">{error}</p> : null}
      {inviteUrl ? (
        <div className="mt-4 rounded-2xl border border-emerald-900/10 bg-emerald-50/70 p-4">
          <p className="text-sm font-semibold text-emerald-950">Convite pronto para compartilhar</p>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <Input className="bg-white text-xs" readOnly value={inviteUrl} />
            <Button onClick={copyInvite} size="small" type="button" variant="secondary">
              {copied ? <Check className="size-4" /> : <Copy className="size-4" />}{copied ? "Copiado" : "Copiar link"}
            </Button>
          </div>
          <p className="mt-2 text-xs text-emerald-900/65">O link expira em 7 dias. Compartilhe somente com a pessoa convidada.</p>
        </div>
      ) : null}
    </div>
  );
}
