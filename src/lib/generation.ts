import type { Chat, Message } from "@prisma/client";

import { ApiError, notFoundError } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import type { ProviderMessage } from "@/lib/providers";
import { makeTitle } from "@/lib/utils";
import type { ModelProfileId } from "@/types";

export type GenerationInput = {
  chatId?: string;
  message?: string;
  model: ModelProfileId;
  regenerateMessageId?: string;
};

export type PreparedGeneration = {
  chat: Chat;
  messages: ProviderMessage[];
  userMessage?: Message;
  regenerateMessage?: Message;
};

const systemPrompt: ProviderMessage = {
  role: "system",
  content:
    "Kamu adalah HoleGPT, asisten AI yang membantu menulis, coding, dan menjawab pertanyaan. " +
    "Jawab dengan jelas, jujur, dan gunakan bahasa yang sama dengan pengguna. " +
    "Jangan mengklaim memiliki akses ke informasi atau tools yang tidak tersedia.",
};

function withoutChatRelations(value: Chat & { messages: Message[] }): Chat {
  const { messages: _messages, ...chat } = value;
  return chat;
}

function providerHistory(messages: Message[]): ProviderMessage[] {
  const history = messages
    .filter((message) => message.role === "user" || message.role === "assistant")
    .slice(-20)
    .map((message) => ({
      role: message.role as "user" | "assistant",
      content: message.content,
    }));
  return [systemPrompt, ...history];
}

export async function prepareGeneration(userId: string, input: GenerationInput): Promise<PreparedGeneration> {
  let chat: Chat;
  let history: Message[];
  let userMessage: Message | undefined;
  let regenerateMessage: Message | undefined;

  if (input.regenerateMessageId) {
    if (!input.chatId) throw new ApiError("chatId wajib diisi untuk regenerate.");
    const result = await prisma.chat.findFirst({
      where: { id: input.chatId, userId },
      include: { messages: { orderBy: { createdAt: "asc" } } },
    });
    if (!result) throw notFoundError("Chat tidak ditemukan.");
    chat = withoutChatRelations(result);
    history = result.messages;
    const targetIndex = history.findIndex(
      (message) => message.id === input.regenerateMessageId && message.role === "assistant",
    );
    if (targetIndex < 0) throw notFoundError("Pesan assistant tidak ditemukan.");
    if (targetIndex !== history.length - 1) {
      throw new ApiError("Regenerate hanya tersedia untuk pesan assistant terakhir.");
    }
    let userIndex = targetIndex - 1;
    while (userIndex >= 0 && history[userIndex].role !== "user") userIndex -= 1;
    if (userIndex < 0) throw new ApiError("Tidak ada pesan user yang dapat diregenerate.");
    regenerateMessage = history[targetIndex];
    history = history.slice(0, userIndex + 1);
  } else {
    if (!input.message) throw new ApiError("Pesan tidak boleh kosong.");
    if (input.chatId) {
      const result = await prisma.chat.findFirst({
        where: { id: input.chatId, userId },
        include: { messages: { orderBy: { createdAt: "asc" } } },
      });
      if (!result) throw notFoundError("Chat tidak ditemukan.");
      chat = withoutChatRelations(result);
      history = result.messages;
    } else {
      chat = await prisma.chat.create({
        data: { userId, title: makeTitle(input.message), model: input.model },
      });
      history = [];
    }

    const created = await prisma.$transaction(async (transaction) => {
      const message = await transaction.message.create({
        data: { chatId: chat.id, role: "user", content: input.message! },
      });
      const updatedChat = await transaction.chat.update({
        where: { id: chat.id },
        data: {
          model: input.model,
          ...(chat.title === "New chat" ? { title: makeTitle(input.message!) } : {}),
        },
      });
      return { message, chat: updatedChat };
    });
    userMessage = created.message;
    chat = created.chat;
    history = [...history, created.message];
  }

  return {
    chat,
    messages: providerHistory(history),
    userMessage,
    regenerateMessage,
  };
}
