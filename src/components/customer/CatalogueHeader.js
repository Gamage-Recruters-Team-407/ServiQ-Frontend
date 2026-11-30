"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/categories", label: "Categories" },
  { href: "/services", label: "Services" },
  { href: "/services/compare", label: "Compare" },
];

export default function CatalogueHeader() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#E2E8F0] bg-white px-5 sm:px-8">
      <Link href="/" className="text-xl font-extrabold text-[#0F172A]">
        servi<span className="text-[#F97316]">Q</span>
      </Link>

      <nav className="flex items-center gap-1 sm:gap-2">
        {LINKS.map((link) => {
          const active = pathname === link.href;
          return (
            <Link
              key={link.href}
              href={link.href}
              className={`rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                active
                  ? "bg-[#FFEDD5] text-[#F97316]"
                  : "text-[#64748B] hover:bg-[#FFF7ED] hover:text-[#F97316]"
              }`}
            >
              {link.label}
            </Link>
          );
        })}
      </nav>

      <Link
        href="/login"
        className="rounded-lg bg-[#F97316] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#EA580C]"
      >
        Login
      </Link>
    </header>
  );
}