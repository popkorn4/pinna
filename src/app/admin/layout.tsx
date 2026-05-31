import { requireAdmin } from "@/lib/auth/require-admin";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireAdmin();
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b px-6 py-3 flex items-center gap-3">
        <span className="text-xs font-mono bg-destructive/10 text-destructive px-2 py-0.5 rounded">
          ADMIN
        </span>
        <nav className="flex gap-4 text-sm">
          <a href="/admin/whitelist" className="hover:underline">
            Whitelist
          </a>
          <a href="/admin/feedback" className="hover:underline">
            Фидбек
          </a>
        </nav>
      </header>
      <main className="max-w-5xl mx-auto px-6 py-8">{children}</main>
    </div>
  );
}
