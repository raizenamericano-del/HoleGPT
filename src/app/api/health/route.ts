import { NextResponse } from "next/server";

import { providerInfo } from "@/lib/providers";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  let database = "connected";
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch {
    database = "unavailable";
  }
  return NextResponse.json({
    ok: database === "connected",
    service: "HoleGPT",
    database,
    providers: providerInfo(),
  });
}
