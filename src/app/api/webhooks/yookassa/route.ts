import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { isMockMode } from "@/lib/payments/yookassa";
import type { PlanTier } from "@prisma/client";

interface YookassaEvent {
  type: string;
  object: {
    id: string;
    status: string;
    paid: boolean;
    amount: { value: string; currency: string };
    payment_method?: { id: string };
    metadata?: { userId?: string; plan?: string };
  };
}

export async function POST(req: NextRequest) {
  // В mock-режиме проверку подписи пропускаем
  if (!isMockMode()) {
    // TODO: verifyYookassaSignature(req) при подключении реального ключа
  }

  let event: YookassaEvent;
  try {
    event = (await req.json()) as YookassaEvent;
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }

  const obj = event.object;
  const userId = obj.metadata?.userId;
  const plan = obj.metadata?.plan as PlanTier | undefined;

  if (event.type === "payment.succeeded" && userId && plan) {
    const amountKopecks = Math.round(parseFloat(obj.amount.value) * 100);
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
          paymentMethodId: obj.payment_method?.id,
          cancelAtPeriodEnd: false,
        },
        update: {
          plan,
          status: "ACTIVE",
          expiresAt: periodEnd,
          currentPeriodEnd: periodEnd,
          paymentMethodId: obj.payment_method?.id,
          cancelAtPeriodEnd: false,
        },
      }),
      prisma.paymentRecord.upsert({
        where: { yookassaPaymentId: obj.id },
        create: {
          userId,
          plan,
          amount: amountKopecks,
          status: "SUCCEEDED",
          yookassaPaymentId: obj.id,
        },
        update: { status: "SUCCEEDED" },
      }),
    ]);
  }

  if (event.type === "payment.canceled" && userId) {
    await prisma.paymentRecord.updateMany({
      where: { yookassaPaymentId: obj.id, userId },
      data: { status: "CANCELED" },
    });
  }

  if (event.type === "refund.succeeded" && userId) {
    await prisma.paymentRecord.updateMany({
      where: { yookassaPaymentId: obj.id, userId },
      data: { status: "REFUNDED" },
    });
    // Откатываем на FREE при полном возврате
    await prisma.userSubscription.updateMany({
      where: { userId },
      data: { plan: "FREE", status: "CANCELED" },
    });
  }

  return NextResponse.json({ ok: true });
}
