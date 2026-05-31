import "server-only";

import { prisma } from "@/lib/db/prisma";
import { getPlanLimits } from "@/lib/plans";
import { getUserPlan } from "@/lib/subscription";

// Возвращает начало текущих суток по московскому времени (UTC+3) как Date в UTC.
// Пример: 14:00 MSK 2026-06-01 → 2026-05-31T21:00:00.000Z
function getMskDayStart(): Date {
  const now = new Date();
  const mskOffset = 3 * 60 * 60 * 1000;
  const mskNow = new Date(now.getTime() + mskOffset);
  const [year, month, day] = mskNow.toISOString().slice(0, 10).split("-").map(Number);
  // Полночь MSK = midnight UTC минус 3 часа = предыдущий день 21:00 UTC
  return new Date(Date.UTC(year, month - 1, day, -3, 0, 0, 0));
}

export type DailyLimitResult =
  | { ok: true; used: number; limit: number; remaining: number }
  | { ok: false; used: number; limit: number; remaining: 0; retryAfterSec: number };

export async function checkDailyAiLimit(userId: string): Promise<DailyLimitResult> {
  const [plan, used] = await Promise.all([
    getUserPlan(userId),
    prisma.aiUsageLog.count({
      where: { userId, createdAt: { gte: getMskDayStart() } },
    }),
  ]);

  const limit = getPlanLimits(plan).maxAiRequestsPerDay;

  if (used >= limit) {
    // Секунды до следующей полночи МСК
    const now = new Date();
    const mskOffset = 3 * 60 * 60 * 1000;
    const mskNow = new Date(now.getTime() + mskOffset);
    const [year, month, day] = mskNow.toISOString().slice(0, 10).split("-").map(Number);
    const nextMidnightMsk = new Date(Date.UTC(year, month - 1, day + 1, -3, 0, 0, 0));
    const retryAfterSec = Math.ceil((nextMidnightMsk.getTime() - now.getTime()) / 1000);
    return { ok: false, used, limit, remaining: 0, retryAfterSec };
  }

  return { ok: true, used, limit, remaining: limit - used };
}

export async function getDailyUsage(userId: string): Promise<{ used: number; limit: number; remaining: number }> {
  const result = await checkDailyAiLimit(userId);
  return { used: result.used, limit: result.limit, remaining: result.remaining };
}
