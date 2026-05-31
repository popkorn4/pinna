"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db/prisma";
import { createPayment, isMockMode } from "@/lib/payments/yookassa";
import { PLAN_PRICES } from "@/lib/plans";
import type { PlanTier } from "@prisma/client";
import { actionError, actionOk, type ActionResult } from "@/types/action-result";

const planSchema = z.enum(["STANDARD", "PREMIUM"]);

export async function startCheckout(plan: PlanTier): Promise<never> {
  const user = await requireUser();
  planSchema.parse(plan);

  const price = PLAN_PRICES[plan];
  if (!price) throw new Error("invalid plan");
  if (!user.email) throw new Error("user has no email");

  const { paymentId, confirmationUrl, amountKopecks } = await createPayment(
    user.id,
    plan,
    user.email
  );

  // Сохраняем запись о платеже со статусом PENDING
  await prisma.paymentRecord.create({
    data: {
      userId: user.id,
      plan,
      amount: amountKopecks,
      status: "PENDING",
      yookassaPaymentId: paymentId,
    },
  });

  redirect(confirmationUrl);
}

/**
 * Активирует подписку после успешной mock-оплаты.
 * В production этот путь идёт через webhook.
 */
export async function activateMockSubscription(
  plan: PlanTier,
  paymentId: string
): Promise<ActionResult<{ plan: PlanTier }>> {
  if (!isMockMode()) return actionError("Только в mock-режиме");

  const user = await requireUser();
  planSchema.parse(plan);

  const periodEnd = new Date();
  periodEnd.setMonth(periodEnd.getMonth() + 1);

  await prisma.$transaction([
    prisma.userSubscription.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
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
    prisma.paymentRecord.updateMany({
      where: { yookassaPaymentId: paymentId, userId: user.id },
      data: { status: "SUCCEEDED" },
    }),
  ]);

  revalidatePath("/pricing");
  revalidatePath("/account/subscription");
  return actionOk({ plan });
}

export async function cancelSubscription(): Promise<ActionResult<void>> {
  const user = await requireUser();

  const sub = await prisma.userSubscription.findUnique({
    where: { userId: user.id },
  });

  if (!sub || sub.plan === "FREE") {
    return actionError("Нет активной платной подписки");
  }

  if (isMockMode()) {
    // В mock — немедленная отмена
    await prisma.userSubscription.update({
      where: { userId: user.id },
      data: {
        plan: "FREE",
        status: "CANCELED",
        cancelAtPeriodEnd: false,
        currentPeriodEnd: null,
        expiresAt: null,
      },
    });
    revalidatePath("/account/subscription");
    revalidatePath("/pricing");
    return actionOk(undefined);
  }

  // В real — отмена в конце периода
  await prisma.userSubscription.update({
    where: { userId: user.id },
    data: { cancelAtPeriodEnd: true },
  });

  revalidatePath("/account/subscription");
  return actionOk(undefined);
}
