"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function InvitationAcceptForm({
  token,
  needsAccount,
}: {
  token: string;
  needsAccount: boolean;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setError("");
    try {
      const response = await fetch("/api/team/invitations/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, ...(needsAccount ? { name, password } : {}) }),
      });
      const result = (await response.json()) as { message?: string };
      if (!response.ok) {
        setError(result.message ?? "Não foi possível aceitar o convite.");
        return;
      }
      router.push("/painel");
    } catch {
      setError("Não foi possível conectar. Tente novamente.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={submit}>
      {needsAccount ? (
        <>
          <label className="block space-y-1.5 text-sm font-medium text-slate-700"><span>Seu nome</span><Input autoComplete="name" minLength={2} required value={name} onChange={(event) => setName(event.target.value)} /></label>
          <label className="block space-y-1.5 text-sm font-medium text-slate-700"><span>Crie uma senha</span><Input autoComplete="new-password" minLength={12} required type="password" value={password} onChange={(event) => setPassword(event.target.value)} /><span className="block text-xs font-normal text-slate-500">Use pelo menos 12 caracteres.</span></label>
        </>
      ) : null}
      {error ? <p className="rounded-xl bg-red-50 px-3.5 py-3 text-sm text-red-700" role="alert">{error}</p> : null}
      <Button className="w-full" disabled={isSubmitting} type="submit">
        {isSubmitting ? <LoaderCircle className="size-4 animate-spin" /> : null}
        Aceitar convite e entrar {!isSubmitting ? <ArrowRight className="size-4" /> : null}
      </Button>
    </form>
  );
}
