import Link from "next/link";
import { LEGAL } from "@/lib/legal-config";

// Общий тонкий футер. Размещён на всех страницах сайта (включая страницу доски).

const LEGAL_LINKS = [
  { href: "/legal/requisites", label: "Реквизиты" },
  { href: "/legal/offer", label: "Оферта" },
  { href: "/legal/privacy", label: "Конфиденциальность" },
  { href: "/legal/terms", label: "Соглашение" },
];

export function SiteFooter() {
  const year = new Date().getFullYear();
  return (
    <footer className="border-t border-border/60 px-6 md:px-12 py-4 text-xs text-muted-foreground">
      <div className="max-w-6xl mx-auto flex items-center justify-between">
        <span className="whitespace-nowrap">© {year} Pinna</span>
        {LEGAL_LINKS.map(({ href, label }) => (
          <Link key={href} href={href} className="hover:text-foreground transition-colors whitespace-nowrap">
            {label}
          </Link>
        ))}
        <a href={`mailto:${LEGAL.email}`} className="hover:text-foreground transition-colors whitespace-nowrap">
          {LEGAL.email}
        </a>
        <a
          href="https://glich.ru"
          target="_blank"
          rel="noopener noreferrer"
          className="hover:text-foreground transition-colors whitespace-nowrap"
        >
          Glitch
        </a>
      </div>
    </footer>
  );
}
