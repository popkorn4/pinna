import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Check, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandMark } from "@/components/brand-mark";
import { ThemeToggle } from "@/components/theme-toggle";
import { UserMenu } from "@/components/user-menu";
import { SiteFooter } from "@/components/site-footer";
import { requireUser } from "@/lib/auth";
import { getUserPlan } from "@/lib/subscription";
import { PLAN_NAMES, PLAN_PRICES } from "@/lib/plans";
import { startCheckout } from "@/server/payment-actions";
import { getPaymentMode } from "@/lib/payments/yookassa";
import type { PlanTier } from "@prisma/client";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Оплата — Pinna" };

const PLAN_FEATURES: Record<"STANDARD" | "PREMIUM", string[]> = {
  STANDARD: [
    "До 10 досок",
    "До 8 участников в доске",
    "AI-агент без ограничений",
    "Приоритетная поддержка",
  ],
  PREMIUM: [
    "Безлимит досок",
    "До 30 участников в доске",
    "Расширенные роли участников",
    "AI-агент без ограничений",
    "Приоритетная поддержка",
  ],
};

interface Props {
  searchParams: Promise<{ plan?: string }>;
}

export default async function CheckoutPage({ searchParams }: Props) {
  const user = await requireUser();
  const { plan: planParam } = await searchParams;

  const plan = (planParam?.toUpperCase() ?? "") as PlanTier;
  if (plan !== "STANDARD" && plan !== "PREMIUM") {
    redirect("/pricing");
  }

  const currentPlan = await getUserPlan(user.id);
  if (currentPlan === plan) redirect("/account/subscription");

  const price = PLAN_PRICES[plan]!;
  const paymentMode = getPaymentMode();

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
        <div className="w-full max-w-md">
          <Link
            href="/pricing"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-8 transition-colors"
          >
            <ArrowLeft className="size-3.5" />
            К тарифам
          </Link>

          <div className="rounded-2xl border border-border bg-card p-8 space-y-6">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-brand mb-1">оформление</p>
              <h1 className="font-display text-3xl">{PLAN_NAMES[plan]}</h1>
              <p className="text-4xl font-bold mt-2">
                {price.toLocaleString("ru-RU")} ₽
                <span className="text-base font-normal text-muted-foreground">/мес</span>
              </p>
            </div>

            <ul className="space-y-2">
              {PLAN_FEATURES[plan].map((f) => (
                <li key={f} className="flex items-start gap-2 text-sm">
                  <Check className="size-4 mt-0.5 shrink-0 text-brand" />
                  <span>{f}</span>
                </li>
              ))}
            </ul>

            <div className="border-t border-border/60 pt-4">
              <div className="flex justify-between text-sm text-muted-foreground mb-1">
                <span>Итого сегодня</span>
                <span className="font-medium text-foreground">
                  {price.toLocaleString("ru-RU")} ₽
                </span>
              </div>
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Оплата за 1 месяц</span>
                <span>действует 30 дней</span>
              </div>
            </div>

            {paymentMode === "disabled" ? (
              <div className="rounded-xl bg-muted/50 px-4 py-5 text-center space-y-1">
                <p className="text-sm font-medium">Оплата скоро будет доступна</p>
                <p className="text-xs text-muted-foreground">
                  Подключение платёжной системы в процессе.
                  Напишите нам — оформим доступ вручную.
                </p>
              </div>
            ) : (
              <>
                <form
                  action={async () => {
                    "use server";
                    await startCheckout(plan);
                  }}
                >
                  <Button type="submit" className="w-full" size="lg">
                    Перейти к оплате
                  </Button>
                </form>

                <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                  <ShieldCheck className="size-3.5" />
                  <span>Безопасная оплата через ЮKassa</span>
                </div>
              </>
            )}
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
