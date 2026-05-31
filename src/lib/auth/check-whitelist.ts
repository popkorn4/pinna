import "server-only";

import { prisma } from "@/lib/db/prisma";

/**
 * Проверяет, есть ли email в активном CompWhitelist.
 * Если да — создаёт или обновляет UserSubscription(PREMIUM, WHITELIST, isLifetime=true)
 * и привязывает userId к записи whitelist.
 *
 * Вызывается при регистрации и при каждом входе (authorize callback).
 * Идемпотентна: повторный вызов не создаёт дублей.
 */
export async function checkAndApplyWhitelist(
  email: string,
  userId: string,
): Promise<void> {
  const entry = await prisma.compWhitelist.findUnique({
    where: { email },
    select: { id: true, active: true },
  });
  if (!entry?.active) return;

  await prisma.$transaction([
    // Связываем запись whitelist с userId (если ещё не привязана)
    prisma.compWhitelist.update({
      where: { email },
      data: { userId },
    }),
    // Upsert подписки: если есть — обновляем source/isLifetime/plan, если нет — создаём
    prisma.userSubscription.upsert({
      where: { userId },
      create: {
        userId,
        plan: "PREMIUM",
        source: "WHITELIST",
        isLifetime: true,
        status: "ACTIVE",
      },
      update: {
        plan: "PREMIUM",
        source: "WHITELIST",
        isLifetime: true,
        status: "ACTIVE",
        // Сбрасываем expiresAt — подписка бессрочная
        expiresAt: null,
        cancelAtPeriodEnd: false,
      },
    }),
  ]);
}
