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
    <footer className="border-t border-border/60 px-6 md:px-12 py-5 text-xs text-muted-foreground/70">
      <div className="max-w-6xl mx-auto grid grid-cols-1 sm:grid-cols-3 items-center gap-y-3 gap-x-4">

        {/* Левая колонка: копирайт */}
        <span className="text-center sm:text-left font-medium text-muted-foreground">
          © {year} Pinna
        </span>

        {/* Центр: правовые ссылки */}
        <div className="flex flex-wrap justify-center gap-x-3 gap-y-1">
          {LEGAL_LINKS.map(({ href, label }, i) => (
            <span key={href} className="flex items-center gap-3">
              {i > 0 && <span className="text-border select-none">·</span>}
              <Link href={href} className="hover:text-foreground transition-colors">
                {label}
              </Link>
            </span>
          ))}
        </div>

        {/* Правая колонка: email + студия */}
        <div className="flex flex-col sm:items-end items-center gap-1">
          <a
            href={`mailto:${LEGAL.email}`}
            className="hover:text-foreground transition-colors"
          >
            {LEGAL.email}
          </a>
          <span>
            Сделано в{" "}
            <a
              href="https://glich.ru"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-foreground transition-colors underline underline-offset-2 decoration-border"
            >
              Glitch
            </a>
          </span>
        </div>

      </div>
    </footer>
  );
}
