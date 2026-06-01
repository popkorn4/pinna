import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import {
  verifyWebhookRequest,
  verifyPaymentWithApi,
} from "@/lib/payments/yookassa";
import type { PlanTier } from "@prisma/client";

interface YookassaEvent {
  type: string;   // всегда "notification"
  event: string;  // "payment.succeeded" | "payment.canceled" | "refund.succeeded"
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
  const xff = req.headers.get("x-forwarded-for") ?? "unknown";
  const clientIp = xff.split(",")[0].trim();

  // IP-проверка мягкая: логируем предупреждение, не блокируем.
  // Подлинность уведомления гарантирует verifyPaymentWithApi (GET к API ЮKassa).
  const ipWarning = verifyWebhookRequest(req);
  if (ipWarning) {
    console.warn(`[webhook] ip_warn   ip=${clientIp}  reason=${ipWarning}`);
  }

  let event: YookassaEvent;
  try {
    event = (await req.json()) as YookassaEvent;
  } catch {
    console.error(`[webhook] bad_json  ip=${clientIp}`);
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }

  const obj = event.object;
  const paymentId = obj.id;

  console.log(
    `[webhook] incoming  ip=${clientIp}  event=${event.event}  paymentId=${paymentId}`,
  );

  const userId = obj.metadata?.userId;
  const plan = obj.metadata?.plan as PlanTier | undefined;

  if (event.event === "payment.succeeded" && userId && plan) {
    // Подтверждаем платёж через API ЮKassa перед выдачей тарифа
    const verified = await verifyPaymentWithApi(paymentId);
    if (!verified) {
      console.warn(
        `[webhook] rejected  reason=payment_not_confirmed  paymentId=${paymentId}  userId=${userId}`,
      );
      return NextResponse.json({ error: "payment not confirmed by api" }, { status: 400 });
    }

    // Не перезаписывать пожизненные подписки (GRANDFATHERED, WHITELIST)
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
          where: { yookassaPaymentId: paymentId },
          create: {
            userId,
            plan,
            amount: amountKopecks,
            status: "SUCCEEDED",
            yookassaPaymentId: paymentId,
          },
          update: { status: "SUCCEEDED" },
        }),
      ]);

      console.log(
        `[webhook] granted   userId=${userId}  plan=${plan}  apiPlan=${verified.plan ?? "—"}  amount=${verified.amount} ${verified.currency}  expiresAt=${periodEnd.toISOString()}`,
      );
    } else {
      // Пожизненная подписка — только пишем PaymentRecord, тариф не трогаем
      const amountKopecks = Math.round(parseFloat(obj.amount.value) * 100);
      await prisma.paymentRecord.upsert({
        where: { yookassaPaymentId: paymentId },
        create: {
          userId,
          plan,
          amount: amountKopecks,
          status: "SUCCEEDED",
          yookassaPaymentId: paymentId,
        },
        update: { status: "SUCCEEDED" },
      });
      console.log(
        `[webhook] lifetime_skip  userId=${userId}  paymentId=${paymentId}  plan kept as-is`,
      );
    }
  }

  if (event.event === "payment.canceled" && userId) {
    await prisma.paymentRecord.updateMany({
      where: { yookassaPaymentId: paymentId, userId },
      data: { status: "CANCELED" },
    });
    console.log(`[webhook] canceled  userId=${userId}  paymentId=${paymentId}`);
  }

  if (event.event === "refund.succeeded" && userId) {
    await prisma.paymentRecord.updateMany({
      where: { yookassaPaymentId: paymentId, userId },
      data: { status: "REFUNDED" },
    });
    // Откатываем на FREE только для НЕ-пожизненных подписок
    await prisma.userSubscription.updateMany({
      where: { userId, isLifetime: false },
      data: { plan: "FREE", status: "CANCELED" },
    });
    console.log(`[webhook] refunded   userId=${userId}  paymentId=${paymentId}`);
  }

  return NextResponse.json({ ok: true });
}
