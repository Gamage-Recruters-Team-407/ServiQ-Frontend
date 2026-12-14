export const MAX_COMPARE = 3;
export const COMPARE_PATH = "/customer/compare";

export function parseIdList(value) {
  const raw = Array.isArray(value) ? value.join(",") : String(value || "");
  return [...new Set(raw.split(",").map((id) => id.trim()).filter(Boolean))].slice(0, MAX_COMPARE);
}

export function withIds(path, ids) {
  return ids.length ? `${path}?ids=${encodeURIComponent(ids.join(","))}` : path;
}
