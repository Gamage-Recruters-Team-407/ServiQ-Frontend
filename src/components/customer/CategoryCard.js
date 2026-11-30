import Link from "next/link";
import {
  ArrowRight,
  Bug,
  Hammer,
  LayoutGrid,
  Leaf,
  PaintBucket,
  Plug,
  Sparkles,
  Wrench,
  Zap,
} from "lucide-react";

const ICON_CLASS = "h-6 w-6";

// Picks an icon from the category icon/name (works even if the API sends no icon)
function CategoryIcon({ category }) {
  const text = `${category.icon} ${category.name}`;

  if (/plumb/i.test(text)) return <Wrench className={ICON_CLASS} aria-hidden="true" />;
  if (/electric/i.test(text)) return <Zap className={ICON_CLASS} aria-hidden="true" />;
  if (/clean/i.test(text)) return <Sparkles className={ICON_CLASS} aria-hidden="true" />;
  if (/garden|lawn/i.test(text)) return <Leaf className={ICON_CLASS} aria-hidden="true" />;
  if (/appliance/i.test(text)) return <Plug className={ICON_CLASS} aria-hidden="true" />;
  if (/pest/i.test(text)) return <Bug className={ICON_CLASS} aria-hidden="true" />;
  if (/paint/i.test(text)) return <PaintBucket className={ICON_CLASS} aria-hidden="true" />;
  if (/repair|maintenance/i.test(text)) return <Hammer className={ICON_CLASS} aria-hidden="true" />;
  return <LayoutGrid className={ICON_CLASS} aria-hidden="true" />;
}

const DEFAULT_ICON = <LayoutGrid className={ICON_CLASS} aria-hidden="true" />;

// Picks an icon from the category icon/name (works even if the API sends no icon)
function pickIcon(category) {
  const text = `${category.icon} ${category.name}`;
  const match = ICON_RULES.find(([pattern]) => pattern.test(text));
  return match ? match[1] : DEFAULT_ICON;
}

export default function CategoryCard({ category }) {
  const count = category.serviceCount;

  return (
    <Link
      href={`/categories/${category.slug}`}
      className="group flex flex-col rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-[0_8px_30px_rgba(15,23,42,0.06)] transition hover:-translate-y-1 hover:border-[#FDBA74]"
    >
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[#FFEDD5] text-[#F97316]">
        <CategoryIcon category={category} />
      </div>

      <h3 className="text-lg font-bold text-[#0F172A]">{category.name}</h3>
      <p className="mt-1 line-clamp-2 flex-1 text-sm text-[#64748B]">
        {category.description || "Browse services in this category."}
      </p>

      <div className="mt-5 flex items-center justify-between border-t border-[#E2E8F0] pt-4 text-sm">
        <span className="text-[#64748B]">
          {count} {count === 1 ? "service" : "services"}
        </span>
        <span className="flex items-center gap-1 font-semibold text-[#F97316] group-hover:text-[#EA580C]">
          Browse
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
        </span>
      </div>
    </Link>
  );
}