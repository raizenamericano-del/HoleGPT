import { NextResponse } from "next/server";

import { jsonError } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { toChatSummary } from "@/lib/chats";
import { prisma } from "@/lib/prisma";
import { readJson, createChatSchema, validate } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const chats = await prisma.chat.findMany({
      where: { userId: user.id },
      orderBy: { updatedAt: "desc" },
      take: 100,
      include: { _count: { select: { messages: true } } },
    });
    return NextResponse.json({ chats: chats.map(toChatSummary) });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const input = validate(createChatSchema, await readJson(request));
    const chat = await prisma.chat.create({
      data: {
        userId: user.id,
        title: input.title || "New chat",
        model: input.model,
      },
      include: { _count: { select: { messages: true } } },
    });
    return NextResponse.json({ chat: toChatSummary(chat) }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
