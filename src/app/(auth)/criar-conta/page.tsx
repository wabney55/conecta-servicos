import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { RegisterForm } from "@/components/auth/register-form";

export const metadata: Metadata = { title: "Criar conta grátis" };

export default function RegisterPage() {
  return (
    <AuthShell
      title="Vamos começar pelo seu negócio."
      description="Crie sua conta gratuita. Você não precisa escolher um plano para começar."
      footer={<>Já tem uma conta? <Link className="font-semibold text-emerald-900 hover:underline" href="/entrar">Entrar</Link></>}
    >
      <RegisterForm />
    </AuthShell>
  );
}
