"use client";
import { usePathname } from "next/navigation";
import { Link } from "@/i18n/navigation";

/** Пункт меню персонала: подсвечен, если открыт этот раздел (или его подстраница). */
export function NavLink({ href, exact, children }: { href: string; exact?: boolean; children: React.ReactNode }) {
  const path = usePathname().replace(/^\/(ru|uz)(?=\/|$)/, "") || "/";
  const active = exact ? path === href : path === href || path.startsWith(`${href}/`);
  return (
    <Link href={href} aria-current={active ? "page" : undefined}
      className={`block whitespace-nowrap rounded-full px-3 py-2 text-sm font-medium transition-colors duration-150 ${active ? "bg-ink text-paper" : "hover:bg-ink/5"}`}>
      {children}
    </Link>
  );
}
