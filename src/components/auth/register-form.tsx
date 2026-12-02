"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { registerSchema, type RegisterInput } from "@/modules/authentication/schemas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type ApiResponse = { message?: string };

export function RegisterForm() {
  const [serverError, setServerError] = useState("");
  const router = useRouter();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput>({ resolver: zodResolver(registerSchema) });

  const onSubmit = handleSubmit(async (values) => {
    setServerError("");
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const result = (await response.json()) as ApiResponse;

      if (!response.ok) {
        setServerError(result.message ?? "Não foi possível criar sua conta.");
        return;
      }

      router.push("/painel");
    } catch {
      setServerError("Não foi possível conectar. Tente novamente.");
    }
  });

  return (
    <form className="space-y-4" onSubmit={onSubmit} noValidate>
      <Field label="Seu nome" error={errors.name?.message}>
        <Input autoComplete="name" placeholder="Ex.: Ana Souza" {...register("name")} />
      </Field>
      <Field label="Nome do negócio" error={errors.companyName?.message}>
        <Input autoComplete="organization" placeholder="Ex.: Ana Souza Serviços" {...register("companyName")} />
      </Field>
      <Field label="E-mail" error={errors.email?.message}>
        <Input autoComplete="email" inputMode="email" placeholder="voce@email.com" {...register("email")} />
      </Field>
      <Field label="Senha" error={errors.password?.message}>
        <Input autoComplete="new-password" type="password" placeholder="Pelo menos 12 caracteres" {...register("password")} />
      </Field>
      {serverError ? <p className="rounded-xl bg-red-50 px-3.5 py-3 text-sm text-red-700" role="alert">{serverError}</p> : null}
      <Button className="w-full" disabled={isSubmitting} type="submit">
        {isSubmitting ? <LoaderCircle className="size-4 animate-spin" /> : null}
        Criar conta grátis
        {!isSubmitting ? <ArrowRight className="size-4" /> : null}
      </Button>
      <p className="text-center text-xs leading-5 text-slate-500">
        Ao continuar, você poderá completar seu cadastro e configurar seu perfil.
      </p>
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
