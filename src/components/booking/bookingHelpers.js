// Shared display helpers for Dev7 Booking pages.

export function getBookingId(booking) {
  return booking?.id || booking?._id || "";
}

function shortId(id) {
  return id ? String(id).slice(-6) : "------";
}

// Real API returns IDs only for now; mock mode also sends names.
export function getServiceLabel(booking) {
  return booking?.service_name || booking?.service?.name || `Service #${shortId(booking?.service_id)}`;
}

export function getProviderLabel(booking) {
  return booking?.provider_name || booking?.provider?.name || `Provider #${shortId(booking?.provider_id)}`;
}

export function getCustomerLabel(booking) {
  return booking?.customer_name || booking?.customer?.name || `Customer #${shortId(booking?.customer_id)}`;
}

// "IN_PROGRESS" -> "In Progress"
export function formatStatus(status) {
  if (!status) return "-";
  return String(status)
    .split("_")
    .map((word) => word.charAt(0) + word.slice(1).toLowerCase())
    .join(" ");
}

export function formatMoney(amount, currency = "LKR") {
  if (amount === null || amount === undefined || amount === "") return "-";
  const value = Number(amount);
  if (Number.isNaN(value)) return "-";
    if (value === 0) return "Price to be confirmed"; // Quote services
  const label = currency === "LKR" ? "Rs." : currency;
  return `${label} ${value.toLocaleString("en-LK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatDateTime(value) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleString("en-LK", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatTime(date) {
  return date.toLocaleTimeString("en-LK", { hour: "2-digit", minute: "2-digit" });
}

// { start, end } -> "Mon, Dec 7, 2026, 10:00 AM – 12:00 PM"
export function formatSchedule(schedule) {
  if (!schedule?.start) return "Not scheduled";
  const start = new Date(schedule.start);
  if (Number.isNaN(start.getTime())) return "Not scheduled";
  const day = start.toLocaleDateString("en-LK", {
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
  });
  const end = schedule.end ? new Date(schedule.end) : null;
  const endText = end && !Number.isNaN(end.getTime()) ? ` – ${formatTime(end)}` : "";
  return `${day}, ${formatTime(start)}${endText}`;
}

export function formatLocation(location) {
  if (!location) return "-";
  const parts = [location.address, location.city, location.state, location.postal_code].filter(Boolean);
  return parts.length ? parts.join(", ") : "-";
}

// Friendly messages for backend error codes (used when error.code is available)
const ERROR_MESSAGES = {
  FORBIDDEN: "You do not have permission to do this.",
  BOOKING_NOT_FOUND: "This booking could not be found.",
  INVALID_STATUS_TRANSITION: "This action is not allowed for the booking's current status.",
  NOT_MODIFIABLE: "This booking can no longer be changed.",
  USE_RESCHEDULE: "The date and time can't be changed here. Please cancel this booking and make a new one.",
  SLOT_UNAVAILABLE: "The provider is not available for that time. Please choose another time.",
  REASON_REQUIRED: "Please give a reason (at least 3 characters).",
  INVALID_SLOT: "Please choose a valid date and time.",
  SERVICE_NOT_FOUND: "This service could not be found.",
  SERVICE_UNAVAILABLE: "This service is not available right now.",
  PROVIDER_SERVICE_MISMATCH: "This provider does not offer this service.",
  PROVIDER_UNAVAILABLE: "This provider is not available right now. Please choose another provider.",
  BOOKING_STATUS_CHANGED: "This booking was just updated. Please refresh the page and try again.",
};

//11-12-2026
// Browser messages when the backend cannot be reached (Chrome/Edge, Firefox, Safari)
const NETWORK_ERROR_MESSAGES = [
  "Failed to fetch",
  "NetworkError when attempting to fetch resource.",
  "Load failed",
];

export function getErrorMessage(error, fallback = "Something went wrong. Please try again.") {
  if (error?.code && ERROR_MESSAGES[error.code]) return ERROR_MESSAGES[error.code];
  if (!error?.status && NETWORK_ERROR_MESSAGES.includes(error?.message)) {
    return "We could not reach the server. Please check your connection and try again.";
  }
  return error?.message || fallback;
}

//07-12-2026
// 404 from the real API, or BOOKING_NOT_FOUND from the mock
export function isNotFoundError(error) {
  return error?.status === 404 || error?.code === "BOOKING_NOT_FOUND";
}