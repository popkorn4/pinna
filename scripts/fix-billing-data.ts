/**
 * Идемпотентный скрипт чистки биллинг-данных.
 *
 * Шаг 1: Подписки с isLifetime=true AND expiresAt IS NOT NULL → expiresAt=NULL
 *         (гарантирует, что грандфайернутые/whitelist-пользователи никогда не слетят)
 *
 * Шаг 2: Подписки source=PAID без PaymentRecord(status=SUCCEEDED) — вывести список
 *         (выданы через mock, решение принимает владелец вручную, скрипт не удаляет)
 *
 * Запуск:
 *   DRY_RUN=1 npx tsx scripts/fix-billing-data.ts   ← только посмотреть
 *   npx tsx scripts/fix-billing-data.ts              ← реальный прогон
 */

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const DRY_RUN = process.env.DRY_RUN === "1";

async function main() {
  console.log(`Mode: ${DRY_RUN ? "DRY_RUN (no changes)" : "LIVE"}\n`);

  // ── Шаг 1: убрать expiresAt у пожизненных подписок ───────────────────────
  console.log("=== Шаг 1: isLifetime=true AND expiresAt IS NOT NULL ===");

  const lifetime = await prisma.userSubscription.findMany({
    where: {
      isLifetime: true,
      expiresAt: { not: null },
    },
    include: {
      user: { select: { email: true } },
    },
  });

  if (lifetime.length === 0) {
    console.log("  Нет записей — всё чисто.\n");
  } else {
    for (const sub of lifetime) {
      console.log(
        `  ${DRY_RUN ? "DRY" : "FIX "}  userId=${sub.userId}  email=${sub.user.email}  expiresAt=${sub.expiresAt?.toISOString()}  source=${sub.source}`,
      );
      if (!DRY_RUN) {
        await prisma.userSubscription.update({
          where: { userId: sub.userId },
          data: { expiresAt: null },
        });
      }
    }
    console.log(
      `  ${DRY_RUN ? "Would fix" : "Fixed"}: ${lifetime.length} запис(ей).\n`,
    );
  }

  // ── Шаг 2: source=PAID без SUCCEEDED PaymentRecord ───────────────────────
  console.log("=== Шаг 2: source=PAID без PaymentRecord(SUCCEEDED) ===");

  const paidSubs = await prisma.userSubscription.findMany({
    where: { source: "PAID", plan: { not: "FREE" } },
    include: {
      user: {
        select: {
          email: true,
          paymentRecords: {
            where: { status: "SUCCEEDED" },
            select: { id: true },
          },
        },
      },
    },
  });

  const orphaned = paidSubs.filter((s) => s.user.paymentRecords.length === 0);

  if (orphaned.length === 0) {
    console.log("  Нет подозрительных подписок.\n");
  } else {
    console.log("  ВНИМАНИЕ — подписки без оплаты (выданы через mock?):");
    for (const sub of orphaned) {
      console.log(
        `    userId=${sub.userId}  email=${sub.user.email}  plan=${sub.plan}  createdAt=${sub.createdAt.toISOString()}`,
      );
    }
    console.log(
      `\n  Найдено: ${orphaned.length}. Действие — ручное решение владельца (скрипт не удаляет).\n`,
    );
  }

  console.log("Готово.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
