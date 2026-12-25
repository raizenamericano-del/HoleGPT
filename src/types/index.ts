export type MessageRole = "user" | "assistant";

export type ModelProfileId = "auto" | "fast" | "creative";

export interface SessionUser {
  id: string;
  email: string;
  name: string | null;
}

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  provider?: string | null;
  createdAt?: string;
}

export interface ChatSummary {
  id: string;
  title: string;
  model: string;
  shareToken: string | null;
  createdAt: string;
  updatedAt: string;
  _count?: { messages: number };
}

export interface ChatDetail extends ChatSummary {
  messages: ChatMessage[];
}

export interface ModelProfile {
  id: ModelProfileId;
  label: string;
  description: string;
}

export interface ProviderInfo {
  id: string;
  name: string;
  endpoint: string;
  model: string;
}
