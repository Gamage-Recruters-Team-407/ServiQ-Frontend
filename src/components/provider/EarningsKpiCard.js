import React from "react";

const ACCENTS = {
  orange: { bg: "#FFEDD5", text: "#F97316" },
  green: { bg: "#F0FDF4", text: "#15803D" },
  amber: { bg: "#FFFBEB", text: "#B45309" },
  slate: { bg: "#F1F5F9", text: "#64748B" }
};

// KPI card: label top-left, big value (with muted decimals), soft icon square on right, split footer.
export default function EarningsKpiCard({
  title,
  value,
  subtitle,
  footerLeft,
  footerRight,
  icon: Icon,
  accent = "orange",
  valueColor = "#0F172A",
  badge
}) {
  const tone = ACCENTS[accent] || ACCENTS.orange;
  const valStr = typeof value === "string" ? value : String(value ?? "");
  const decimalMatch = valStr.match(/^(.+)(\.\d{2})$/);

  return (
    <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl p-5 shadow-xs flex flex-col justify-between">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-[#64748B]">{title}</p>
          <p
            className="mt-2 text-2xl sm:text-[26px] font-extrabold tracking-tight truncate"
            style={{ color: valueColor }}
          >
            {decimalMatch ? (
              <>
                {decimalMatch[1]}
                <span className="text-base font-semibold opacity-60">{decimalMatch[2]}</span>
              </>
            ) : (
              value
            )}
          </p>
        </div>
        {Icon && (
          <span
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: tone.bg, color: tone.text }}
          >
            <Icon className="w-5 h-5" />
          </span>
        )}
      </div>
      <div className="mt-4 pt-3 border-t border-[#E2E8F0]/80 flex items-center justify-between gap-2 text-xs text-[#64748B]">
        {footerLeft || footerRight ? (
          <>
            <div className="flex items-center gap-1.5 min-w-0">{footerLeft}</div>
            {footerRight && <div className="font-semibold text-[#475569] shrink-0">{footerRight}</div>}
          </>
        ) : (
          <div className="flex items-center gap-2">
            {badge && (
              <span
                className="px-2 py-0.5 rounded-full font-semibold"
                style={{ backgroundColor: tone.bg, color: tone.text }}
              >
                {badge}
              </span>
            )}
            {subtitle && <span>{subtitle}</span>}
          </div>
        )}
      </div>
    </div>
  );
}
