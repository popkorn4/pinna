import "server-only";

import { notFound } from "next/navigation";

import { prisma } from "@/lib/db/prisma";
import { requireUser } from "@/lib/auth";

/**
 * Server-side guard: требует ADMIN роль.
 * При отсутствии роли возвращает 404 (а не 403 — не раскрываем существование маршрута).
 * Вызывается в начале каждого admin server action и server component layout.
 */
export async function requireAdmin() {
  const sessionUser = await requireUser();
  const dbUser = await prisma.user.findUnique({
    where: { id: sessionUser.id },
    select: { id: true, role: true },
  });
  if (dbUser?.role !== "ADMIN") notFound();
  return sessionUser;
}
