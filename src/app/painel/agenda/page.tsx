import type { Metadata } from "next";
import Link from "next/link";
import { BusinessCard, BusinessInput, BusinessSelect, BusinessShell } from "@/components/business/business-shell";
import { Button } from "@/components/ui/button";
import { requireBusinessAccess } from "@/lib/tenant/business-access";
import { prisma } from "@/lib/prisma";
import { createAppointment, updateAppointmentStatus } from "./actions";

export const metadata: Metadata = { title: "Agenda" };

const appointmentLabels = { SCHEDULED: "Agendado", CONFIRMED: "Confirmado", IN_PROGRESS: "Em andamento", COMPLETED: "Concluído", CANCELLED: "Cancelado", NO_SHOW: "Não compareceu" } as const;

export default async function SchedulePage({ searchParams }: { searchParams: Promise<{ date?: string; view?: string; erro?: string; salvo?: string }> }) {
  const context = await requireBusinessAccess("schedule", "schedule.view");
  const query = await searchParams;
  const requested = query.date && /^\d{4}-\d{2}-\d{2}$/.test(query.date) ? new Date(`${query.date}T12:00:00`) : new Date();
  const view = ["day", "week", "month"].includes(query.view ?? "") ? query.view! : "week";
  const start = new Date(requested);
  const end = new Date(requested);
  if (view === "day") { start.setHours(0, 0, 0, 0); end.setDate(end.getDate() + 1); end.setHours(0, 0, 0, 0); }
  if (view === "week") {
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7)); start.setHours(0, 0, 0, 0);
    end.setTime(start.getTime()); end.setDate(end.getDate() + 7);
  }
  if (view === "month") { start.setDate(1); start.setHours(0, 0, 0, 0); end.setMonth(end.getMonth() + 1, 1); end.setHours(0, 0, 0, 0); }
  const [appointments, customers, members, canManage] = await Promise.all([
    prisma.appointment.findMany({ where: { tenantId: context.tenant.id, startAt: { gte: start, lt: end } }, include: { customer: { select: { name: true, phone: true } }, assignee: { select: { name: true } } }, orderBy: { startAt: "asc" } }),
    prisma.customer.findMany({ where: { tenantId: context.tenant.id, isArchived: false }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    prisma.tenantMember.findMany({ where: { tenantId: context.tenant.id, isActive: true }, include: { user: { select: { id: true, name: true } } }, orderBy: { joinedAt: "asc" } }),
    import("@/lib/permissions/service").then(({ hasPermission }) => hasPermission(context, "schedule.manage")),
  ]);
  const dayShift = view === "day" ? 1 : view === "week" ? 7 : 30;
  const previous = new Date(requested); previous.setDate(previous.getDate() - dayShift);
  const next = new Date(requested); next.setDate(next.getDate() + dayShift);
  const dateString = (date: Date) => date.toISOString().slice(0, 10);

  return (
    <BusinessShell title="Agenda" description="Organize atendimentos e compromissos com clientes e responsáveis.">
      {query.salvo ? <Notice>Agendamento atualizado.</Notice> : null}{query.erro ? <Notice tone="error">Não foi possível concluir. Confira os horários e os vínculos.</Notice> : null}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex gap-2"><Link className="rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700" href={`/painel/agenda?date=${dateString(previous)}&view=${view}`}>Anterior</Link><Link className="rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700" href={`/painel/agenda?date=${dateString(next)}&view=${view}`}>Próximo</Link></div>
        <form action="/painel/agenda" className="flex flex-wrap gap-2"><input className="h-10 rounded-xl border border-slate-200 px-3 text-sm" defaultValue={dateString(requested)} name="date" type="date" /><select className="h-10 rounded-xl border border-slate-200 px-3 text-sm" defaultValue={view} name="view"><option value="day">Dia</option><option value="week">Semana</option><option value="month">Mês</option></select><Button size="small" type="submit" variant="secondary">Ver agenda</Button></form>
      </div>
      <div className="grid gap-5 lg:grid-cols-[0.8fr_1.2fr]">
        {canManage ? <BusinessCard title="Novo agendamento"><form action={createAppointment} className="space-y-3"><BusinessInput label="Título / serviço" maxLength={160} name="title" required /><div className="grid gap-3 sm:grid-cols-2"><BusinessInput label="Início" name="startAt" required type="datetime-local" /><BusinessInput label="Término" name="endAt" required type="datetime-local" /></div><BusinessSelect label="Cliente (opcional)" name="customerId"><option value="">Sem vínculo</option>{customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name}</option>)}</BusinessSelect><BusinessSelect label="Responsável" name="assignedUserId"><option value="">Sem responsável</option>{members.map(({ user }) => <option key={user.id} value={user.id}>{user.name}</option>)}</BusinessSelect><BusinessInput label="Endereço" maxLength={240} name="address" /><label className="block space-y-1.5 text-sm font-medium text-slate-700"><span>Detalhes</span><textarea className="min-h-20 w-full rounded-xl border border-slate-200 p-3 text-sm" name="description" /></label><Button type="submit">Agendar</Button></form></BusinessCard> : null}
        <div className="space-y-4">{appointments.length ? appointments.map((appointment) => <BusinessCard key={appointment.id} title={appointment.title}><p className="text-sm font-semibold text-emerald-950">{appointment.startAt.toLocaleString("pt-BR")} – {appointment.endAt.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</p><p className="mt-1 text-xs text-slate-500">{appointmentLabels[appointment.status]}{appointment.customer ? ` · ${appointment.customer.name}` : ""}{appointment.assignee ? ` · ${appointment.assignee.name}` : ""}{appointment.address ? ` · ${appointment.address}` : ""}</p>{appointment.description ? <p className="mt-3 text-sm text-slate-700">{appointment.description}</p> : null}{canManage && !["COMPLETED", "CANCELLED", "NO_SHOW"].includes(appointment.status) ? <form action={updateAppointmentStatus} className="mt-4 flex gap-2"><input name="id" type="hidden" value={appointment.id} /><BusinessSelect label="Atualizar status" name="status"><option value="CONFIRMED">Confirmado</option><option value="IN_PROGRESS">Em andamento</option><option value="COMPLETED">Concluído</option><option value="CANCELLED">Cancelado</option><option value="NO_SHOW">Não compareceu</option></BusinessSelect><div className="self-end"><Button size="small" type="submit">Salvar</Button></div></form> : null}</BusinessCard>) : <BusinessCard title="Agenda vazia"><p className="text-sm text-slate-500">Nenhum atendimento no período selecionado.</p></BusinessCard>}</div>
      </div>
    </BusinessShell>
  );
}

function Notice({ children, tone = "ok" }: { children: React.ReactNode; tone?: "ok" | "error" }) { return <p className={`mb-4 rounded-xl px-4 py-3 text-sm ${tone === "error" ? "bg-red-50 text-red-800" : "bg-emerald-50 text-emerald-800"}`}>{children}</p>; }
