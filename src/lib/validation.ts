import { z } from "zod";

export const emailSchema = z.string().trim().toLowerCase().email("Email tidak valid.").max(254);
export const passwordSchema = z.string().min(8, "Password minimal 8 karakter.").max(128);

export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  name: z.string().trim().min(1, "Nama wajib diisi.").max(80).optional(),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password wajib diisi.").max(128),
});

export const modelSchema = z.enum(["auto", "fast", "creative"]);

export const createChatSchema = z.object({
  title: z.string().trim().min(1).max(80).optional(),
  model: modelSchema.default("auto"),
});

export const updateChatSchema = z.object({
  title: z.string().trim().min(1).max(80).optional(),
  model: modelSchema.optional(),
});

export const chatRequestSchema = z
  .object({
    chatId: z.string().min(1).max(100).optional(),
    message: z.string().trim().min(1, "Pesan tidak boleh kosong.").max(12000).optional(),
    model: modelSchema.default("auto"),
    regenerateMessageId: z.string().min(1).max(100).optional(),
  })
  .refine((value) => Boolean(value.message) !== Boolean(value.regenerateMessageId), {
    message: "Kirim message atau regenerateMessageId, tidak keduanya.",
  });

export class InputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InputError";
  }
}

export class RequestValidationError extends Error {
  issues: z.ZodIssue[];

  constructor(issues: z.ZodIssue[]) {
    super(issues[0]?.message ?? "Format request tidak valid.");
    this.name = "RequestValidationError";
    this.issues = issues;
  }
}

export function validate<S extends z.ZodTypeAny>(schema: S, value: unknown): z.infer<S> {
  const result = schema.safeParse(value);
  if (!result.success) throw new RequestValidationError(result.error.issues);
  return result.data as z.infer<S>;
}

export async function readJson(request: Request): Promise<unknown> {
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > 100_000) throw new InputError("Body request terlalu besar.");
  let text: string;
  try {
    text = await request.text();
  } catch {
    throw new InputError("Body request tidak dapat dibaca.");
  }
  if (text.length > 100_000) throw new InputError("Body request terlalu besar.");
  if (!text) return {};
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new InputError("JSON request tidak valid.");
  }
}
