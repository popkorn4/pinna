import Link from "next/link";
import { XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandMark } from "@/components/brand-mark";
import { ThemeToggle } from "@/components/theme-toggle";
import { UserMenu } from "@/components/user-menu";
import { SiteFooter } from "@/components/site-footer";
import { getCurrentUser } from "@/lib/auth";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Оплата отменена — Pinna" };

export default async function CancelPage() {
  const user = await getCurrentUser();

  return (
    <div className="min-h-dvh flex flex-col">
      <header className="flex items-center justify-between gap-3 px-4 md:px-12 py-4 md:py-6 border-b border-border/60">
        <BrandMark />
        <div className="flex items-center gap-2">
          <ThemeToggle />
          {user && <UserMenu user={user} />}
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md text-center space-y-6">
          <XCircle className="size-16 text-muted-foreground mx-auto" />

          <div>
            <h1 className="font-display text-3xl md:text-4xl mb-2">
              Оплата не прошла
            </h1>
            <p className="text-muted-foreground">
              Платёж был отменён или прерван. Подписка не изменена.
            </p>
          </div>

          <div className="flex flex-col gap-3">
            <Button asChild size="lg">
              <Link href="/pricing">Вернуться к тарифам</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/boards">На доски</Link>
            </Button>
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
