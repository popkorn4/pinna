/**
 * Dev-эндпоинт: симулировать успешный webhook от ЮKassa.
 * Только в mock-режиме. В production возвращает 403.
 */
import { NextRequest, NextResponse } from "next/server";
import { isMockMode } from "@/lib/payments/yookassa";
import { prisma } from "@/lib/db/prisma";
import { PLAN_PRICES } from "@/lib/plans";
import type { PlanTier } from "@prisma/client";

export async function POST(req: NextRequest) {
  if (!isMockMode()) {
    return NextResponse.json({ error: "not in mock mode" }, { status: 403 });
  }

  const { userId, plan, paymentId } = (await req.json()) as {
    userId: string;
    plan: PlanTier;
    paymentId: string;
  };

  const price = PLAN_PRICES[plan];
  if (!price) return NextResponse.json({ error: "invalid plan" }, { status: 400 });

  const periodEnd = new Date();
  periodEnd.setMonth(periodEnd.getMonth() + 1);

  await prisma.$transaction([
    prisma.userSubscription.upsert({
      where: { userId },
      create: {
        userId,
        plan,
        status: "ACTIVE",
        expiresAt: periodEnd,
        currentPeriodEnd: periodEnd,
        cancelAtPeriodEnd: false,
      },
      update: {
        plan,
        status: "ACTIVE",
        expiresAt: periodEnd,
        currentPeriodEnd: periodEnd,
        cancelAtPeriodEnd: false,
      },
    }),
    prisma.paymentRecord.upsert({
      where: { yookassaPaymentId: paymentId },
      create: {
        userId,
        plan,
        amount: price * 100,
        status: "SUCCEEDED",
        yookassaPaymentId: paymentId,
      },
      update: { status: "SUCCEEDED" },
    }),
  ]);

  return NextResponse.json({ ok: true });
}
