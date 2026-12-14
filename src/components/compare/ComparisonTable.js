"use client";

import { ChevronDown } from "lucide-react";

const LABEL_WIDTH = 200;
const COLUMN_MIN_WIDTH = 210;

export const gridStyle = (count) => ({
  gridTemplateColumns: `${LABEL_WIDTH}px repeat(${count}, minmax(${COLUMN_MIN_WIDTH}px, 1fr))`,
  minWidth: LABEL_WIDTH + count * COLUMN_MIN_WIDTH,
});

// rows: [{ label, render(provider), bestId? }]
export function ComparisonRows({ providers, rows }) {
  return rows.map((row) => (
    <div key={row.label} className="grid border-t border-[#F1F5F9]" style={gridStyle(providers.length)}>
      <div className="bg-[#F8FAFC] px-5 py-4 text-sm font-medium text-[#64748B]">{row.label}</div>
      {providers.map((provider) => (
        <div
          key={provider.id}
          className={`px-5 py-4 text-sm text-[#0F172A] ${row.bestId === provider.id ? "bg-[#FFF7ED]/60" : ""}`}
        >
          {row.render(provider)}
        </div>
      ))}
    </div>
  ));
}

export function ComparisonGroup({ index, title, providers, rows, collapsible = false, open = true, onToggle }) {
  const heading = (
    <>
      <span className="rounded-md bg-[#0F172A] px-2 py-0.5 text-[11px] font-bold text-white">
        {collapsible ? "SECTION" : "GROUP"} {index}
      </span>
      <span className="text-xs font-bold uppercase tracking-wider text-[#0F172A]">{title}</span>
    </>
  );

  return (
    <section className="border-t border-[#E2E8F0]">
      {collapsible ? (
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          className="flex w-full items-center gap-3 bg-white px-5 py-4 text-left hover:bg-[#F8FAFC]"
        >
          {heading}
          <ChevronDown className={`ml-auto h-4 w-4 text-[#64748B] transition ${open ? "rotate-180" : ""}`} />
        </button>
      ) : (
        <div className="flex items-center gap-3 bg-white px-5 py-3">{heading}</div>
      )}
      {open && <ComparisonRows providers={providers} rows={rows} />}
    </section>
  );
}

export function BestPill({ children, best, label }) {
  if (!best) return <span className="font-semibold">{children}</span>;
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <span className="rounded-full bg-[#F97316] px-2.5 py-0.5 font-semibold text-white">{children}</span>
      {label && <span className="text-[11px] font-bold uppercase text-[#C2410C]">{label}</span>}
    </span>
  );
}
