import { formatDateTime, formatStatus } from "./bookingHelpers";

// status_history field names may differ in the real backend, so accept a few
function historyStatus(item) {
  return item?.status || item?.to_status || item?.to || "";
}
function historyTime(item) {
  return item?.changed_at || item?.created_at || item?.at || null;
}
function historyReason(item) {
  return item?.reason || item?.note || "";
}

// Vertical timeline of booking status changes (oldest first)
export default function BookingStatusTimeline({ history = [] }) {
  const items = [...history].sort((a, b) => new Date(historyTime(a)) - new Date(historyTime(b)));

  if (items.length === 0) {
    return <p className="text-sm text-[#64748B]">No status changes recorded yet.</p>;
  }

  return (
    <ol className="space-y-4 border-l-2 border-[#E2E8F0] pl-5">
      {items.map((item, index) => (
        <li key={`${historyStatus(item)}-${index}`} className="relative">
          <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full border-2 border-white bg-[#F97316]" />
          <p className="font-semibold text-[#0F172A]">{formatStatus(historyStatus(item))}</p>
          <p className="text-xs text-[#64748B]">{formatDateTime(historyTime(item))}</p>
          {historyReason(item) && <p className="mt-1 text-sm text-[#0F172A]">“{historyReason(item)}”</p>}
        </li>
      ))}
    </ol>
  );
}