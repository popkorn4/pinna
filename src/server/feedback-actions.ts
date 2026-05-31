"use server";

import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db/prisma";
import { actionError, actionOk, type ActionResult } from "@/types/action-result";

const feedbackSchema = z.object({
  message: z.string().trim().min(3, "Слишком коротко").max(2000, "Не более 2000 символов"),
});

export async function submitFeedback(
  input: { message: string },
): Promise<ActionResult<void>> {
  const parsed = feedbackSchema.safeParse(input);
  if (!parsed.success) {
    const first = parsed.error.issues[0]?.message ?? "Проверьте поле";
    return actionError(first);
  }

  const user = await getCurrentUser();

  try {
    await prisma.feedbackEntry.create({
      data: {
        message: parsed.data.message,
        userId: user?.id ?? null,
      },
    });
    return actionOk(undefined);
  } catch {
    return actionError("Не удалось отправить. Попробуйте позже.");
  }
}
