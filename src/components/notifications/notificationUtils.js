// Presentation helpers for notifications (icon, colour, link target, grouping by day).
import { USER_ROLES } from "@/utils/constants";

const META = {
  "Account Registration": { icon: "👋", tone: "brand" },
  "Booking Request": { icon: "📩", tone: "info" },
  "Booking Acceptance or Rejection": { icon: "📅", tone: "success" },
  "Schedule or Service Update": { icon: "🕒", tone: "info" },
  "Payment Status Change": { icon: "💳", tone: "warning" },
  "Service Completion": { icon: "✅", tone: "success" },
  "Review Request": { icon: "⭐", tone: "warning" },
  "Dispute Update": { icon: "⚖️", tone: "danger" },
  "Earnings Update": { icon: "💰", tone: "success" },
  "Payout Update": { icon: "🏦", tone: "info" },
  Other: { icon: "🔔", tone: "brand" }
};

export function getEventMeta(eventType) {
  return META[eventType] || META.Other;
}

const BOOKING_EVENTS = [
  "Booking Request",
  "Booking Acceptance or Rejection",
  "Schedule or Service Update",
  "Service Completion"
];

const BOOKING_PATHS = {
  [USER_ROLES.CUSTOMER]: "/customer/bookings",
  [USER_ROLES.PROVIDER]: "/provider/bookings",
  [USER_ROLES.ADMIN]: "/admin/bookings"
};

const isObjectId = (value) => typeof value === "string" && /^[a-f\d]{24}$/i.test(value.trim());

// Return a destination only when the current role has a page for this record type.
export function getNotificationHref(n, role) {
  const relatedRecordId = n?.related_record_id?.trim?.();
  if (!isObjectId(relatedRecordId)) return null;

  if (BOOKING_EVENTS.includes(n.event_type)) {
    const bookingPath = BOOKING_PATHS[role];
    return bookingPath ? `${bookingPath}/${relatedRecordId}` : null;
  }

  if (n.event_type === "Review Request" && role === USER_ROLES.CUSTOMER) {
    return `/customer/reviews/write?bookingId=${relatedRecordId}`;
  }

  if (n.event_type === "Earnings Update" && role === USER_ROLES.PROVIDER) {
    return `/provider/earnings/${relatedRecordId}`;
  }

  return null;
}

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

// Group (already sorted) notifications into Today / Yesterday / Earlier this week / Older.
export function groupByDay(items, now = new Date()) {
  const today = startOfDay(now);
  const day = 24 * 60 * 60 * 1000;
  const buckets = [
    { label: "Today", items: [] },
    { label: "Yesterday", items: [] },
    { label: "Earlier this week", items: [] },
    { label: "Older", items: [] }
  ];
  for (const n of items) {
    const t = new Date(n.created_at).getTime();
    const start = isNaN(t) ? 0 : startOfDay(new Date(t));
    if (start >= today) buckets[0].items.push(n);
    else if (start >= today - day) buckets[1].items.push(n);
    else if (start >= today - 6 * day) buckets[2].items.push(n);
    else buckets[3].items.push(n);
  }
  return buckets.filter((b) => b.items.length);
}
