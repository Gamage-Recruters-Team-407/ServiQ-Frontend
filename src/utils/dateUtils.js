// Dates stay as "YYYY-MM-DD" strings in LOCAL time.
// (toISOString() would shift the day in timezones like Sri Lanka, UTC+5:30.)
const pad = (n) => String(n).padStart(2, "0");

export const toKey = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const fromKey = (key) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
};

export const addDays = (d, n) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/** Same day number in another month, clamped (31 Jan + 1 month = 28/29 Feb). */
export const addMonths = (d, n) => {
  const last = new Date(d.getFullYear(), d.getMonth() + n + 1, 0).getDate();
  return new Date(d.getFullYear(), d.getMonth() + n, Math.min(d.getDate(), last));
};

/** 42 days (6 weeks), Monday first. */
export const monthGrid = (month) => {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const start = addDays(first, -((first.getDay() + 6) % 7));
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
};

export const formatDate = (key, options) =>
  fromKey(key).toLocaleDateString("en-US", options);

export const toMinutes = (t) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};

export const formatTime = (t) => {
  const [h, m] = t.split(":").map(Number);
  return `${h % 12 || 12}:${pad(m)} ${h < 12 ? "AM" : "PM"}`;
};

export const formatDuration = (minutes) => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h && `${h}h`, m && `${m}m`].filter(Boolean).join(" ") || "0h";
};

export const timeLabel = (s) =>
  s.fullDay ? "All day" : `${formatTime(s.startTime)} – ${formatTime(s.endTime)}`;

/** Mirrors the backend overlap rule so the user sees clashes before saving. */
export const findClash = (list, draft, excludeId) =>
  list.find(
    (s) =>
      s._id !== excludeId &&
      s.date === draft.date &&
      (draft.fullDay ||
        s.fullDay ||
        (s.startTime < draft.endTime && s.endTime > draft.startTime))
  );
