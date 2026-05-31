/**
 * Провайдер оплаты ЮKassa с mock-режимом.
 *
 * Как включить реальную оплату:
 *  1. Заполнить YOOKASSA_SHOP_ID и YOOKASSA_SECRET_KEY в .env.local
 *  2. Установить PAYMENTS_MOCK=false
 *  3. Прописать webhook URL в кабинете ЮKassa:
 *     https://yookassa.ru/my/merchant → Интеграция → HTTP-уведомления
 *     URL: https://your-domain.com/api/webhooks/yookassa
 *  4. Запросить у менеджера ЮKassa активацию рекуррентных платежей и фискализации (54-ФЗ)
 *
 * Mock-режим активен когда:
 *  - PAYMENTS_MOCK=true, ИЛИ
 *  - YOOKASSA_SHOP_ID или YOOKASSA_SECRET_KEY не заданы
 */

import "server-only";
import { PLAN_PRICES } from "@/lib/plans";
import type { PlanTier } from "@prisma/client";

const SHOP_ID = process.env.YOOKASSA_SHOP_ID ?? "";
const SECRET_KEY = process.env.YOOKASSA_SECRET_KEY ?? "";
const RETURN_URL =
  process.env.YOOKASSA_RETURN_URL ?? "http://localhost:3001/pricing/success";

export function isMockMode(): boolean {
  return (
    process.env.PAYMENTS_MOCK === "true" || !SHOP_ID || !SECRET_KEY
  );
}

export interface CreatePaymentResult {
  paymentId: string;
  confirmationUrl: string;
  amountKopecks: number;
}

export interface PaymentStatusResult {
  id: string;
  status: "pending" | "waiting_for_capture" | "succeeded" | "canceled";
  paid: boolean;
  paymentMethodId?: string;
}

// ---------- mock провайдер ----------

function mockCreatePayment(
  userId: string,
  plan: PlanTier
): CreatePaymentResult {
  const price = PLAN_PRICES[plan];
  if (!price) throw new Error("FREE plan has no price");
  const fakeId = `mock_${userId}_${plan}_${Date.now()}`;
  return {
    paymentId: fakeId,
    confirmationUrl: `/pricing/success?mock=1&plan=${plan}&paymentId=${fakeId}`,
    amountKopecks: price * 100,
  };
}

function mockGetPaymentStatus(paymentId: string): PaymentStatusResult {
  return {
    id: paymentId,
    status: "succeeded",
    paid: true,
    paymentMethodId: `mock_method_${paymentId}`,
  };
}

// ---------- реальный провайдер ЮKassa ----------

const YOOKASSA_BASE = "https://api.yookassa.ru/v3";

function yookassaHeaders() {
  const creds = Buffer.from(`${SHOP_ID}:${SECRET_KEY}`).toString("base64");
  return {
    Authorization: `Basic ${creds}`,
    "Content-Type": "application/json",
    "Idempotence-Key": `${Date.now()}-${Math.random()}`,
  };
}

async function realCreatePayment(
  userId: string,
  plan: PlanTier,
  userEmail: string
): Promise<CreatePaymentResult> {
  const price = PLAN_PRICES[plan];
  if (!price) throw new Error("FREE plan has no price");
  const amountKopecks = price * 100;

  const body = {
    amount: { value: (amountKopecks / 100).toFixed(2), currency: "RUB" },
    confirmation: { type: "redirect", return_url: RETURN_URL },
    capture: true,
    save_payment_method: true,
    description: `Подписка Pinna — ${plan}`,
    receipt: buildReceipt(plan, userEmail),
    metadata: { userId, plan },
  };

  const res = await fetch(`${YOOKASSA_BASE}/payments`, {
    method: "POST",
    headers: yookassaHeaders(),
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`ЮKassa createPayment error: ${err}`);
  }

  const data = (await res.json()) as {
    id: string;
    confirmation: { confirmation_url: string };
    amount: { value: string };
  };

  return {
    paymentId: data.id,
    confirmationUrl: data.confirmation.confirmation_url,
    amountKopecks,
  };
}

async function realGetPaymentStatus(
  paymentId: string
): Promise<PaymentStatusResult> {
  const res = await fetch(`${YOOKASSA_BASE}/payments/${paymentId}`, {
    headers: yookassaHeaders(),
  });
  if (!res.ok) throw new Error(`ЮKassa getPayment error: ${res.status}`);
  const data = (await res.json()) as {
    id: string;
    status: PaymentStatusResult["status"];
    paid: boolean;
    payment_method?: { id: string };
  };
  return {
    id: data.id,
    status: data.status,
    paid: data.paid,
    paymentMethodId: data.payment_method?.id,
  };
}

// ---------- публичный API ----------

export async function createPayment(
  userId: string,
  plan: PlanTier,
  userEmail: string
): Promise<CreatePaymentResult> {
  if (isMockMode()) return mockCreatePayment(userId, plan);
  return realCreatePayment(userId, plan, userEmail);
}

export async function getPaymentStatus(
  paymentId: string
): Promise<PaymentStatusResult> {
  if (isMockMode()) return mockGetPaymentStatus(paymentId);
  return realGetPaymentStatus(paymentId);
}

// ---------- 54-ФЗ receipt ----------

export function buildReceipt(plan: PlanTier, email: string) {
  const price = PLAN_PRICES[plan];
  if (!price) return undefined;
  return {
    customer: { email },
    items: [
      {
        description: `Подписка Pinna ${plan} (1 месяц)`,
        quantity: "1.00",
        amount: { value: price.toFixed(2), currency: "RUB" },
        vat_code: 1,
        payment_mode: "full_prepayment",
        payment_subject: "service",
      },
    ],
  };
}
