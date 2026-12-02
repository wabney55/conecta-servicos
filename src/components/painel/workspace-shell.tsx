"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, ArrowUpRight, Banknote, BriefcaseBusiness, CalendarDays, ChartNoAxesCombined, ClipboardList, FileText, FolderOpen, HeartHandshake, LayoutDashboard, LockKeyhole, Megaphone, Menu, Search, Settings2, ShieldCheck, ShoppingBag, Star, Store, UserRound, UsersRound, Wallet, Wrench, X, Boxes } from "lucide-react";

type NavigationItem = { code: string; label: string; href: string; group: string; icon: string; allowed: boolean; permissionGranted: boolean; state: string };

const iconMap = { Activity, Banknote, BriefcaseBusiness, CalendarDays, ChartNoAxesCombined, ClipboardList, FileText, FolderOpen, LayoutDashboard, Megaphone, Search, Settings2, ShoppingBag, Star, Store, UserRound, UsersRound, Wallet, Wrench, Boxes } as const;

export function WorkspaceShell({ children, tenantName, userName, items, isPlatformAdmin }: { children: ReactNode; tenantName: string; userName: string; items: NavigationItem[]; isPlatformAdmin: boolean }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  function renderNavContents(onNavigate?: () => void) {
    const groups = ["Meu espaço", "Divulgação", "Comercial", "Operacional", "Financeiro", "Gestão"];
    return <>
      <Link className="flex items-center gap-2.5 px-4 pb-5 pt-5" href="/painel" onClick={onNavigate}><span className="flex size-9 items-center justify-center rounded-xl bg-emerald-950 text-[#c4f276]"><HeartHandshake className="size-4.5" /></span><span className="text-sm font-bold tracking-tight text-emerald-950">conecta<span className="text-emerald-700">serviços</span></span></Link>
      <div className="mx-3 mb-4 rounded-xl bg-slate-50 px-3 py-2.5"><p className="truncate text-xs font-semibold text-emerald-950">{tenantName}</p><p className="mt-0.5 truncate text-[11px] text-slate-500">{userName}</p></div>
      <nav aria-label="Menu do prestador" className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
        <Link className={navClass(pathname === "/painel")} href="/painel" onClick={onNavigate}><LayoutDashboard className="size-4" />Início</Link>
        {groups.map((group) => {
          const groupItems = items.filter((item) => item.group === group && item.code !== "dashboard");
          if (!groupItems.length) return null;
          return <section className="mt-5" key={group}><p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">{group}</p>{groupItems.map((item) => {
            const Icon = iconMap[item.icon as keyof typeof iconMap] ?? BriefcaseBusiness;
            const active = pathname === item.href || (item.href !== "/painel" && pathname.startsWith(`${item.href}/`));
            const href = item.allowed ? item.href : `/painel/modulos?modulo=${encodeURIComponent(item.code)}${item.permissionGranted ? "" : "&semPermissao=1"}`;
            return <Link aria-label={item.allowed ? item.label : `${item.label}: ${item.state}`} className={navClass(active)} href={href} key={item.code} onClick={onNavigate} title={!item.allowed ? item.state : undefined}><Icon className="size-4 shrink-0" /><span className="min-w-0 flex-1 truncate">{item.label}</span>{item.allowed ? active ? <span className="size-1.5 rounded-full bg-emerald-700" /> : null : <LockKeyhole aria-hidden="true" className="size-3.5 shrink-0 text-slate-400" />}</Link>;
          })}</section>;
        })}
        <section className="mt-5"><p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">Conta</p><Link className={navClass(pathname.startsWith("/painel/modulos"))} href="/painel/modulos" onClick={onNavigate}><Settings2 className="size-4" />Meus módulos</Link>{isPlatformAdmin ? <Link className={navClass(pathname.startsWith("/admin"))} href="/admin" onClick={onNavigate}><ShieldCheck className="size-4" />Administração</Link> : null}</section>
      </nav>
      <div className="border-t border-slate-100 p-3"><Link className="flex items-center justify-between rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50" href="/profissionais"><span className="inline-flex items-center gap-2"><Search className="size-4" />Ver marketplace</span><ArrowUpRight className="size-3.5" /></Link><form action="/api/auth/logout" method="post"><button className="mt-1 flex min-h-10 w-full items-center gap-2 rounded-xl px-3 text-xs font-semibold text-slate-500 hover:bg-slate-50 hover:text-slate-900" type="submit"><X className="size-4" />Sair da conta</button></form></div>
    </>;
  }

  return <div className="min-h-screen bg-[#f4f6f2] lg:pl-64">
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-slate-200 bg-white lg:flex">{renderNavContents()}</aside>
    <div className="sticky top-0 z-30 flex min-h-14 items-center justify-between border-b border-slate-200 bg-white px-4 lg:hidden"><Link className="flex items-center gap-2 text-sm font-bold text-emerald-950" href="/painel"><span className="flex size-8 items-center justify-center rounded-lg bg-emerald-950 text-[#c4f276]"><HeartHandshake className="size-4" /></span>conecta<span className="-ml-2 text-emerald-700">serviços</span></Link><button aria-expanded={mobileOpen} aria-label={mobileOpen ? "Fechar menu" : "Abrir menu"} className="flex size-10 items-center justify-center rounded-xl border border-slate-200 text-slate-700" onClick={() => setMobileOpen((open) => !open)} type="button">{mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}</button></div>
    {mobileOpen ? <div className="fixed inset-0 top-14 z-40 overflow-y-auto border-t border-slate-100 bg-white lg:hidden"><div className="flex min-h-[calc(100vh-3.5rem)] flex-col">{renderNavContents(() => setMobileOpen(false))}</div></div> : null}
    <div className="min-w-0">{children}</div>
  </div>;
}

function navClass(active: boolean) {
  return `flex min-h-10 items-center gap-3 rounded-xl px-3 text-[13px] font-medium transition ${active ? "bg-[#e9f4d7] text-emerald-950" : "text-slate-600 hover:bg-slate-50 hover:text-emerald-950"}`;
}
