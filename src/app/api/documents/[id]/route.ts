import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { get } from "@vercel/blob";
import { getTenantContext } from "@/lib/auth/session";
import { hasModuleAccess } from "@/lib/monetization/access";
import { hasPermission } from "@/lib/permissions/service";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

const safeMimeTypes = new Set(["application/pdf", "image/jpeg", "image/png", "image/webp"]);

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const context = await getTenantContext();
  if (!context) return new Response("Não autenticado.", { status: 401 });
  const [permitted, allowed, { id }] = await Promise.all([
    hasPermission(context, "documents.view"),
    hasModuleAccess(context.tenant.id, "documents"),
    params,
  ]);
  if (!permitted || !allowed) return new Response("Documento não encontrado.", { status: 404 });

  const document = await prisma.document.findFirst({ where: { id, tenantId: context.tenant.id } });
  if (!document || !safeMimeTypes.has(document.mimeType)) {
    return new Response("Documento não encontrado.", { status: 404 });
  }

  if (document.storageKey.startsWith("vercel/")) {
    const pathname = document.storageKey.slice("vercel/".length);
    if (!pathname.startsWith(`documents/${context.tenant.id}/`) || pathname.includes("..")) return new Response("Documento não encontrado.", { status: 404 });
    try {
      const stored = await get(pathname, { access: "private" });
      if (!stored || stored.statusCode !== 200 || !stored.stream) return new Response("Documento não encontrado.", { status: 404 });
      const asciiName = document.fileName.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
      const encodedName = encodeURIComponent(document.fileName).replace(/[!'()*]/g, (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`);
      return new Response(stored.stream, {
        headers: {
          "Content-Type": document.mimeType,
          "Content-Length": String(document.size),
          "Content-Disposition": `attachment; filename="${asciiName}"; filename*=UTF-8''${encodedName}`,
          "X-Content-Type-Options": "nosniff",
          "Cache-Control": "private, no-store",
        },
      });
    } catch {
      return new Response("Documento não encontrado.", { status: 404 });
    }
  }

  if (!/^[0-9a-f-]{36}$/i.test(document.storageKey)) return new Response("Documento não encontrado.", { status: 404 });

  try {
    const file = await readFile(join(process.cwd(), "uploads", document.storageKey));
    const asciiName = document.fileName.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
    const encodedName = encodeURIComponent(document.fileName).replace(/[!'()*]/g, (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`);
    return new Response(new Uint8Array(file), {
      headers: {
        "Content-Type": document.mimeType,
        "Content-Length": String(file.byteLength),
        "Content-Disposition": `attachment; filename="${asciiName}"; filename*=UTF-8''${encodedName}`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return new Response("Documento não encontrado.", { status: 404 });
  }
}
