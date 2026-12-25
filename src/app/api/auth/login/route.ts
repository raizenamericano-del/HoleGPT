import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";

import { ApiError, jsonError } from "@/lib/api";
import {
  createSessionToken,
  SESSION_COOKIE,
  sessionCookieOptions,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, rateLimitHeaders } from "@/lib/rate-limit";
import { getClientIp, publicUser } from "@/lib/utils";
import { loginSchema, readJson, validate } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const limit = checkRateLimit(`login:${getClientIp(request)}`, 10, 15 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Terlalu banyak percobaan login. Coba lagi nanti." },
        { status: 429, headers: rateLimitHeaders(limit) },
      );
    }
    const input = validate(loginSchema, await readJson(request));
    const user = await prisma.user.findUnique({ where: { email: input.email } });
    const valid = user ? await bcrypt.compare(input.password, user.passwordHash) : false;
    if (!user || !valid) throw new ApiError("Email atau password salah.", 401);
    const sessionUser = publicUser(user);
    const token = await createSessionToken(sessionUser);
    const response = NextResponse.json({ user: sessionUser });
    response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
    return response;
  } catch (error) {
    return jsonError(error);
  }
}
