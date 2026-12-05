import { BOOKING_STATUSES as S } from "@/utils/constants";

const STYLES = {
  [S.REQUESTED]: "bg-[#FFEDD5] text-[#B45309]",
  [S.ACCEPTED]: "bg-[#DBEAFE] text-[#1D4ED8]",
  [S.CONFIRMED]: "bg-[#DCFCE7] text-[#15803D]",
  [S.IN_PROGRESS]: "bg-[#E0F2FE] text-[#0369A1]",
  [S.COMPLETED]: "bg-[#DCFCE7] text-[#15803D]",
  [S.REJECTED]: "bg-[#FEE2E2] text-[#DC2626]",
  [S.CANCELLED]: "bg-[#F1F5F9] text-[#64748B]",
  [S.DISPUTED]: "bg-[#FEF3C7] text-[#B45309]"
};

export default function BookingStatusBadge({ status }) {
  if (!status) return null;
  return (
    <span
      className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${
        STYLES[status] || "bg-[#F1F5F9] text-[#64748B]"
      }`}
    >
      {status}
    </span>
  );
}