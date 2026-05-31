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
    <footer className="border-t border-border/60 px-6 md:px-12 py-3 text-sm text-muted-foreground">
      <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs">
          <span>© {year} Pinna</span>
          {LEGAL_LINKS.map(({ href, label }) => (
            <Link key={href} href={href} className="hover:text-foreground transition-colors">
              {label}
            </Link>
          ))}
          <a
            href={`mailto:${LEGAL.email}`}
            className="hover:text-foreground transition-colors"
          >
            {LEGAL.email}
          </a>
        </div>
        <span className="text-xs shrink-0">
          Сайт создан студией{" "}
          <a
            href="https://glich.ru"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium underline underline-offset-4 decoration-brand/60 hover:decoration-brand text-foreground"
          >
            Glitch
          </a>
        </span>
      </div>
    </footer>
  );
}
