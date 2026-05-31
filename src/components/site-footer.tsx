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
      <div className="max-w-6xl mx-auto flex items-center gap-4">

        {/* Левый блок */}
        <span className="flex-1 shrink-0">© {year} Pinna</span>

        {/* Центр: правовые ссылки */}
        <div className="flex items-center gap-4">
          {LEGAL_LINKS.map(({ href, label }) => (
            <Link key={href} href={href} className="hover:text-foreground transition-colors whitespace-nowrap">
              {label}
            </Link>
          ))}
        </div>

        {/* Правый блок */}
        <div className="flex-1 flex items-center justify-end gap-4">
          <a
            href={`mailto:${LEGAL.email}`}
            className="hover:text-foreground transition-colors"
          >
            {LEGAL.email}
          </a>
          <a
            href="https://glich.ru"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-foreground transition-colors"
          >
            Glitch
          </a>
        </div>

      </div>
    </footer>
  );
}
