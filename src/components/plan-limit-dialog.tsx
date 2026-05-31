"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

interface PlanLimitDialogProps {
  open: boolean;
  message: string;
  onClose: () => void;
}

export function PlanLimitDialog({ open, message, onClose }: PlanLimitDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">Лимит тарифа</DialogTitle>
          <DialogDescription className="text-sm leading-relaxed pt-1">
            {message}
          </DialogDescription>
        </DialogHeader>

        <DialogFooter className="flex-col sm:flex-row gap-2 pt-2">
          <Button variant="outline" size="sm" onClick={onClose}>
            Закрыть
          </Button>
          <Button asChild size="sm" onClick={onClose}>
            <Link href="/pricing">
              Улучшить план
              <ArrowUpRight className="size-3.5 ml-1.5" />
            </Link>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
