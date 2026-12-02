import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, Check, HeartHandshake, Sparkles } from "lucide-react";

export function AuthShell({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <main className="grid min-h-screen bg-[#f7f8f5] lg:grid-cols-[0.95fr_1.05fr]">
      <aside className="relative hidden overflow-hidden bg-emerald-950 px-10 py-10 text-white lg:flex lg:flex-col lg:justify-between xl:px-16">
        <div className="absolute -right-48 -top-28 size-[34rem] rounded-full border border-white/[0.07]" />
        <div className="absolute -right-28 top-16 size-[24rem] rounded-full border border-white/[0.08]" />
        <div className="absolute -bottom-36 -left-20 size-[28rem] rounded-full bg-emerald-800/30 blur-3xl" />
        <Link className="relative flex w-fit items-center gap-2.5" href="/">
          <span className="flex size-10 items-center justify-center rounded-2xl bg-[#c4f276] text-emerald-950"><HeartHandshake className="size-5" /></span>
          <span className="text-base font-bold tracking-tight">conecta<span className="text-[#c4f276]">serviços</span></span>
        </Link>
        <div className="relative my-20 max-w-xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-3 py-1.5 text-xs font-semibold text-emerald-100">
            <Sparkles className="size-3.5 text-[#c4f276]" /> Um passo de cada vez
          </span>
          <h1 className="mt-6 text-balance text-4xl font-semibold leading-[1.08] tracking-[-0.05em] xl:text-5xl">Mais conexão para o seu trabalho. Mais leveza para o seu negócio.</h1>
          <p className="mt-5 max-w-md text-sm leading-7 text-emerald-50/70">Crie seu espaço profissional gratuitamente e avance conforme a sua rotina cresce.</p>
          <div className="mt-8 space-y-3.5">
            {["Seu negócio começa sem custo", "Sua conta fica ligada à sua empresa", "Você escolhe o próximo passo"].map((item) => (
              <p className="flex items-center gap-3 text-sm text-emerald-50/85" key={item}>
                <span className="flex size-5 items-center justify-center rounded-full bg-[#c4f276]/15 text-[#c4f276]"><Check className="size-3" /></span>{item}
              </p>
            ))}
          </div>
        </div>
        <p className="relative text-xs text-emerald-100/45">Conecta Serviços · Feito para quem faz acontecer.</p>
      </aside>

      <section className="flex min-h-screen flex-col px-5 py-5 sm:px-8 lg:px-10">
        <div className="mx-auto flex w-full max-w-xl items-center justify-between">
          <Link className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-emerald-950" href="/">
            <ArrowLeft className="size-4" /> Voltar ao início
          </Link>
          <Link className="flex items-center gap-2 lg:hidden" href="/" aria-label="Conecta Serviços, início">
            <span className="flex size-9 items-center justify-center rounded-xl bg-emerald-950 text-[#c4f276]"><HeartHandshake className="size-4.5" /></span>
            <span className="text-sm font-bold tracking-tight text-emerald-950">conecta<span className="text-emerald-700">serviços</span></span>
          </Link>
        </div>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-12">
          <div className="mb-8">
            <h2 className="text-3xl font-semibold tracking-[-0.045em] text-emerald-950 sm:text-4xl">{title}</h2>
            <p className="mt-3 text-sm leading-6 text-slate-600">{description}</p>
          </div>
          {children}
          <div className="mt-6 text-center text-sm text-slate-500">{footer}</div>
        </div>
        <p className="mx-auto w-full max-w-xl pb-3 text-center text-[11px] leading-5 text-slate-400">Seus dados ficam protegidos e vinculados ao seu espaço de trabalho.</p>
      </section>
    </main>
  );
}
