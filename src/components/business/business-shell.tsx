import type { ReactNode } from "react";

export function BusinessShell({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <main className="min-h-screen bg-[#f4f6f2]">
      <div className="mx-auto max-w-7xl px-5 py-9 sm:px-8 sm:py-12 lg:px-10">
        <div className="mb-7"><p className="text-sm font-medium text-emerald-800">{title}</p><h1 className="mt-1 text-3xl font-semibold tracking-[-0.045em] text-emerald-950">{title}</h1><p className="mt-2 text-sm text-slate-600">{description}</p></div>
        {children}
      </div>
    </main>
  );
}

export function BusinessCard({ title, children }: { title: string; children: ReactNode }) {
  return <section className="rounded-[1.5rem] border border-slate-200 bg-white p-5 sm:p-6"><h2 className="text-lg font-semibold text-emerald-950">{title}</h2><div className="mt-4">{children}</div></section>;
}

export function BusinessInput({ label, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return <label className="block space-y-1.5 text-sm font-medium text-slate-700"><span>{label}</span><input className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-emerald-800 focus:ring-4 focus:ring-emerald-900/10" {...props} /></label>;
}

export function BusinessSelect({ label, children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement> & { label: string }) {
  return <label className="block space-y-1.5 text-sm font-medium text-slate-700"><span>{label}</span><select className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-emerald-800 focus:ring-4 focus:ring-emerald-900/10" {...props}>{children}</select></label>;
}
