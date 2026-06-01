/**
 * Провайдер оплаты ЮKassa.
 *
 * Три режима:
 *  - "mock"     — только при явном PAYMENTS_MOCK=true: симуляция, реальных списаний нет.
 *  - "live"     — YOOKASSA_SHOP_ID + YOOKASSA_SECRET_KEY заданы: реальная оплата.
 *  - "disabled" — ключей нет и PAYMENTS_MOCK не true: кнопка оплаты скрыта, тариф не присваивается.
 *
 * Как включить реальную оплату:
 *  1. Заполнить YOOKASSA_SHOP_ID и YOOKASSA_SECRET_KEY в .env.local.
 *  2. Прописать YOOKASSA_ALLOWED_IPS (список диапазонов через запятую).
 *     Актуальный список: https://yookassa.ru/developers/using-api/webhooks
 *  3. Прописать webhook URL в кабинете ЮKassa → Интеграция → HTTP-уведомления:
 *     https://pinna.pro/api/webhooks/yookassa
 *  4. Запросить у менеджера ЮKassa активацию рекуррентных платежей и фискализации (54-ФЗ).
 */

import "server-only";
import { PLAN_PRICES } from "@/lib/plans";
import type { PlanTier } from "@prisma/client";
import type { NextRequest } from "next/server";

const SHOP_ID = process.env.YOOKASSA_SHOP_ID ?? "";
const SECRET_KEY = process.env.YOOKASSA_SECRET_KEY ?? "";
const RETURN_URL =
  process.env.YOOKASSA_RETURN_URL ?? "https://pinna.pro/pricing/success";

// ── Режим оплаты ─────────────────────────────────────────────────────────────

export type PaymentMode = "mock" | "live" | "disabled";

export function getPaymentMode(): PaymentMode {
  if (process.env.PAYMENTS_MOCK === "true") return "mock";
  if (SHOP_ID && SECRET_KEY) return "live";
  return "disabled";
}

export function isMockMode(): boolean {
  return getPaymentMode() === "mock";
}

// ── IP-верификация webhook (прод за Caddy) ───────────────────────────────────

// Актуальный список на: https://yookassa.ru/developers/using-api/webhooks
// Переопределяется через YOOKASSA_ALLOWED_IPS (запятые, без пробелов).
// Пример: YOOKASSA_ALLOWED_IPS=185.71.76.0/27,185.71.77.0/27,...
const DEFAULT_YOOKASSA_IPS = [
  "185.71.76.0/27",
  "185.71.77.0/27",
  "77.75.153.0/25",
  "77.75.154.128/25",
  "77.75.156.11",
  "77.75.156.35",
  "2a02:5180::/32",
];

function getAllowedRanges(): string[] {
  const env = process.env.YOOKASSA_ALLOWED_IPS;
  return env ? env.split(",").map((s) => s.trim()).filter(Boolean) : DEFAULT_YOOKASSA_IPS;
}

function ipToInt(ip: string): number {
  return ip.split(".").reduce((acc, octet) => (acc << 8) | parseInt(octet, 10), 0) >>> 0;
}

function isIpInCidr(ip: string, cidr: string): boolean {
  if (!cidr.includes("/")) return ip === cidr;
  const [range, bits] = cidr.split("/");
  const mask = bits ? ~((1 << (32 - parseInt(bits, 10))) - 1) >>> 0 : 0xffffffff;
  try {
    return (ipToInt(ip) & mask) === (ipToInt(range) & mask);
  } catch {
    return false;
  }
}

function isYookassaIP(ip: string): boolean {
  // IPv6 — пропускаем CIDR-проверку, сверяем префиксом
  if (ip.includes(":")) {
    return getAllowedRanges()
      .filter((r) => r.includes(":"))
      .some((range) => ip.startsWith(range.split("/")[0].replace(/:$/, "")));
  }
  return getAllowedRanges()
    .filter((r) => !r.includes(":"))
    .some((range) => isIpInCidr(ip, range));
}

/**
 * Извлекает клиентский IP из запроса за Caddy (reverse proxy).
 * Caddy проставляет X-Forwarded-For: <client>, <proxy1>, ...
 * Берём первый элемент — реальный клиент.
 */
function getClientIp(req: NextRequest): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  return req.headers.get("x-real-ip") ?? "";
}

/**
 * Проверяет, что webhook пришёл с разрешённого IP ЮKassa.
 * В mock-режиме пропускает без проверки.
 * В disabled-режиме отклоняет всё.
 * Возвращает null если всё ок, иначе строку с причиной отказа.
 */
export function verifyWebhookRequest(req: NextRequest): string | null {
  const mode = getPaymentMode();
  if (mode === "disabled") return "payments disabled";
  if (mode === "mock") return null; // разрешено в тестовом окружении
  // live — проверяем IP
  const ip = getClientIp(req);
  if (!ip) return "missing client ip";
  if (!isYookassaIP(ip)) return `ip not allowed: ${ip}`;
  return null;
}

// ── Верификация платежа через API ЮKassa ─────────────────────────────────────

export interface VerifiedPayment {
  amount: string;    // "500.00"
  currency: string;  // "RUB"
  plan?: string;     // metadata.plan из ЮKassa (для сверки в логе)
}

/**
 * Подтверждает платёж повторным запросом к API ЮKassa.
 * Возвращает данные платежа при статусе succeeded, иначе null.
 * Единственный механизм подлинности — нельзя подделать со стороны.
 */
export async function verifyPaymentWithApi(
  paymentId: string,
): Promise<VerifiedPayment | null> {
  if (getPaymentMode() === "mock") {
    return { amount: "0.00", currency: "RUB" }; // mock: всегда успешно
  }
  try {
    const creds = Buffer.from(`${SHOP_ID}:${SECRET_KEY}`).toString("base64");
    const res = await fetch(`https://api.yookassa.ru/v3/payments/${paymentId}`, {
      headers: { Authorization: `Basic ${creds}` },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      status?: string;
      paid?: boolean;
      amount?: { value: string; currency: string };
      metadata?: { plan?: string };
    };
    if (data.status !== "succeeded" || !data.paid) return null;
    return {
      amount: data.amount?.value ?? "0.00",
      currency: data.amount?.currency ?? "RUB",
      plan: data.metadata?.plan,
    };
  } catch {
    return null;
  }
}

// ── Mock провайдер ───────────────────────────────────────────────────────────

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

function mockCreatePayment(userId: string, plan: PlanTier): CreatePaymentResult {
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

// ── Реальный провайдер ЮKassa ────────────────────────────────────────────────

// Флаг для быстрого включения рекуррента, когда ЮKassa активирует его для магазина
const RECURRING_ENABLED = false;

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
  userEmail: string,
): Promise<CreatePaymentResult> {
  const price = PLAN_PRICES[plan];
  if (!price) throw new Error("FREE plan has no price");
  const amountKopecks = price * 100;

  const body = {
    amount: { value: (amountKopecks / 100).toFixed(2), currency: "RUB" },
    confirmation: { type: "redirect", return_url: RETURN_URL },
    capture: true,
    save_payment_method: RECURRING_ENABLED,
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

async function realGetPaymentStatus(paymentId: string): Promise<PaymentStatusResult> {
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

// ── Публичный API ─────────────────────────────────────────────────────────────

export async function createPayment(
  userId: string,
  plan: PlanTier,
  userEmail: string,
): Promise<CreatePaymentResult> {
  const mode = getPaymentMode();
  if (mode === "disabled") throw new Error("PAYMENTS_DISABLED");
  if (mode === "mock") return mockCreatePayment(userId, plan);
  return realCreatePayment(userId, plan, userEmail);
}

export async function getPaymentStatus(paymentId: string): Promise<PaymentStatusResult> {
  if (isMockMode()) return mockGetPaymentStatus(paymentId);
  return realGetPaymentStatus(paymentId);
}

// ── 54-ФЗ receipt ─────────────────────────────────────────────────────────────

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
