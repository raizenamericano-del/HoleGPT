import type { Chat, Message } from "@prisma/client";

import type { ChatMessage, ChatSummary, MessageRole } from "@/types";

export type ChatWithCount = Chat & { _count?: { messages: number } };

export function toChatSummary(chat: ChatWithCount): ChatSummary {
  return {
    id: chat.id,
    title: chat.title,
    model: chat.model,
    shareToken: chat.shareToken,
    createdAt: chat.createdAt.toISOString(),
    updatedAt: chat.updatedAt.toISOString(),
    ...(chat._count ? { _count: chat._count } : {}),
  };
}

export function toChatMessage(message: Message): ChatMessage {
  return {
    id: message.id,
    role: message.role as MessageRole,
    content: message.content,
    provider: message.provider,
    createdAt: message.createdAt.toISOString(),
  };
}
