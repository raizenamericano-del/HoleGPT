import { NextResponse } from "next/server";

import { ApiError, jsonError, notFoundError } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { toChatMessage, toChatSummary } from "@/lib/chats";
import { prisma } from "@/lib/prisma";
import { readJson, updateChatSchema, validate } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

async function ownedChat(id: string, userId: string) {
  const chat = await prisma.chat.findFirst({ where: { id, userId } });
  if (!chat) throw notFoundError("Chat tidak ditemukan.");
  return chat;
}

export async function GET(_request: Request, { params }: Context) {
  try {
    const { id } = await params;
    const user = await requireUser();
    await ownedChat(id, user.id);
    const chat = await prisma.chat.findUnique({
      where: { id },
      include: {
        messages: { orderBy: { createdAt: "asc" } },
        _count: { select: { messages: true } },
      },
    });
    if (!chat) throw notFoundError();
    return NextResponse.json({
      chat: { ...toChatSummary(chat), messages: chat.messages.map(toChatMessage) },
    });
  } catch (error) {
    return jsonError(error);
  }
}

export async function PATCH(request: Request, { params }: Context) {
  try {
    const { id } = await params;
    const user = await requireUser();
    await ownedChat(id, user.id);
    const input = validate(updateChatSchema, await readJson(request));
    if (!input.title && !input.model) throw new ApiError("Tidak ada perubahan yang dikirim.");
    const chat = await prisma.chat.update({
      where: { id },
      data: {
        ...(input.title ? { title: input.title } : {}),
        ...(input.model ? { model: input.model } : {}),
      },
      include: { _count: { select: { messages: true } } },
    });
    return NextResponse.json({ chat: toChatSummary(chat) });
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(_request: Request, { params }: Context) {
  try {
    const { id } = await params;
    const user = await requireUser();
    await ownedChat(id, user.id);
    await prisma.chat.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}
