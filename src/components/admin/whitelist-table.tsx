"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { deactivateWhitelist, type WhitelistEntry } from "@/server/whitelist-actions";

export function WhitelistTable({ entries }: { entries: WhitelistEntry[] }) {
  const router = useRouter();
  const [loadingId, setLoadingId] = useState<string | null>(null);

  async function handleDeactivate(id: string) {
    setLoadingId(id);
    try {
      await deactivateWhitelist(id);
      router.refresh();
    } finally {
      setLoadingId(null);
    }
  }

  if (entries.length === 0) {
    return <p className="text-muted-foreground text-sm">Whitelist пуст.</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm border-collapse">
        <thead>
          <tr className="border-b text-left text-muted-foreground">
            <th className="pb-2 pr-4">Email</th>
            <th className="pb-2 pr-4">Пользователь</th>
            <th className="pb-2 pr-4">Причина</th>
            <th className="pb-2 pr-4">Выдал</th>
            <th className="pb-2 pr-4">Статус</th>
            <th className="pb-2"></th>
          </tr>
        </thead>
        <tbody>
          {entries.map((e) => (
            <tr key={e.id} className="border-b last:border-0">
              <td className="py-2 pr-4 font-mono text-xs">{e.email}</td>
              <td className="py-2 pr-4">{e.user?.name ?? <span className="text-muted-foreground">—</span>}</td>
              <td className="py-2 pr-4">{e.reason ?? <span className="text-muted-foreground">—</span>}</td>
              <td className="py-2 pr-4 text-xs">{e.grantedBy.name ?? e.grantedBy.email}</td>
              <td className="py-2 pr-4">
                {e.active ? (
                  <span className="text-green-600 dark:text-green-400">активен</span>
                ) : (
                  <span className="text-muted-foreground">деактивирован</span>
                )}
              </td>
              <td className="py-2">
                {e.active && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDeactivate(e.id)}
                    disabled={loadingId === e.id}
                    className="text-destructive hover:text-destructive"
                  >
                    Деактивировать
                  </Button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
