import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { KeyRound } from "lucide-react";
import { ChangePasswordForm } from "@/components/auth/change-password-form";
import { getTenantContext } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Atualize sua senha" };

export default async function ChangePasswordPage() {
  const context = await getTenantContext({ allowPasswordChange: true });
  if (!context) redirect("/entrar");
  if (!context.user.mustChangePassword) redirect("/painel");

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f4f6f2] px-5 py-12">
      <section className="w-full max-w-md rounded-[1.75rem] border border-slate-200 bg-white p-7 shadow-sm sm:p-9">
        <span className="flex size-12 items-center justify-center rounded-2xl bg-[#e9f4d7] text-emerald-950"><KeyRound className="size-5" /></span>
        <p className="mt-6 text-sm font-medium text-emerald-800">Primeiro acesso</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-emerald-950">Crie sua senha pessoal</h1>
        <p className="mt-2 mb-6 text-sm leading-6 text-slate-600">Por segurança, atualize a senha temporária para continuar no Conecta Serviços.</p>
        <ChangePasswordForm />
      </section>
    </main>
  );
}
