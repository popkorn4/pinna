import type { Metadata } from "next";
import { LEGAL } from "@/lib/legal-config";

export const metadata: Metadata = {
  title: "Реквизиты — Pinna",
  description: "Реквизиты ИП — оператора сервиса Pinna.",
};

function Row({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return (
    <tr className="border-b border-border/60 last:border-0">
      <td className="py-3 pr-6 text-muted-foreground text-sm w-48 align-top">{label}</td>
      <td className="py-3 text-sm font-medium">{value}</td>
    </tr>
  );
}

export default function RequisitesPage() {
  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs uppercase tracking-[0.2em] text-brand mb-2">Правовые документы</p>
        <h1 className="font-display text-3xl sm:text-4xl mb-1">Реквизиты</h1>
        <p className="text-muted-foreground text-sm">
          Сведения об операторе сервиса {LEGAL.appName}.
        </p>
      </div>

      <div className="rounded-2xl border border-border bg-card overflow-hidden">
        <table className="w-full">
          <tbody>
            <Row label="Наименование" value={LEGAL.companyName} />
            <Row label="ИНН" value={LEGAL.inn} />
            <Row label="ОГРНИП" value={LEGAL.ogrnip} />
            <Row label="Адрес" value={LEGAL.address} />
            <Row label="Электронная почта" value={LEGAL.email} />
            {LEGAL.phone && <Row label="Телефон" value={LEGAL.phone} />}
            <Row label="Сайт" value={LEGAL.appUrl} />
          </tbody>
        </table>
      </div>

      <p className="text-xs text-muted-foreground">
        Редакция от {LEGAL.revisedAt}.
      </p>
    </div>
  );
}
