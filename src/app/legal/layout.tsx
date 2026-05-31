import Link from "next/link";
import { BrandMark } from "@/components/brand-mark";
import { ThemeToggle } from "@/components/theme-toggle";
import { SiteFooter } from "@/components/site-footer";

const NAV = [
  { href: "/legal/requisites", label: "Реквизиты" },
  { href: "/legal/offer", label: "Оферта" },
  { href: "/legal/privacy", label: "Конфиденциальность" },
  { href: "/legal/terms", label: "Соглашение" },
];

export default function LegalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh flex flex-col">
      <header className="border-b border-border/60 px-4 md:px-12 py-4 flex items-center justify-between gap-4">
        <BrandMark />
        <ThemeToggle />
      </header>

      <div className="border-b border-border/60 px-4 md:px-12">
        <nav className="max-w-3xl mx-auto flex flex-wrap gap-x-6 gap-y-1 py-2 text-sm text-muted-foreground">
          {NAV.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              className="hover:text-foreground transition-colors py-1"
            >
              {label}
            </Link>
          ))}
        </nav>
      </div>

      <main className="flex-1 px-4 md:px-12 py-10">
        <div className="max-w-3xl mx-auto">{children}</div>
      </main>

      <SiteFooter />
    </div>
  );
}
