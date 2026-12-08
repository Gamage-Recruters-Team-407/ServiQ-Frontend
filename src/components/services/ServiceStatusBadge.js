"use client";

const STATUS_STYLES = {
  Active: {
    pill: "bg-[#DCFCE7] text-[#15803D]",
    dot: "bg-[#15803D]"
  },
  Inactive: {
    pill: "bg-[#F1F5F9] text-[#475569]",
    dot: "bg-[#64748B]"
  },
  "Temporarily Unavailable": {
    pill: "bg-[#FFEDD5] text-[#B45309]",
    dot: "bg-[#F97316]"
  },
  Archived: {
    pill: "bg-[#FEE2E2] text-[#DC2626]",
    dot: "bg-[#DC2626]"
  }
};

export default function ServiceStatusBadge({ status }) {
  if (!status) return null;
  const style = STATUS_STYLES[status] || STATUS_STYLES.Inactive;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${style.pill}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {status}
    </span>
  );
}
