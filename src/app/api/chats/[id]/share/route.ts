import { NextResponse } from "next/server";

import { jsonError, notFoundError } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { randomToken } from "@/lib/utils";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Context) {
  try {
    const { id } = await params;
    const user = await requireUser();
    const chat = await prisma.chat.findFirst({ where: { id, userId: user.id } });
    if (!chat) throw notFoundError("Chat tidak ditemukan.");
    const shareToken = chat.shareToken ?? randomToken(24);
    if (!chat.shareToken) {
      await prisma.chat.update({ where: { id: chat.id }, data: { shareToken } });
    }
    const origin = new URL(request.url).origin;
    return NextResponse.json({ token: shareToken, url: `${origin}/share/${shareToken}` });
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(_request: Request, { params }: Context) {
  try {
    const { id } = await params;
    const user = await requireUser();
    const chat = await prisma.chat.findFirst({ where: { id, userId: user.id } });
    if (!chat) throw notFoundError("Chat tidak ditemukan.");
    await prisma.chat.update({ where: { id: chat.id }, data: { shareToken: null } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}
