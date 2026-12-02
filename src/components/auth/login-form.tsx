"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { loginSchema, type LoginInput } from "@/modules/authentication/schemas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type ApiResponse = { message?: string; mustChangePassword?: boolean };

export function LoginForm() {
  const [serverError, setServerError] = useState("");
  const router = useRouter();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({ resolver: zodResolver(loginSchema) });

  const onSubmit = handleSubmit(async (values) => {
    setServerError("");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const result = (await response.json()) as ApiResponse;

      if (!response.ok) {
        setServerError(result.message ?? "Não foi possível entrar.");
        return;
      }

      router.push(result.mustChangePassword ? "/painel/trocar-senha" : "/painel");
    } catch {
      setServerError("Não foi possível conectar. Tente novamente.");
    }
  });

  return (
    <form className="space-y-4" onSubmit={onSubmit} noValidate>
      <Field label="E-mail ou nome de usuário" error={errors.identifier?.message}>
        <Input autoComplete="username" placeholder="voce@email.com ou seu usuário" {...register("identifier")} />
      </Field>
      <Field label="Senha" error={errors.password?.message}>
        <Input autoComplete="current-password" type="password" placeholder="Sua senha" {...register("password")} />
      </Field>
      {serverError ? <p className="rounded-xl bg-red-50 px-3.5 py-3 text-sm text-red-700" role="alert">{serverError}</p> : null}
      <Button className="w-full" disabled={isSubmitting} type="submit">
        {isSubmitting ? <LoaderCircle className="size-4 animate-spin" /> : null}
        Entrar na minha conta
        {!isSubmitting ? <ArrowRight className="size-4" /> : null}
      </Button>
    </form>
  );
}

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <label className="block space-y-1.5 text-sm font-medium text-slate-700">
      <span>{label}</span>
      {children}
      {error ? <span className="block text-xs font-normal text-red-700">{error}</span> : null}
    </label>
  );
}
