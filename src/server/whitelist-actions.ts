"use server";

import { prisma } from "@/lib/db/prisma";
import { requireAdmin } from "@/lib/auth/require-admin";
import {
  actionError,
  actionOk,
  type ActionResult,
} from "@/types/action-result";
import { z } from "zod";

const addSchema = z.object({
  email: z.string().email("Некорректный email"),
  reason: z.string().optional(),
});

export async function addToWhitelist(input: {
  email: string;
  reason?: string;
}): Promise<ActionResult<{ id: string }>> {
  const admin = await requireAdmin();

  const parsed = addSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return actionError(issue?.message ?? "Некорректные данные");
  }

  const { email, reason } = parsed.data;

  const existing = await prisma.compWhitelist.findUnique({ where: { email } });
  if (existing) {
    if (existing.active) return actionError("Email уже в whitelist");
    // Реактивируем деактивированную запись
    const updated = await prisma.compWhitelist.update({
      where: { email },
      data: { active: true, grantedById: admin.id, reason: reason ?? existing.reason },
      select: { id: true },
    });
    return actionOk({ id: updated.id });
  }

  const entry = await prisma.compWhitelist.create({
    data: { email, grantedById: admin.id, reason },
    select: { id: true },
  });

  return actionOk({ id: entry.id });
}

export async function deactivateWhitelist(
  id: string,
): Promise<ActionResult<null>> {
  await requireAdmin();

  const entry = await prisma.compWhitelist.findUnique({
    where: { id },
    select: { id: true, active: true },
  });
  if (!entry) return actionError("Запись не найдена");
  if (!entry.active) return actionError("Уже деактивирована");

  await prisma.compWhitelist.update({
    where: { id },
    data: { active: false },
  });

  return actionOk(null);
}

export type WhitelistEntry = {
  id: string;
  email: string;
  userId: string | null;
  reason: string | null;
  active: boolean;
  createdAt: Date;
  grantedBy: { name: string | null; email: string };
  user: { name: string | null } | null;
};

export async function listWhitelist(): Promise<WhitelistEntry[]> {
  await requireAdmin();

  return prisma.compWhitelist.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      email: true,
      userId: true,
      reason: true,
      active: true,
      createdAt: true,
      grantedBy: { select: { name: true, email: true } },
      user: { select: { name: true } },
    },
  });
}
