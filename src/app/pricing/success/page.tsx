import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandMark } from "@/components/brand-mark";
import { ThemeToggle } from "@/components/theme-toggle";
import { UserMenu } from "@/components/user-menu";
import { SiteFooter } from "@/components/site-footer";
import { requireUser } from "@/lib/auth";
import { getUserPlan } from "@/lib/subscription";
import { PLAN_NAMES } from "@/lib/plans";
import { activateMockSubscription } from "@/server/payment-actions";
import { isMockMode } from "@/lib/payments/yookassa";
import type { PlanTier } from "@prisma/client";
import type { Metadata } from "next";
import { format } from "date-fns";
import { ru } from "date-fns/locale";

export const metadata: Metadata = { title: "Оплата прошла — Pinna" };

interface Props {
  searchParams: Promise<{ mock?: string; plan?: string; paymentId?: string }>;
}

export default async function SuccessPage({ searchParams }: Props) {
  const user = await requireUser();
  const { mock, plan: planParam, paymentId } = await searchParams;

  // В mock-режиме активируем подписку прямо здесь (без webhook)
  if (mock === "1" && planParam && paymentId && isMockMode()) {
    const plan = planParam as PlanTier;
    if (plan === "STANDARD" || plan === "PREMIUM") {
      await activateMockSubscription(plan, paymentId);
    }
  }

  const currentPlan = await getUserPlan(user.id);
  const periodEnd = new Date();
  periodEnd.setMonth(periodEnd.getMonth() + 1);

  return (
    <div className="min-h-dvh flex flex-col">
      <header className="flex items-center justify-between gap-3 px-4 md:px-12 py-4 md:py-6 border-b border-border/60">
        <BrandMark />
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <UserMenu user={user} />
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md text-center space-y-6">
          <CheckCircle2 className="size-16 text-brand mx-auto" />

          <div>
            <h1 className="font-display text-3xl md:text-4xl mb-2">
              Оплата прошла!
            </h1>
            <p className="text-muted-foreground">
              Тариф <span className="font-medium text-foreground">{PLAN_NAMES[currentPlan]}</span> активирован.
            </p>
            <p className="text-sm text-muted-foreground mt-1">
              Активен до {format(periodEnd, "d MMMM yyyy", { locale: ru })}
            </p>
          </div>

          {mock === "1" && (
            <p className="text-xs text-muted-foreground bg-muted/50 rounded-lg px-4 py-2">
              Демо-режим — реальных списаний не было
            </p>
          )}

          <div className="flex flex-col gap-3">
            <Button asChild size="lg">
              <Link href="/boards">Перейти к доскам</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/account/subscription">Управление подпиской</Link>
            </Button>
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
