import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PricingCard } from "@/components/pricing/PricingCard";
import { FeedbackForm } from "@/components/pricing/FeedbackForm";
import { BrandMark } from "@/components/brand-mark";
import { ThemeToggle } from "@/components/theme-toggle";
import { UserMenu } from "@/components/user-menu";
import { SiteFooter } from "@/components/site-footer";
import { getCurrentUser } from "@/lib/auth";
import { getUserPlan } from "@/lib/subscription";
import { PLAN_NAMES, PLAN_PRICES } from "@/lib/plans";
import type { PlanTier } from "@prisma/client";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Тарифы — Pinna",
  description: "Выберите план, который подходит вашей команде.",
};

const PLAN_FEATURES: Record<PlanTier, string[]> = {
  FREE: [
    "До 3 досок",
    "Поделиться до 2 досками",
    "До 3 участников в доске",
    "Drag & drop, метки, чек-листы",
    "AI-агент (базовый лимит)",
  ],
  STANDARD: [
    "До 10 досок",
    "Поделиться любой из 10 досок",
    "До 8 участников в доске",
    "Drag & drop, метки, чек-листы",
    "AI-агент без ограничений",
    "Приоритетная поддержка",
  ],
  PREMIUM: [
    "Безлимит досок",
    "Совместная работа на всех досках",
    "До 30 участников в доске",
    "Расширенные роли: сотрудник, наблюдатель",
    "AI-агент без ограничений",
    "Приоритетная поддержка",
  ],
};

export default async function PricingPage() {
  const user = await getCurrentUser();
  const currentPlan = user ? await getUserPlan(user.id) : null;

  const tiers: PlanTier[] = ["FREE", "STANDARD", "PREMIUM"];

  return (
    <div className="min-h-dvh flex flex-col">
      <header className="flex items-center justify-between gap-3 px-4 md:px-12 py-4 md:py-6 border-b border-border/60">
        <BrandMark />
        <div className="flex items-center gap-2">
          <ThemeToggle />
          {user ? (
            <UserMenu user={user} />
          ) : (
            <Link
              href="/login"
              className="text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              Войти
            </Link>
          )}
        </div>
      </header>

      <main className="flex-1 px-4 md:px-12 py-16">
        <div className="max-w-5xl mx-auto">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-10 transition-colors"
          >
            <ArrowLeft className="size-3.5" />
            На главную
          </Link>

          <div className="text-center mb-14">
            <p className="text-xs uppercase tracking-[0.2em] text-brand mb-4 flex items-center justify-center gap-2">
              <span className="inline-block h-px w-8 bg-brand" /> тарифы
            </p>
            <h1 className="font-display text-4xl md:text-6xl leading-tight mb-4">
              Выберите план
            </h1>
            <p className="text-muted-foreground text-lg max-w-md mx-auto">
              Начните бесплатно. Переходите на платный, когда команда вырастет.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-24">
            {tiers.map((tier) => (
              <PricingCard
                key={tier}
                tier={tier}
                name={PLAN_NAMES[tier]}
                price={PLAN_PRICES[tier]}
                features={PLAN_FEATURES[tier]}
                highlight={tier === "STANDARD"}
                current={currentPlan === tier}
              />
            ))}
          </div>

          <section className="border-t border-border pt-16">
            <div className="text-center mb-8">
              <h2 className="font-display text-2xl md:text-3xl mb-2">
                Чего вам не хватает?
              </h2>
              <p className="text-muted-foreground text-sm">
                Ваш фидбек формирует следующие релизы.
              </p>
            </div>
            <FeedbackForm />
          </section>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
