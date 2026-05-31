import Link from "next/link";
import { ArrowLeft, Construction } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Оплата — Pinna",
};

export default function CheckoutPage() {
  return (
    <div className="min-h-dvh flex flex-col items-center justify-center gap-6 px-4 text-center">
      <Construction className="size-12 text-brand opacity-60" />
      <h1 className="font-display text-3xl">Оплата в разработке</h1>
      <p className="text-muted-foreground max-w-sm">
        Интеграция с платёжной системой появится в ближайшем релизе.
        Следите за обновлениями.
      </p>
      <Button asChild variant="outline">
        <Link href="/pricing">
          <ArrowLeft className="size-4" />
          Назад к тарифам
        </Link>
      </Button>
    </div>
  );
}
