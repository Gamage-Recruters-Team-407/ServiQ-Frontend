const STYLES = {
  Active: "bg-[#DCFCE7] text-[#15803D]",
  Verified: "bg-[#DCFCE7] text-[#15803D]",
  Pending: "bg-[#FFEDD5] text-[#B45309]",
  "Under Review": "bg-[#FFEDD5] text-[#B45309]",
  "Not Submitted": "bg-[#F1F5F9] text-[#64748B]",
  Inactive: "bg-[#F1F5F9] text-[#64748B]",
  Restricted: "bg-[#FFEDD5] text-[#B45309]",
  Suspended: "bg-[#FEE2E2] text-[#DC2626]",
  Rejected: "bg-[#FEE2E2] text-[#DC2626]"
};

export default function StatusBadge({ value }) {
  if (!value) return null;
  return (
    <span className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${STYLES[value] || STYLES.Inactive}`}>
      {value}
    </span>
  );
}