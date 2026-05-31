/**
 * Идемпотентный скрипт грандфайеринга: выдаёт PREMIUM+GRANDFATHERED+isLifetime=true
 * всем пользователям, зарегистрированным до указанной даты (по умолчанию — дата деплоя).
 *
 * Безопасно запускать повторно: upsert не создаёт дублей, уже грандфайернутые
 * (source=GRANDFATHERED, isLifetime=true) — не трогаются.
 *
 * Запуск:
 *   npx tsx scripts/grandfather-premium.ts
 *   CUTOFF_DATE=2026-06-01 npx tsx scripts/grandfather-premium.ts
 *   DRY_RUN=1 npx tsx scripts/grandfather-premium.ts
 */

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// Дата отсечения — пользователи, созданные ДО этой даты, получают грандфайеринг.
// По умолчанию: дата первого коммерческого деплоя.
const CUTOFF_DATE = process.env.CUTOFF_DATE
  ? new Date(process.env.CUTOFF_DATE)
  : new Date("2026-06-01T00:00:00Z");

const DRY_RUN = process.env.DRY_RUN === "1";

async function main() {
  console.log(`Cutoff date: ${CUTOFF_DATE.toISOString()}`);
  console.log(`Dry run: ${DRY_RUN}`);

  const users = await prisma.user.findMany({
    where: { createdAt: { lt: CUTOFF_DATE } },
    select: {
      id: true,
      email: true,
      createdAt: true,
      subscription: { select: { source: true, isLifetime: true } },
    },
    orderBy: { createdAt: "asc" },
  });

  console.log(`\nFound ${users.length} users before cutoff.`);

  let skipped = 0;
  let upserted = 0;

  for (const user of users) {
    const sub = user.subscription;
    // Пропускаем уже пожизненных (GRANDFATHERED или WHITELIST)
    if (sub?.isLifetime) {
      console.log(`  SKIP  ${user.email}  (already lifetime, source=${sub.source})`);
      skipped++;
      continue;
    }

    console.log(`  ${DRY_RUN ? "DRY" : "UPSERT"}  ${user.email}  (registered ${user.createdAt.toISOString().slice(0, 10)})`);

    if (!DRY_RUN) {
      await prisma.userSubscription.upsert({
        where: { userId: user.id },
        create: {
          userId: user.id,
          plan: "PREMIUM",
          source: "GRANDFATHERED",
          isLifetime: true,
          status: "ACTIVE",
        },
        update: {
          plan: "PREMIUM",
          source: "GRANDFATHERED",
          isLifetime: true,
          status: "ACTIVE",
          expiresAt: null,
          cancelAtPeriodEnd: false,
        },
      });
    }

    upserted++;
  }

  console.log(`\nDone. Upserted: ${upserted}, Skipped (already lifetime): ${skipped}`);
  if (DRY_RUN) console.log("DRY_RUN=1 — no DB changes made.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
