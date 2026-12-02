import Link from "next/link";
import { ArrowRight, HeartHandshake, MapPin, Search, Sparkles } from "lucide-react";

const categories = ["Eletricista", "Encanador", "Pintor", "Diarista", "Mecânico", "Manicure"];

export default function HomePage() {
  return (
    <main className="min-h-screen bg-[#f8f9f6] text-slate-950">
      <header className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <Link aria-label="Conecta Serviços, início" className="flex items-center gap-2.5" href="/">
            <span className="flex size-10 items-center justify-center rounded-2xl bg-emerald-950 text-[#c4f276]"><HeartHandshake className="size-5" /></span>
            <span className="text-base font-bold tracking-tight text-emerald-950">conecta<span className="text-emerald-700">serviços</span></span>
          </Link>
          <nav className="flex items-center gap-2 sm:gap-4">
            <Link className="hidden rounded-full px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 sm:inline-flex" href="/para-prestadores">Para prestadores</Link>
            <Link className="rounded-full px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 sm:px-4" href="/entrar">Meu acesso</Link>
            <Link className="inline-flex min-h-10 items-center gap-2 rounded-full bg-emerald-950 px-4 text-sm font-semibold text-white hover:bg-emerald-900" href="/para-prestadores">Divulgar meu serviço <ArrowRight className="size-4" /></Link>
          </nav>
        </div>
      </header>

      <section className="relative overflow-hidden bg-[#edf4e7]">
        <div className="absolute -right-40 -top-52 size-[36rem] rounded-full border border-emerald-950/[0.06]" />
        <div className="absolute -right-20 -top-32 size-[26rem] rounded-full border border-emerald-950/[0.07]" />
        <div className="relative mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-24 lg:px-10 lg:py-28">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-900/10 bg-white/75 px-3.5 py-2 text-xs font-semibold text-emerald-900"><Sparkles className="size-4" /> Profissionais da sua região</span>
            <h1 className="mt-6 text-balance text-4xl font-semibold leading-[1.07] tracking-[-0.055em] text-emerald-950 sm:text-6xl">Encontre alguém de confiança para resolver o que você precisa.</h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-slate-600 sm:text-lg">Pesquise profissionais autônomos por serviço e cidade. Veja o perfil e converse direto com quem atende você.</p>

            <form action="/profissionais" className="mt-8 grid gap-2 rounded-[1.5rem] border border-slate-200 bg-white p-3 shadow-[0_20px_60px_-35px_rgba(8,55,45,.32)] sm:grid-cols-[1fr_0.72fr_auto] sm:items-center sm:p-3.5">
              <label className="relative"><span className="sr-only">Serviço ou profissional</span><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-emerald-800" /><input className="h-12 w-full rounded-xl bg-transparent pl-10 pr-3 text-sm outline-none placeholder:text-slate-400" name="q" placeholder="Qual serviço você procura?" /></label>
              <label className="relative border-t border-slate-100 sm:border-l sm:border-t-0"><span className="sr-only">Cidade</span><MapPin className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-emerald-800" /><input className="h-12 w-full rounded-xl bg-transparent pl-10 pr-3 text-sm outline-none placeholder:text-slate-400" name="cidade" placeholder="Em qual cidade?" /></label>
              <button className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#c4f276] px-6 text-sm font-bold text-emerald-950 transition hover:bg-[#b5e86a]" type="submit">Buscar profissionais <ArrowRight className="size-4" /></button>
            </form>

            <div className="mt-5 flex flex-wrap items-center gap-2 text-xs text-slate-500"><span className="mr-1 font-medium">Buscas populares:</span>{categories.map((category) => <Link className="rounded-full border border-emerald-950/10 bg-white/70 px-3 py-1.5 font-medium text-slate-700 hover:border-emerald-900/30 hover:text-emerald-900" href={`/profissionais?q=${encodeURIComponent(category)}`} key={category}>{category}</Link>)}</div>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-10 px-5 py-14 sm:px-8 sm:py-16 lg:grid-cols-[1fr_auto] lg:items-center lg:px-10">
        <div><p className="text-xs font-bold uppercase tracking-[0.15em] text-emerald-800">Para quem presta serviços</p><h2 className="mt-3 max-w-2xl text-2xl font-semibold tracking-tight text-emerald-950 sm:text-3xl">Trabalha por conta própria? Mostre seu trabalho para mais pessoas.</h2><p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">Conheça a ferramenta para criar seu perfil, divulgar seus serviços e organizar seu negócio no seu ritmo.</p></div>
        <Link className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-emerald-950 px-6 text-sm font-semibold text-white hover:bg-emerald-900" href="/para-prestadores">Conhecer a plataforma <ArrowRight className="size-4" /></Link>
      </section>

      <footer className="border-t border-slate-200 bg-white"><div className="mx-auto flex max-w-7xl flex-col gap-3 px-5 py-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-10"><p>© 2026 Conecta Serviços</p><div className="flex gap-5"><Link className="hover:text-emerald-900" href="/profissionais">Buscar profissionais</Link><Link className="hover:text-emerald-900" href="/para-prestadores">Para prestadores</Link><Link className="hover:text-emerald-900" href="/entrar">Meu acesso</Link></div></div></footer>
    </main>
  );
}
