import { readFile } from "node:fs/promises";
import { isAbsolute, resolve, sep } from "node:path";
import { get } from "@vercel/blob";
import { NextResponse } from "next/server";
import { notFound } from "next/navigation";
import { getTenantContext } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions/service";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string; imageId: string }> }) {
  const { slug, imageId } = await params;
  const image = await prisma.providerImage.findFirst({
    where: { id: imageId, profile: { is: { slug } }, tenant: { is: { status: "ACTIVE" } } },
    include: { profile: { select: { tenantId: true, isPublished: true } } },
  });
  if (!image) notFound();

  if (!image.profile.isPublished) {
    const context = await getTenantContext();
    if (!context || context.tenant.id !== image.tenantId || !(await hasPermission(context, "profile.view"))) notFound();
  }

  if (image.storageKey.startsWith("vercel/")) {
    try {
      const blob = await get(image.storageKey.slice("vercel/".length), { access: "private" });
      if (!blob || blob.statusCode !== 200 || !blob.stream) notFound();
      return new NextResponse(blob.stream, {
        headers: {
          "Content-Type": image.mimeType,
          "Content-Length": String(blob.blob.size ?? image.size),
          "Content-Disposition": "inline",
          "X-Content-Type-Options": "nosniff",
          "Cache-Control": image.profile.isPublished ? "public, max-age=3600, stale-while-revalidate=86400" : "private, no-store",
        },
      });
    } catch {
      notFound();
    }
  }

  const uploadsRoot = resolve(process.cwd(), "uploads");
  const filePath = resolve(uploadsRoot, ...image.storageKey.split(/[\\/]/));
  if (isAbsolute(filePath) && !filePath.startsWith(`${uploadsRoot}${sep}`)) notFound();
  let bytes: Buffer;
  try {
    bytes = await readFile(filePath);
  } catch {
    notFound();
  }

  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      "Content-Type": image.mimeType,
      "Content-Length": String(bytes.byteLength),
      "Content-Disposition": "inline",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": image.profile.isPublished ? "public, max-age=3600, stale-while-revalidate=86400" : "private, no-store",
    },
  });
}
