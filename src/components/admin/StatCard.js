"use client";

export default function StatCard({
  title,
  value,
  change,
  changeTone = "positive",
  icon: Icon
}) {
  const toneClass =
    changeTone === "warning"
      ? "text-[#B45309]"
      : changeTone === "danger"
      ? "text-[#DC2626]"
      : changeTone === "neutral"
      ? "text-[#64748B]"
      : "text-[#15803D]";

  return (
    <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between gap-3">
      <div className="flex items-start justify-between gap-3">
        <span className="text-xs font-medium text-[#64748B]">{title}</span>
        {Icon && (
          <span className="w-8 h-8 rounded-lg bg-[#FFF7ED] border border-[#FFEDD5] text-[#F97316] flex items-center justify-center shrink-0">
            <Icon className="w-4 h-4" />
          </span>
        )}
      </div>

      <div>
        <div className="text-2xl font-bold tracking-tight text-[#0F172A]">
          {value}
        </div>
        {change && (
          <p className={`mt-1 text-xs font-medium ${toneClass}`}>{change}</p>
        )}
      </div>
    </div>
  );
}
