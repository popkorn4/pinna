import { listWhitelist } from "@/server/whitelist-actions";
import { WhitelistAddForm } from "@/components/admin/whitelist-add-form";
import { WhitelistTable } from "@/components/admin/whitelist-table";

export default async function AdminWhitelistPage() {
  const entries = await listWhitelist();

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">Whitelist — пожизненный PREMIUM</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Добавленные сюда email получат PREMIUM при регистрации или следующем входе.
        </p>
      </div>

      <WhitelistAddForm />

      <WhitelistTable entries={entries} />
    </div>
  );
}
