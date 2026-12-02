import { NextResponse } from "next/server";
import { clearCurrentSession } from "@/lib/auth/session";

export const runtime = "nodejs";

export async function POST(request: Request) {
  await clearCurrentSession();
  return NextResponse.redirect(new URL("/", request.url), { status: 303 });
}
