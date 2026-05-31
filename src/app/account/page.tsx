import Link from "next/link";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import { Zap } from "lucide-react";

import { ThemeToggle } from "@/components/theme-toggle";
import { UserMenu } from "@/components/user-menu";
import { BrandMark } from "@/components/brand-mark";
import { SiteFooter } from "@/components/site-footer";
import { AvatarUploader } from "@/components/account/avatar-uploader";
import { InviteRow } from "@/components/account/invite-row";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db/prisma";
import { listMyPendingInvites } from "@/server/member-actions";
import { getUserPlan } from "@/lib/subscription";
import { PLAN_NAMES, PLAN_PRICES, getPlanLimits } from "@/lib/plans";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const sessionUser = await requireUser();
  // Загружаем актуального юзера из БД — у session-объекта `image` мог
  // отстать от свежего аватара (JWT кешируется до следующего входа).
  const user = await prisma.user.findUnique({
    where: { id: sessionUser.id },
    select: { id: true, name: true, email: true, image: true },
  });
  if (!user) throw new Error("user gone");
  const [invites, currentPlan] = await Promise.all([
    listMyPendingInvites(),
    getUserPlan(sessionUser.id),
  ]);
  const limits = getPlanLimits(currentPlan);
  const price = PLAN_PRICES[currentPlan];

  return (
    <div className="min-h-dvh flex flex-col">
      <header className="flex items-center justify-between gap-3 px-4 md:px-12 py-4 md:py-6 border-b border-border/60">
        <BrandMark />
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <UserMenu user={user} />
        </div>
      </header>

      <main className="flex-1 px-4 md:px-12 py-8 md:py-16 max-w-3xl mx-auto w-full space-y-10 md:space-y-12">
        <section className="text-center sm:text-left">
          <p className="text-xs uppercase tracking-[0.2em] text-brand mb-2 flex items-center justify-center sm:justify-start gap-2">
            <span className="inline-block h-px w-6 bg-brand" /> Аккаунт
          </p>
          <h1 className="font-display text-3xl sm:text-4xl md:text-5xl tracking-tight break-words">
            {user.name || "Без имени"}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground font-mono break-all">
            {user.email}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            <Link
              href="/boards"
              className="underline underline-offset-2 hover:text-foreground"
            >
              Мои доски
            </Link>
          </p>
          <div className="mt-8 flex justify-center sm:justify-start">
            <AvatarUploader user={user} />
          </div>
        </section>

        {/* ── Тариф ── */}
        <section className="text-center sm:text-left">
          <h2 className="text-xs uppercase tracking-[0.2em] text-muted-foreground mb-4 flex items-center justify-center sm:justify-start gap-2">
            <span className="inline-block h-px w-6 bg-muted-foreground" />
            Тариф
          </h2>

          <div className="rounded-2xl border border-border bg-card p-5 flex flex-col sm:flex-row sm:items-center gap-5">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-0.5">
                <span className="font-display text-xl">{PLAN_NAMES[currentPlan]}</span>
                {currentPlan !== "FREE" && (
                  <span className="text-xs font-medium rounded-full px-2 py-0.5 bg-brand/10 text-brand">
                    Активен
                  </span>
                )}
              </div>
              <p className="text-sm text-muted-foreground">
                {price !== null
                  ? `${price.toLocaleString("ru-RU")} ₽/мес`
                  : "Бесплатно"}
              </p>
              <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
                <li>
                  {limits.maxBoards === Infinity ? "∞" : `до ${limits.maxBoards}`} досок
                </li>
                <li>
                  {limits.maxMembersPerBoard === Infinity ? "∞" : `до ${limits.maxMembersPerBoard}`} участников/доска
                </li>
                <li className="flex items-center gap-1">
                  <Zap className="size-3.5 text-brand" />
                  {limits.maxAiRequestsPerDay} ИИ-запросов/день
                </li>
              </ul>
            </div>

            <div className="flex flex-wrap gap-2 shrink-0">
              {currentPlan === "FREE" ? (
                <Button asChild size="sm">
                  <Link href="/pricing">Улучшить план</Link>
                </Button>
              ) : (
                <>
                  <Button asChild variant="outline" size="sm">
                    <Link href="/pricing">Сменить план</Link>
                  </Button>
                  <Button asChild variant="ghost" size="sm">
                    <Link href="/account/subscription">Управление</Link>
                  </Button>
                </>
              )}
            </div>
          </div>
        </section>

        {/* ── Приглашения ── */}
        <section className="text-center sm:text-left">
          <h2 className="text-xs uppercase tracking-[0.2em] text-muted-foreground mb-4 flex items-center justify-center sm:justify-start gap-2">
            <span className="inline-block h-px w-6 bg-muted-foreground" />
            Приглашения
            <span className="font-mono text-foreground">{invites.length}</span>
          </h2>

          {invites.length === 0 ? (
            <p className="text-sm text-muted-foreground italic">
              Нет входящих приглашений.
            </p>
          ) : (
            <ul className="divide-y divide-border/60 border-y border-border/60">
              {invites.map((inv) => (
                <li key={inv.id}>
                  <InviteRow
                    invite={{
                      id: inv.id,
                      token: inv.token,
                      role: inv.role,
                      expiresLabel: format(inv.expiresAt, "d MMM yyyy", {
                        locale: ru,
                      }),
                      board: inv.board,
                      invitedBy: inv.invitedBy,
                    }}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
