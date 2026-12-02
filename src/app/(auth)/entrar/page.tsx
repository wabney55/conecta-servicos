import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = { title: "Entrar" };

export default function LoginPage() {
  return (
    <AuthShell
      title="Que bom ter você de volta."
      description="Entre para continuar organizando seu negócio com a Conecta."
      footer={<>Ainda não tem uma conta? <Link className="font-semibold text-emerald-900 hover:underline" href="/criar-conta">Comece grátis</Link></>}
    >
      <LoginForm />
    </AuthShell>
  );
}
