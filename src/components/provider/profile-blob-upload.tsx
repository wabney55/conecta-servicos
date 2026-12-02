"use client";

import { upload } from "@vercel/blob/client";
import { ImagePlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

const inputClass = "block min-h-10 w-full rounded-xl border border-slate-200 bg-white px-2 py-2 text-xs file:mr-2 file:rounded-full file:border-0 file:bg-emerald-950 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white";

export function ProfileBlobUpload({ tenantId, kind, compact = false }: { tenantId: string; kind: "PROFILE" | "COVER" | "PORTFOLIO"; compact?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [caption, setCaption] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const data = new FormData(event.currentTarget);
    const file = data.get("image");
    if (!(file instanceof File) || file.size < 1) {
      setError("Escolha uma imagem antes de enviar.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Cada imagem pode ter até 5 MB.");
      return;
    }

    setBusy(true);
    try {
      await upload(`profiles/${tenantId}/${kind}/${crypto.randomUUID()}`, file, {
        access: "private",
        contentType: file.type,
        handleUploadUrl: "/api/uploads/profile-images",
        clientPayload: JSON.stringify({ kind, caption }),
        onUploadProgress: ({ percentage }) => setProgress(Math.round(percentage)),
      });
      router.replace(kind === "PORTFOLIO" ? "/painel/perfil?imagem=salva" : "/painel/perfil?imagem=atualizada");
      router.refresh();
    } catch {
      setError("Não foi possível enviar a imagem. Confira o arquivo e tente novamente.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className={compact ? "mt-4 grid gap-3 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end" : "mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"}>
      <label className="block flex-1 space-y-1.5 text-xs font-semibold text-slate-700"><span>{kind === "PORTFOLIO" ? "Foto do trabalho" : "Escolher imagem"}</span><input accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" className={inputClass} disabled={busy} name="image" required type="file" /></label>
      {compact ? <label className="block space-y-1.5 text-xs font-semibold text-slate-700"><span>Legenda (opcional)</span><input className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal" disabled={busy} maxLength={120} onChange={(event) => setCaption(event.target.value)} placeholder="Ex.: Instalação elétrica residencial" value={caption} /></label> : null}
      <button className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full bg-emerald-950 px-4 text-xs font-semibold text-white hover:bg-emerald-900 disabled:cursor-wait disabled:opacity-60" disabled={busy} type="submit"><ImagePlus className="size-4" />{busy ? `Enviando ${progress}%` : compact ? "Adicionar foto" : "Salvar foto"}</button>
      {busy ? <progress aria-label="Progresso do envio" className="h-2 w-full accent-emerald-800 sm:col-span-3" max={100} value={progress} /> : null}
      {error ? <p role="alert" className="text-xs font-medium text-red-700 sm:col-span-3">{error}</p> : null}
    </form>
  );
}
