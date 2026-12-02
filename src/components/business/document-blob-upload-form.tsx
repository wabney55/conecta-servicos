"use client";

import { upload } from "@vercel/blob/client";
import { Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

type Choice = { id: string; label: string };
type Group = { label: string; type: "CUSTOMER" | "QUOTE" | "SERVICE_ORDER"; options: Choice[] };

export function DocumentBlobUploadForm({
  tenantId,
  maxFileSizeBytes,
  groups,
}: {
  tenantId: string;
  maxFileSizeBytes: number;
  groups: Group[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const form = new FormData(event.currentTarget);
    const file = form.get("document");
    if (!(file instanceof File) || file.size < 1) {
      setError("Escolha um arquivo antes de enviar.");
      return;
    }
    if (file.size > maxFileSizeBytes) {
      setError(`Este arquivo ultrapassa o limite de ${Math.round(maxFileSizeBytes / (1024 * 1024))} MB.`);
      return;
    }

    const mimeByExtension: Record<string, string> = {
      pdf: "application/pdf",
      jpg: "image/jpeg",
      jpeg: "image/jpeg",
      png: "image/png",
      webp: "image/webp",
    };
    const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
    const contentType = mimeByExtension[extension];
    if (!contentType) {
      setError("Envie somente PDF, JPG, PNG ou WEBP.");
      return;
    }

    setBusy(true);
    try {
      await upload(`documents/${tenantId}/${crypto.randomUUID()}`, file, {
        access: "private",
        contentType,
        handleUploadUrl: "/api/uploads/documents",
        clientPayload: JSON.stringify({ fileName: file.name, entity: String(form.get("entity") ?? "GENERAL") }),
        multipart: file.size > 4 * 1024 * 1024,
        onUploadProgress: ({ percentage }) => setProgress(Math.round(percentage)),
      });
      router.replace("/painel/documentos?salvo=1");
      router.refresh();
    } catch {
      setError("Não foi possível enviar o arquivo. Confira sua conexão e tente novamente.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <label className="block space-y-1.5 text-sm font-medium text-slate-700"><span>Vincular a</span><select className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-emerald-800" disabled={busy} name="entity" defaultValue="GENERAL"><option value="GENERAL">Sem vínculo</option>{groups.map((group) => group.options.length ? <optgroup key={group.label} label={group.label}>{group.options.map((option) => <option key={option.id} value={`${group.type}:${option.id}`}>{option.label}</option>)}</optgroup> : null)}</select></label>
      <label className="block space-y-1.5 text-sm font-medium text-slate-700"><span>Arquivo</span><input accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp" className="block min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs file:mr-3 file:rounded-full file:border-0 file:bg-emerald-950 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-white" disabled={busy} name="document" required type="file" /></label>
      <button className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-950 px-4 text-sm font-semibold text-white hover:bg-emerald-900 disabled:cursor-wait disabled:opacity-60" disabled={busy} type="submit"><Upload className="size-4" />{busy ? `Enviando ${progress}%` : "Enviar arquivo"}</button>
      {busy ? <progress aria-label="Progresso do envio" className="h-2 w-full accent-emerald-800" max={100} value={progress} /> : null}
      {error ? <p role="alert" className="text-sm font-medium text-red-700">{error}</p> : null}
    </form>
  );
}
