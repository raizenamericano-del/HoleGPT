import type { ModelProfileId } from "@/types";

import { MODEL_PROFILES } from "@/lib/model-profiles";

export { MODEL_PROFILES } from "@/lib/model-profiles";

export type ProviderId = "vireonix" | "apiaifree" | "pollinations";

export type ProviderMessage = {
  role: "system" | "user" | "assistant";
  content: string;
  };

export type ProviderConfig = {
  id: ProviderId;
  name: string;
  endpoint: string;
  model: string;
};

export const PROVIDERS: ProviderConfig[] = [
  {
    id: "vireonix",
    name: "Vireonix",
    endpoint: "https://vireonix.ai/v1/chat/completions",
    model: "auto",
  },
  {
    id: "apiaifree",
    name: "APIAIFree",
    endpoint: "https://api.apiaifree.com/v1/chat/completions",
    model: "free-ai",
  },
  {
    id: "pollinations",
    name: "Pollinations Classic",
    endpoint: "https://text.pollinations.ai/v1/chat/completions",
    model: "openai-fast",
  },
];

const profileSettings: Record<ModelProfileId, { temperature: number; maxTokens: number }> = {
  auto: { temperature: 0.7, maxTokens: 1400 },
  fast: { temperature: 0.25, maxTokens: 900 },
  creative: { temperature: 1, maxTokens: 1800 },
};

export class ProviderError extends Error {
  providerId: ProviderId;
  status?: number;
  retryAfter?: number;

  constructor(providerId: ProviderId, message: string, status?: number, retryAfter?: number) {
    super(message);
    this.name = "ProviderError";
    this.providerId = providerId;
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

export function providersForProfile(profile: ModelProfileId): ProviderConfig[] {
  const order: Record<ModelProfileId, ProviderId[]> = {
    auto: ["vireonix", "apiaifree", "pollinations"],
    fast: ["apiaifree", "vireonix", "pollinations"],
    creative: ["pollinations", "vireonix", "apiaifree"],
  };
  return order[profile].map((id) => PROVIDERS.find((provider) => provider.id === id)!);
}

export function providerInfo() {
  return PROVIDERS.map((provider) => ({
    id: provider.id,
    name: provider.name,
    endpoint: provider.endpoint,
    model: provider.model,
  }));
}

function timeoutSignal(parentSignal?: AbortSignal) {
  const controller = new AbortController();
  const onAbort = () => controller.abort(parentSignal?.reason);
  if (parentSignal?.aborted) onAbort();
  else parentSignal?.addEventListener("abort", onAbort, { once: true });
  const timer = setTimeout(() => controller.abort(new Error("Provider timeout")), 90_000);
  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timer);
      parentSignal?.removeEventListener("abort", onAbort);
    },
  };
}

async function* streamLines(stream: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let finished = false;

  try {
    while (!finished) {
      const result = await reader.read();
      finished = result.done === true;
      if (!finished && result.value) {
        buffer += decoder.decode(result.value, { stream: true });
      }

      let newline = buffer.indexOf("\n");
      while (newline !== -1) {
        const line = buffer.slice(0, newline).replace(/\r$/, "");
        buffer = buffer.slice(newline + 1);
        yield line;
        newline = buffer.indexOf("\n");
      }
    }

    buffer += decoder.decode();
    if (buffer.length > 0) yield buffer.replace(/\r$/, "");
  } finally {
    try {
      await reader.cancel();
    } catch {
      // The stream may already be closed or errored.
    }
    reader.releaseLock();
  }
}

async function* streamEvents(stream: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  let dataLines: string[] = [];
  for await (const line of streamLines(stream)) {
    if (line === "") {
      if (dataLines.length > 0) {
        yield dataLines.join("\n");
        dataLines = [];
      }
      continue;
    }
    if (line.startsWith("data:")) {
      dataLines.push(line.slice(5).replace(/^ /, ""));
    }
  }
  if (dataLines.length > 0) yield dataLines.join("\n");
}

function contentFromPayload(payload: unknown): string {
  if (typeof payload === "string") return payload;
  if (!payload || typeof payload !== "object") return "";
  const object = payload as {
    error?: { message?: string } | string;
    choices?: Array<{
      delta?: { content?: unknown };
      message?: { content?: unknown };
      content?: unknown;
    }>;
  };
  if (object.error) {
    const message = typeof object.error === "string" ? object.error : object.error.message;
    throw new Error(message || "Provider mengembalikan error.");
  }
  const choice = object.choices?.[0];
  const content = choice?.delta?.content ?? choice?.message?.content ?? choice?.content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === "string") return part;
        if (part && typeof part === "object" && "text" in part) {
          return String((part as { text: unknown }).text ?? "");
        }
        return "";
      })
      .join("");
  }
  return "";
}

async function responseError(provider: ProviderConfig, response: Response) {
  const retryAfter = Number(response.headers.get("retry-after") ?? 0) || undefined;
  let detail = "";
  try {
    const body = await response.text();
    const parsed = JSON.parse(body) as { error?: { message?: string } | string; message?: string };
    const message = typeof parsed.error === "string" ? parsed.error : parsed.error?.message ?? parsed.message;
    if (message && message.length < 240) detail = ` ${message}`;
  } catch {
    // The status is enough for the client; provider HTML is intentionally not forwarded.
  }
  return new ProviderError(
    provider.id,
    `${provider.name} tidak tersedia (HTTP ${response.status}).${detail}`,
    response.status,
    retryAfter,
  );
}

export async function* streamProvider(
  provider: ProviderConfig,
  messages: ProviderMessage[],
  profile: ModelProfileId,
  parentSignal?: AbortSignal,
): AsyncGenerator<string> {
  const settings = profileSettings[profile];
  const timeout = timeoutSignal(parentSignal);
  try {
    const response = await fetch(provider.endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "text/event-stream, application/json",
        "User-Agent": "HoleGPT/1.0",
      },
      body: JSON.stringify({
        model: provider.model,
        messages,
        stream: true,
        temperature: settings.temperature,
        max_tokens: settings.maxTokens,
      }),
      signal: timeout.signal,
      cache: "no-store",
    });

    if (!response.ok) throw await responseError(provider, response);
    if (!response.body) throw new ProviderError(provider.id, `${provider.name} mengembalikan body kosong.`);

    const contentType = response.headers.get("content-type") ?? "";
    if (contentType.includes("text/event-stream")) {
      for await (const event of streamEvents(response.body)) {
        if (event.trim() === "[DONE]") return;
        let payload: unknown;
        try {
          payload = JSON.parse(event);
        } catch {
          throw new ProviderError(provider.id, `${provider.name} mengirim SSE yang tidak valid.`);
        }
        const content = contentFromPayload(payload);
        if (content) yield content;
      }
    } else {
      // Some public gateways ignore stream:true and return a normal JSON response.
      const payload = await response.json() as unknown;
      const content = contentFromPayload(payload);
      if (!content) throw new ProviderError(provider.id, `${provider.name} tidak mengembalikan teks.`);
      yield content;
    }
  } catch (error) {
    if (error instanceof ProviderError) throw error;
    if (parentSignal?.aborted) throw error;
    const message = error instanceof Error && error.message === "Provider timeout"
      ? "Provider timeout setelah 90 detik."
      : error instanceof Error ? error.message : "Koneksi provider gagal.";
    throw new ProviderError(provider.id, message);
  } finally {
    timeout.cleanup();
  }
}
