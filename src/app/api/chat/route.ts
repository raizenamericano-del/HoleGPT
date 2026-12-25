import { NextResponse } from "next/server";

import { jsonError } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { prepareGeneration } from "@/lib/generation";
import { prisma } from "@/lib/prisma";
import {
  ProviderError,
  providersForProfile,
  streamProvider,
} from "@/lib/providers";
import { checkRateLimit, rateLimitHeaders } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/utils";
import { chatRequestSchema, readJson, validate } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const userLimit = checkRateLimit(`chat:user:${user.id}`, 20, 10 * 60 * 1000);
    const ipLimit = checkRateLimit(`chat:ip:${getClientIp(request)}`, 60, 10 * 60 * 1000);
    if (!userLimit.allowed || !ipLimit.allowed) {
      return NextResponse.json(
        { error: "Rate limit tercapai. Tunggu beberapa saat sebelum mengirim pesan lagi." },
        { status: 429, headers: rateLimitHeaders(!userLimit.allowed ? userLimit : ipLimit) },
      );
    }

    const input = validate(chatRequestSchema, await readJson(request));
    const prepared = await prepareGeneration(user.id, input);
    const encoder = new TextEncoder();
    const generationController = new AbortController();
    const forwardAbort = () => generationController.abort(request.signal.reason);
    if (request.signal.aborted) forwardAbort();
    else request.signal.addEventListener("abort", forwardAbort, { once: true });
    let cancelled = false;
    let closed = false;

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const send = (event: string, data: unknown) => {
          if (cancelled || closed) return;
          try {
            controller.enqueue(
              encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`),
            );
          } catch {
            cancelled = true;
          }
        };
        const close = () => {
          if (closed) return;
          closed = true;
          request.signal.removeEventListener("abort", forwardAbort);
          try {
            controller.close();
          } catch {
            // The browser may already have cancelled the response.
          }
        };

        send("meta", {
          chatId: prepared.chat.id,
          userMessageId: prepared.userMessage?.id ?? null,
          regenerateMessageId: prepared.regenerateMessage?.id ?? null,
        });

        const failures: Array<{ provider: string; message: string }> = [];
        for (const provider of providersForProfile(input.model)) {
          let attemptText = "";
          try {
            for await (const chunk of streamProvider(
              provider,
              prepared.messages,
              input.model,
              generationController.signal,
            )) {
              if (cancelled || generationController.signal.aborted) {
                close();
                return;
              }
              if (!chunk) continue;
              attemptText += chunk;
              send("delta", { text: chunk, provider: provider.id });
            }
            if (!attemptText.trim()) {
              throw new ProviderError(provider.id, `${provider.name} mengembalikan respons kosong.`);
            }

            let savedMessageId: string | null = null;
            let persisted = true;
            try {
              if (prepared.regenerateMessage) {
                const oldMessage = prepared.regenerateMessage;
                const saved = await prisma.$transaction(async (transaction) => {
                  await transaction.message.delete({ where: { id: oldMessage.id } });
                  const created = await transaction.message.create({
                    data: {
                      chatId: prepared.chat.id,
                      role: "assistant",
                      content: attemptText,
                      provider: provider.id,
                    },
                  });
                  await transaction.chat.update({
                    where: { id: prepared.chat.id },
                    data: { model: input.model },
                  });
                  return created;
                });
                savedMessageId = saved.id;
              } else {
                const saved = await prisma.$transaction(async (transaction) => {
                  const created = await transaction.message.create({
                    data: {
                      chatId: prepared.chat.id,
                      role: "assistant",
                      content: attemptText,
                      provider: provider.id,
                    },
                  });
                  await transaction.chat.update({
                    where: { id: prepared.chat.id },
                    data: { model: input.model },
                  });
                  return created;
                });
                savedMessageId = saved.id;
              }
            } catch (databaseError) {
              persisted = false;
              console.error("[HoleGPT] Could not persist assistant message", databaseError);
            }

            send("done", {
              text: attemptText,
              provider: provider.name,
              providerId: provider.id,
              messageId: savedMessageId,
              chatId: prepared.chat.id,
              persisted,
            });
            close();
            return;
          } catch (error) {
            if (cancelled || generationController.signal.aborted) {
              close();
              return;
            }
            if (attemptText.length > 0) {
              // The client clears this attempt before the next provider starts.
              send("reset", { provider: provider.id, reason: "failover" });
            }
            const message = error instanceof Error ? error.message : "Provider gagal.";
            failures.push({ provider: provider.name, message });
            console.error(`[HoleGPT provider:${provider.id}]`, message);
          }
        }

        send("error", {
          message: "Semua provider publik sedang tidak tersedia. Coba lagi dalam beberapa saat.",
          details: failures,
        });
        close();
      },
      cancel() {
        cancelled = true;
        generationController.abort();
        request.signal.removeEventListener("abort", forwardAbort);
      },
    });

    return new Response(stream, {
      headers: {
        ...rateLimitHeaders(userLimit),
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}
