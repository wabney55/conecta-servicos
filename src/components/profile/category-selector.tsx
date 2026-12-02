"use client";

import { useState } from "react";

type CategoryOption = { id: string; name: string };

export function CategorySelector({
  categories,
  initialSelectedIds,
  limit,
}: {
  categories: CategoryOption[];
  initialSelectedIds: string[];
  limit: number;
}) {
  const [selectedIds, setSelectedIds] = useState(() => new Set(initialSelectedIds));

  function toggleCategory(categoryId: string, checked: boolean) {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (checked) next.add(categoryId);
      else next.delete(categoryId);
      return next;
    });
  }

  return (
    <section className="rounded-[1.75rem] border border-slate-200 bg-white p-5 sm:p-7">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-emerald-950">Categorias de serviço</h2>
          <p className="mt-1 text-sm text-slate-600">Escolha até {limit} categorias.</p>
        </div>
        <span aria-live="polite" className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800">
          {selectedIds.size}/{limit}
        </span>
      </div>
      <div className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((category) => {
          const checked = selectedIds.has(category.id);
          const limitReached = !checked && selectedIds.size >= limit;
          return (
            <label
              className={`flex min-h-11 items-center gap-3 rounded-xl border px-3 text-sm transition ${
                checked
                  ? "border-emerald-800/30 bg-emerald-50 text-emerald-950"
                  : limitReached
                    ? "cursor-not-allowed border-slate-100 bg-slate-50 text-slate-400"
                    : "border-slate-200 text-slate-700 hover:border-emerald-800/30"
              }`}
              key={category.id}
            >
              <input
                checked={checked}
                className="size-4 accent-emerald-900"
                disabled={limitReached}
                name="categoryIds"
                onChange={(event) => toggleCategory(category.id, event.currentTarget.checked)}
                type="checkbox"
                value={category.id}
              />
              <span>{category.name}</span>
            </label>
          );
        })}
      </div>
    </section>
  );
}
