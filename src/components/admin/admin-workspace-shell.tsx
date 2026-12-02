"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, BadgeCheck, ChevronRight, HeartHandshake, Layers3, Menu, ShieldCheck, SlidersHorizontal, X } from "lucide-react";

const links = [
  { href: "/admin", label: "Visão geral", icon: ShieldCheck },
  { href: "/admin/modulos", label: "Módulos", icon: Layers3 },
  { href: "/admin/planos", label: "Planos", icon: BadgeCheck },
  { href: "/admin/limites", label: "Limites por cliente", icon: SlidersHorizontal },
];

export function AdminWorkspaceShell({ children, userName }: { children: ReactNode; userName: string }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  function renderNav(onNavigate?: () => void) {
    return <><Link className="flex items-center gap-2.5 px-4 py-5" href="/admin" onClick={onNavigate}><span className="flex size-9 items-center justify-center rounded-xl bg-emerald-950 text-[#c4f276]"><HeartHandshake className="size-4.5" /></span><span className="text-sm font-bold tracking-tight text-emerald-950">conecta<span className="text-emerald-700">serviços</span><span className="ml-1 text-[10px] font-semibold text-slate-400">Admin</span></span></Link><div className="mx-3 mb-4 rounded-xl bg-slate-50 px-3 py-2.5"><p className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">Painel da plataforma</p><p className="mt-1 truncate text-xs text-slate-600">{userName}</p></div><nav aria-label="Administração" className="flex-1 px-2">{links.map(({ href, label, icon: Icon }) => { const active = pathname === href || (href !== "/admin" && pathname.startsWith(`${href}/`)); return <Link className={`flex min-h-10 items-center gap-3 rounded-xl px-3 text-[13px] font-medium ${active ? "bg-[#e9f4d7] text-emerald-950" : "text-slate-600 hover:bg-slate-50"}`} href={href} key={href} onClick={onNavigate}><Icon className="size-4" />{label}{active ? <span className="ml-auto size-1.5 rounded-full bg-emerald-700" /> : null}</Link>; })}</nav><div className="border-t border-slate-100 p-3"><Link className="flex min-h-10 items-center justify-between rounded-xl px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50" href="/painel"><span>Meu espaço</span><ChevronRight className="size-4" /></Link><Link className="mt-1 flex min-h-10 items-center justify-between rounded-xl px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50" href="/profissionais"><span>Ver marketplace</span><ArrowUpRight className="size-3.5" /></Link></div></>;
  }
  return <div className="min-h-screen bg-[#f4f6f2] lg:pl-64"><aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-slate-200 bg-white lg:flex">{renderNav()}</aside><div className="sticky top-0 z-30 flex min-h-14 items-center justify-between border-b border-slate-200 bg-white px-4 lg:hidden"><Link className="flex items-center gap-2 text-sm font-bold text-emerald-950" href="/admin"><span className="flex size-8 items-center justify-center rounded-lg bg-emerald-950 text-[#c4f276]"><HeartHandshake className="size-4" /></span>Conecta Serviços</Link><button aria-expanded={mobileOpen} aria-label={mobileOpen ? "Fechar menu" : "Abrir menu"} className="flex size-10 items-center justify-center rounded-xl border border-slate-200" onClick={() => setMobileOpen((open) => !open)} type="button">{mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}</button></div>{mobileOpen ? <div className="fixed inset-0 top-14 z-40 flex flex-col border-t border-slate-100 bg-white lg:hidden">{renderNav(() => setMobileOpen(false))}</div> : null}<div className="min-w-0">{children}</div></div>;
}
