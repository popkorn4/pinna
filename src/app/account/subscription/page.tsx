import Link from "next/link";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import { ArrowLeft, CreditCard, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandMark } from "@/components/brand-mark";
import { ThemeToggle } from "@/components/theme-toggle";
import { UserMenu } from "@/components/user-menu";
import { SiteFooter } from "@/components/site-footer";
import { CancelSubscriptionButton } from "@/components/account/cancel-subscription-button";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db/prisma";
import { getUserPlan } from "@/lib/subscription";
import { PLAN_NAMES, PLAN_PRICES } from "@/lib/plans";
import { isMockMode } from "@/lib/payments/yookassa";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Подписка — Pinna" };
export const dynamic = "force-dynamic";

const STATUS_LABELS: Record<string, string> = {
  ACTIVE: "Активна",
  PAST_DUE: "Просрочена",
  CANCELED: "Отменена",
  TRIALING: "Пробный период",
};

const PAYMENT_STATUS_LABELS: Record<string, string> = {
  PENDING: "Ожидает",
  SUCCEEDED: "Оплачен",
  CANCELED: "Отменён",
  REFUNDED: "Возврат",
};

export default async function SubscriptionPage() {
  const user = await requireUser();

  const [sub, payments] = await Promise.all([
    prisma.userSubscription.findUnique({ where: { userId: user.id } }),
    prisma.paymentRecord.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
  ]);

  const currentPlan = await getUserPlan(user.id);
  const mock = isMockMode();

  const isPaid = currentPlan !== "FREE";
  const cancelPending = sub?.cancelAtPeriodEnd ?? false;

  return (
    <div className="min-h-dvh flex flex-col">
      <header className="flex items-center justify-between gap-3 px-4 md:px-12 py-4 md:py-6 border-b border-border/60">
        <BrandMark />
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <UserMenu user={user} />
        </div>
      </header>

      <main className="flex-1 px-4 md:px-12 py-8 md:py-16 max-w-3xl mx-auto w-full space-y-10">
        <div>
          <Link
            href="/account"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-6 transition-colors"
          >
            <ArrowLeft className="size-3.5" />
            Аккаунт
          </Link>
          <p className="text-xs uppercase tracking-[0.2em] text-brand mb-2 flex items-center gap-2">
            <span className="inline-block h-px w-6 bg-brand" /> Подписка
          </p>
          <h1 className="font-display text-3xl sm:text-4xl">Управление подпиской</h1>
        </div>

        {/* Текущий план */}
        <section className="rounded-2xl border border-border bg-card p-6 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Текущий план</p>
              <h2 className="font-display text-2xl">{PLAN_NAMES[currentPlan]}</h2>
              {PLAN_PRICES[currentPlan] !== null && (
                <p className="text-muted-foreground text-sm mt-0.5">
                  {PLAN_PRICES[currentPlan]!.toLocaleString("ru-RU")} ₽/мес
                </p>
              )}
            </div>
            <div className="text-right">
              {sub && sub.plan !== "FREE" && (
                <p className="text-xs font-medium rounded-full px-2.5 py-0.5 bg-brand/10 text-brand inline-block">
                  {STATUS_LABELS[sub.status] ?? sub.status}
                </p>
              )}
            </div>
          </div>

          {sub?.currentPeriodEnd && (
            <p className="text-sm text-muted-foreground">
              {cancelPending ? "Подписка истекает" : "Подписка действует до"}:{" "}
              <span className="text-foreground font-medium">
                {format(sub.currentPeriodEnd, "d MMMM yyyy", { locale: ru })}
              </span>
            </p>
          )}

          {cancelPending && (
            <div className="flex items-start gap-2 text-sm text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 rounded-lg px-4 py-3">
              <AlertCircle className="size-4 mt-0.5 shrink-0" />
              <span>Отмена запланирована — доступ сохранится до конца оплаченного периода.</span>
            </div>
          )}

          {mock && (
            <p className="text-xs text-muted-foreground">
              Работает в демо-режиме
            </p>
          )}

          <div className="flex flex-wrap gap-3 pt-2">
            {!isPaid && (
              <Button asChild>
                <Link href="/pricing">Улучшить план</Link>
              </Button>
            )}
            {isPaid && !cancelPending && (
              <CancelSubscriptionButton />
            )}
          </div>
        </section>

        {/* История платежей */}
        <section>
          <h2 className="text-xs uppercase tracking-[0.2em] text-muted-foreground mb-4 flex items-center gap-2">
            <CreditCard className="size-3.5" />
            История платежей
          </h2>

          {payments.length === 0 ? (
            <p className="text-sm text-muted-foreground italic">Платежей пока нет.</p>
          ) : (
            <div className="rounded-xl border border-border overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/30">
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Дата</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Тариф</th>
                    <th className="text-right px-4 py-3 font-medium text-muted-foreground">Сумма</th>
                    <th className="text-right px-4 py-3 font-medium text-muted-foreground">Статус</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {payments.map((p) => (
                    <tr key={p.id} className="hover:bg-muted/20 transition-colors">
                      <td className="px-4 py-3 text-muted-foreground">
                        {format(p.createdAt, "d MMM yyyy", { locale: ru })}
                      </td>
                      <td className="px-4 py-3">{PLAN_NAMES[p.plan]}</td>
                      <td className="px-4 py-3 text-right font-medium">
                        {(p.amount / 100).toLocaleString("ru-RU")} ₽
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span
                          className={`text-xs font-medium rounded-full px-2 py-0.5 ${
                            p.status === "SUCCEEDED"
                              ? "bg-green-100 text-green-700 dark:bg-green-950/40 dark:text-green-400"
                              : p.status === "PENDING"
                              ? "bg-yellow-100 text-yellow-700 dark:bg-yellow-950/40 dark:text-yellow-400"
                              : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {PAYMENT_STATUS_LABELS[p.status] ?? p.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
