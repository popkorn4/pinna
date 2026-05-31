"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/admin/whitelist", label: "Whitelist" },
  { href: "/admin/feedback", label: "Фидбек" },
];

export function AdminNav() {
  const pathname = usePathname();
  return (
    <nav className="flex gap-4 text-sm">
      {LINKS.map(({ href, label }) => {
        const active = pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={
              active
                ? "font-medium text-foreground"
                : "text-muted-foreground hover:text-foreground transition-colors"
            }
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
