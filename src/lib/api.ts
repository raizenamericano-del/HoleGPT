import { NextResponse } from "next/server";
import { ZodError } from "zod";

import { AuthError } from "@/lib/auth";
import { InputError, RequestValidationError } from "@/lib/validation";

export class ApiError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function jsonError(error: unknown) {
  if (error instanceof AuthError || error instanceof ApiError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof InputError || error instanceof RequestValidationError || error instanceof ZodError) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  console.error("[HoleGPT API]", error);
  return NextResponse.json({ error: "Terjadi kesalahan pada server. Silakan coba lagi." }, { status: 500 });
}

export function notFoundError(message = "Data tidak ditemukan.") {
  return new ApiError(message, 404);
}
