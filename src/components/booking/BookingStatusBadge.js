import { formatStatus } from "./bookingHelpers";

// Keys are the backend status values in UPPER_CASE.
const STYLES = {
  REQUESTED: "bg-[#FFEDD5] text-[#B45309]",
  ACCEPTED: "bg-[#DBEAFE] text-[#1D4ED8]",
  CONFIRMED: "bg-[#DCFCE7] text-[#15803D]",
  IN_PROGRESS: "bg-[#E0F2FE] text-[#0369A1]",
  COMPLETED: "bg-[#DCFCE7] text-[#15803D]",
  REJECTED: "bg-[#FEE2E2] text-[#DC2626]",
  CANCELLED: "bg-[#FEE2E2] text-[#DC2626]",
  DISPUTED: "bg-[#FEF3C7] text-[#B45309]",
};

// "requested", "In Progress", "in-progress" -> "REQUESTED", "IN_PROGRESS"
function normalizeStatus(status) {
  return String(status).trim().toUpperCase().replace(/[\s-]+/g, "_");
}

export default function BookingStatusBadge({ status }) {
  if (!status) return null;
  const key = normalizeStatus(status);
  return (
    <span
      className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${
        STYLES[key] || "bg-[#F1F5F9] text-[#64748B]"
      }`}
    >
      {formatStatus(key)}
    </span>
  );
}