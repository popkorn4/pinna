"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { cancelSubscription } from "@/server/payment-actions";
import { toast } from "sonner";

export function CancelSubscriptionButton() {
  const [confirmed, setConfirmed] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleClick() {
    if (!confirmed) {
      setConfirmed(true);
      return;
    }
    startTransition(async () => {
      const res = await cancelSubscription();
      if (res.ok) {
        toast.success("Подписка будет отменена в конце периода");
        setConfirmed(false);
      } else {
        toast.error(res.error ?? "Ошибка отмены");
        setConfirmed(false);
      }
    });
  }

  return (
    <Button
      variant="outline"
      onClick={handleClick}
      disabled={isPending}
      className={confirmed ? "border-destructive text-destructive hover:bg-destructive/10" : ""}
    >
      {isPending
        ? "Отменяем…"
        : confirmed
        ? "Подтвердить отмену"
        : "Отменить подписку"}
    </Button>
  );
}
