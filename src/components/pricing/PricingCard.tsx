import Link from "next/link";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { PlanTier } from "@prisma/client";

interface PricingCardProps {
  tier: PlanTier;
  name: string;
  price: number | null;
  features: string[];
  highlight?: boolean;
  current?: boolean;
}

export function PricingCard({
  tier,
  name,
  price,
  features,
  highlight = false,
  current = false,
}: PricingCardProps) {
  const href = price === null ? "/boards" : `/pricing/checkout?plan=${tier}`;

  return (
    <div
      className={`relative flex flex-col rounded-2xl border p-8 transition-all duration-300 hover:-translate-y-1 ${
        !current ? "cursor-pointer" : ""
      } ${
        highlight
          ? "border-brand bg-white dark:bg-brand/5 shadow-md shadow-brand/10 hover:shadow-xl hover:shadow-brand/20"
          : "border-border bg-card hover:shadow-md hover:border-brand/40"
      }`}
    >
      {!current && (
        <Link
          href={href}
          className="absolute inset-0 rounded-2xl"
          aria-label={`Выбрать план ${name}`}
          tabIndex={-1}
        />
      )}

      {highlight && (
        <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-brand px-3 py-0.5 text-xs font-medium text-white">
          Популярный
        </span>
      )}

      <div className="mb-6">
        <h2 className="font-display text-2xl mb-1">{name}</h2>
        {price === null ? (
          <p className="text-3xl font-bold">Бесплатно</p>
        ) : (
          <p className="text-3xl font-bold">
            {price.toLocaleString("ru-RU")} ₽
            <span className="text-base font-normal text-muted-foreground">/мес</span>
          </p>
        )}
      </div>

      <ul className="flex-1 space-y-3 mb-8">
        {features.map((f) => (
          <li key={f} className="flex items-start gap-2 text-sm">
            <Check className="size-4 mt-0.5 shrink-0 text-brand" />
            <span>{f}</span>
          </li>
        ))}
      </ul>

      {current ? (
        <Button variant="outline" disabled className="w-full relative z-10">
          Текущий план
        </Button>
      ) : price === null ? (
        <Button asChild variant="outline" className="w-full relative z-10">
          <Link href="/boards">Начать бесплатно</Link>
        </Button>
      ) : (
        <Button
          asChild
          variant={highlight ? "default" : "outline"}
          className="w-full relative z-10"
        >
          <Link href={`/pricing/checkout?plan=${tier}`}>
            Выбрать план
          </Link>
        </Button>
      )}
    </div>
  );
}
