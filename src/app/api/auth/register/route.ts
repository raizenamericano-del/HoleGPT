import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";

import { jsonError, ApiError } from "@/lib/api";
import {
  createSessionToken,
  SESSION_COOKIE,
  sessionCookieOptions,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, rateLimitHeaders } from "@/lib/rate-limit";
import { publicUser, getClientIp } from "@/lib/utils";
import { readJson, registerSchema, validate } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const limit = checkRateLimit(`register:${getClientIp(request)}`, 8, 15 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Terlalu banyak percobaan. Coba lagi dalam beberapa menit." },
        { status: 429, headers: rateLimitHeaders(limit) },
      );
    }
    const input = validate(registerSchema, await readJson(request));
    const email = input.email;
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) throw new ApiError("Email sudah terdaftar. Silakan login.", 409);
    const passwordHash = await bcrypt.hash(input.password, 12);
    const user = await prisma.user.create({
      data: { email, passwordHash, name: input.name?.trim() || null },
    });
    const sessionUser = publicUser(user);
    const token = await createSessionToken(sessionUser);
    const response = NextResponse.json({ user: sessionUser }, { status: 201 });
    response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
    return response;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return jsonError(new ApiError("Email sudah terdaftar. Silakan login.", 409));
    }
    return jsonError(error);
  }
}
