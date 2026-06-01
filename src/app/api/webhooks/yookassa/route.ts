import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import {
  verifyWebhookRequest,
  verifyPaymentWithApi,
} from "@/lib/payments/yookassa";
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
  // Шаг 1: проверяем режим и IP (за Caddy: берём первый IP из X-Forwarded-For)
  const ipError = verifyWebhookRequest(req);
  if (ipError) {
    return NextResponse.json({ error: ipError }, { status: 401 });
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
    // Шаг 2: подтверждаем платёж через API ЮKassa (защита от подделки)
    const confirmed = await verifyPaymentWithApi(obj.id);
    if (!confirmed) {
      return NextResponse.json({ error: "payment not confirmed by api" }, { status: 400 });
    }

    // Шаг 3: не перезаписывать пожизненные подписки (GRANDFATHERED, WHITELIST)
    const existingSub = await prisma.userSubscription.findUnique({
      where: { userId },
      select: { isLifetime: true },
    });

    if (!existingSub?.isLifetime) {
      const amountKopecks = Math.round(parseFloat(obj.amount.value) * 100);
      const periodEnd = new Date();
      periodEnd.setMonth(periodEnd.getMonth() + 1);

      await prisma.$transaction([
        prisma.userSubscription.upsert({
          where: { userId },
          create: {
            userId,
            plan,
            source: "PAID",
            status: "ACTIVE",
            expiresAt: periodEnd,
            currentPeriodEnd: periodEnd,
            paymentMethodId: obj.payment_method?.id,
            cancelAtPeriodEnd: false,
          },
          update: {
            plan,
            source: "PAID",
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
    } else {
      // Пожизненная подписка — только пишем PaymentRecord, тариф не трогаем
      const amountKopecks = Math.round(parseFloat(obj.amount.value) * 100);
      await prisma.paymentRecord.upsert({
        where: { yookassaPaymentId: obj.id },
        create: {
          userId,
          plan,
          amount: amountKopecks,
          status: "SUCCEEDED",
          yookassaPaymentId: obj.id,
        },
        update: { status: "SUCCEEDED" },
      });
    }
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
    // Откатываем на FREE только для НЕ-пожизненных подписок
    await prisma.userSubscription.updateMany({
      where: { userId, isLifetime: false },
      data: { plan: "FREE", status: "CANCELED" },
    });
  }

  return NextResponse.json({ ok: true });
}
