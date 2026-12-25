import { randomBytes } from "crypto";

import type { SessionUser } from "@/types";

export function cn(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(" ");
}

export function randomToken(bytes = 32) {
  return randomBytes(bytes).toString("base64url");
}

export function getClientIp(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip") ?? "local";
}

export function makeTitle(content: string) {
  const clean = content.replace(/\s+/g, " ").trim();
  if (!clean) return "New chat";
  return clean.length > 48 ? `${clean.slice(0, 47)}…` : clean;
}

export function publicUser(user: { id: string; email: string; name: string | null }): SessionUser {
  return { id: user.id, email: user.email, name: user.name };
}

export function isoDate(value: Date) {
  return value.toISOString();
}

export function friendlyError(error: unknown) {
  if (error instanceof Error) return error.message;
  return "Terjadi kesalahan yang tidak terduga.";
}
