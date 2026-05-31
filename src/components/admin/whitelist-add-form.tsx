"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addToWhitelist } from "@/server/whitelist-actions";

export function WhitelistAddForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await addToWhitelist({ email, reason });
      if (!res.ok) {
        setError(res.error);
      } else {
        setEmail("");
        setReason("");
        router.refresh();
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="border rounded-lg p-4 space-y-3 max-w-md">
      <h2 className="font-medium">Добавить в whitelist</h2>
      <div className="space-y-1">
        <Label htmlFor="wl-email">Email</Label>
        <Input
          id="wl-email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="user@example.com"
          required
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="wl-reason">Причина (опционально)</Label>
        <Input
          id="wl-reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Ранний пользователь, партнёр..."
        />
      </div>
      {error && <p className="text-destructive text-sm">{error}</p>}
      <Button type="submit" disabled={loading}>
        {loading ? "Добавляю..." : "Добавить"}
      </Button>
    </form>
  );
}
