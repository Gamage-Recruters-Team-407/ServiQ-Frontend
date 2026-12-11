export const MAX_COMPARE = 3;
export const PROVIDER_COLORS = ["#F97316", "#2563EB", "#16A34A"];
export const COMPARE_PATH = "/customer/compare";
export const DETAILS_PATH = "/customer/compare/details";

export function parseIdList(value) {
  const raw = Array.isArray(value) ? value.join(",") : String(value || "");
  return [...new Set(raw.split(",").map((id) => id.trim()).filter(Boolean))].slice(0, MAX_COMPARE);
}

export const withIds = (path, ids) => (ids.length ? `${path}?ids=${ids.join(",")}` : path);

export const bookingHref = (provider) =>
  provider.service
    ? `/customer/bookings/new?provider_id=${provider.id}&service_id=${provider.service.id}`
    : null;

export function money(amount, currency = "LKR") {
  if (amount === null || amount === undefined) return null;
  return `${currency} ${Number(amount).toLocaleString("en-LK")}`;
}

export function priceLabel(pricing) {
  const value = money(pricing?.starting_price, pricing?.currency);
  if (!value) return "Price on request";
  return pricing.unit === "hour" ? `${value}/hr` : value;
}

export function joinAnd(items) {
  if (items.length <= 1) return items[0] || "";
  return `${items.slice(0, -1).join(", ")} & ${items[items.length - 1]}`;
}

const DOCUMENT_LABELS = {
  nic_front: "ID",
  nic_back: "ID",
  passport: "ID",
  driving_license: "ID",
  business_license: "License",
  business_registration: "License",
  certificates: "Certificates",
  proof_of_address: "Address",
};

export function verificationLabel(provider) {
  if (!provider.verified) return "Not verified";
  const labels = [
    ...new Set((provider.verification_documents || []).map((doc) => DOCUMENT_LABELS[doc]).filter(Boolean)),
  ];
  return labels.length ? `Verified ${joinAnd(labels)}` : "Verified";
}

export function serviceAreaLabel(area) {
  if (!area) return "Not listed";
  const places = [
    ...new Set(
      [...(area.areas || []), ...(area.cities || [])]
        .flatMap((place) => String(place).split(","))
        .map((place) => place.trim())
        .filter(Boolean)
    ),
  ];
  if (!places.length) return "Not listed";
  return area.radius_km ? `${places.join(", ")} (within ${area.radius_km} km)` : places.join(", ");
}

function clockLabel(hhmm) {
  const [hours, minutes] = String(hhmm).split(":").map(Number);
  const suffix = hours >= 12 ? "PM" : "AM";
  return `${hours % 12 || 12}:${String(minutes).padStart(2, "0")} ${suffix}`;
}

export function slotLabel(slot) {
  if (!slot) return "No open slots soon";
  const time = clockLabel(slot.time);
  if (slot.days_from_today === 0) return `Today, ${time}`;
  if (slot.days_from_today === 1) return `Tomorrow, ${time}`;
  const day = new Date(slot.starts_at).toLocaleDateString("en-LK", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "Asia/Colombo",
  });
  return `${day}, ${time}`;
}

export function emergencyLabel(emergency) {
  if (emergency?.supported === true) return emergency.note || "Available";
  if (emergency?.supported === false) return emergency.note || "Not offered";
  return "Not listed";
}

export function inspectionFeeLabel(pricing) {
  const fee = money(pricing?.inspection_fee, pricing?.currency);
  if (fee === null) return pricing?.inspection_fee_note || "Not listed";
  if (pricing.inspection_fee === 0) return pricing.inspection_fee_note || "Free inspection";
  return pricing.inspection_fee_note ? `${fee} (${pricing.inspection_fee_note})` : fee;
}

export function timeAgo(dateValue) {
  const seconds = Math.max(0, (Date.now() - new Date(dateValue).getTime()) / 1000);
  const units = [
    ["year", 31536000],
    ["month", 2592000],
    ["week", 604800],
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
  ];
  for (const [unit, size] of units) {
    const count = Math.floor(seconds / size);
    if (count >= 1) return `${count} ${unit}${count > 1 ? "s" : ""} ago`;
  }
  return "Just now";
}

export const firstName = (name) => String(name || "").split(" ")[0] || "Provider";

function pickBest(providers, valueOf, isBetter) {
  let best = null;
  for (const provider of providers) {
    const value = valueOf(provider);
    if (value === null || value === undefined) continue;
    if (!best || isBetter(value, best.value)) best = { id: provider.id, value };
  }
  return best?.id || null;
}

// Winners are only meaningful when there is something to compare against.
export function findBest(providers) {
  if (providers.length < 2) return {};
  return {
    price: pickBest(providers, (p) => p.pricing?.starting_price, (a, b) => a < b),
    rating: pickBest(
      providers,
      (p) => (p.feedback?.reviews ? p.feedback.rating * 1000 + p.feedback.reviews : null),
      (a, b) => a > b
    ),
    reviews: pickBest(providers, (p) => p.feedback?.reviews || null, (a, b) => a > b),
    years: pickBest(providers, (p) => p.years || null, (a, b) => a > b),
    repeat: pickBest(providers, (p) => p.feedback?.repeat_hire_rate || null, (a, b) => a > b),
    slot: pickBest(providers, (p) => p.availability?.next_slot?.starts_at || null, (a, b) => a < b),
  };
}

export const AVAILABILITY_STYLES = {
  available_today: { dot: "bg-emerald-500", badge: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  available_tomorrow: { dot: "bg-sky-500", badge: "bg-sky-50 text-sky-700 border-sky-200" },
  limited: { dot: "bg-amber-500", badge: "bg-amber-50 text-amber-700 border-amber-200" },
  unavailable: { dot: "bg-slate-400", badge: "bg-slate-100 text-slate-600 border-slate-200" },
};
