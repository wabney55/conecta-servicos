"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type ApiResponse = { message?: string };

export function ChangePasswordForm() {
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const router = useRouter();

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);
    const formData = new FormData(event.currentTarget);

    try {
      const response = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: formData.get("currentPassword"),
          newPassword: formData.get("newPassword"),
        }),
      });
      const result = (await response.json()) as ApiResponse;
      if (!response.ok) {
        setError(result.message ?? "Não foi possível atualizar sua senha.");
        return;
      }
      router.replace("/painel");
      router.refresh();
    } catch {
      setError("Não foi possível conectar. Tente novamente.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={onSubmit}>
      <label className="block space-y-1.5 text-sm font-medium text-slate-700">
        <span>Senha temporária</span>
        <Input autoComplete="current-password" name="currentPassword" required type="password" />
      </label>
      <label className="block space-y-1.5 text-sm font-medium text-slate-700">
        <span>Nova senha</span>
        <Input autoComplete="new-password" minLength={12} name="newPassword" required type="password" />
        <span className="block text-xs font-normal text-slate-500">Use pelo menos 12 caracteres.</span>
      </label>
      {error ? <p className="rounded-xl bg-red-50 px-3.5 py-3 text-sm text-red-700" role="alert">{error}</p> : null}
      <Button className="w-full" disabled={isSubmitting} type="submit">
        {isSubmitting ? <LoaderCircle className="size-4 animate-spin" /> : null}
        Atualizar senha
        {!isSubmitting ? <ArrowRight className="size-4" /> : null}
      </Button>
    </form>
  );
}
