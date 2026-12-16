"use client";

// Location: components/customer/ProviderAvailability.js

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { scheduleService } from "@/services/scheduleService";
import { serviceService } from "@/services/serviceService";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/* ---------- Date helpers (local time, "YYYY-MM-DD" keys) ---------- */
const pad = (n) => String(n).padStart(2, "0");
const toKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromKey = (k) => {
  const [y, m, d] = k.split("-").map(Number);
  return new Date(y, m - 1, d);
};
// Only this month's days. null = empty cell, so dates stay under the right weekday.
const monthCells = (month) => {
  const y = month.getFullYear();
  const m = month.getMonth();
  const lead = (new Date(y, m, 1).getDay() + 6) % 7;
  const total = new Date(y, m + 1, 0).getDate();
  const cells = [
    ...Array(lead).fill(null),
    ...Array.from({ length: total }, (_, i) => new Date(y, m, i + 1)),
  ];
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
};
const toMin = (t) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};
const fmt = (min) => {
  const h = Math.floor(min / 60);
  return `${h % 12 || 12}:${pad(min % 60)} ${h < 12 ? "AM" : "PM"}`;
};
const longDate = (k, o) => fromKey(k).toLocaleDateString("en-US", o);

export default function ProviderAvailability({ providerId, bookingProviderId, onClose }) {
  const router = useRouter();
  const [now, setNow] = useState(null); // set on the client only
  const [month, setMonth] = useState(null);
  const [selected, setSelected] = useState(null);

  const [schedules, setSchedules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [serviceLoading, setServiceLoading] = useState(true);
  const [serviceError, setServiceError] = useState("");

  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const res = await scheduleService.getProviderSchedules(providerId);
      setSchedules(res.data || []);
    } catch (err) {
      setError(err.message || "Unable to load availability. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [providerId]);

  useEffect(() => {
    const d = new Date();
    setNow(d);
    setSelected(toKey(d));
    setMonth(new Date(d.getFullYear(), d.getMonth(), 1));
  }, []);

  useEffect(() => {
    if (providerId) load();
  }, [providerId, load]);

  useEffect(() => {
    let active = true;

    async function loadService() {
      if (!bookingProviderId) {
        if (active) setServiceLoading(false);
        return;
      }

      try {
        setServiceLoading(true);
        setServiceError("");
        const res = await serviceService.getProviderServices(bookingProviderId);
        const data = res?.data;
        const services = Array.isArray(data)
          ? data
          : Array.isArray(data?.items)
            ? data.items
            : Array.isArray(data?.services)
              ? data.services
              : [];
        const first = services.find((item) =>
          item?.id || item?._id || item?.service_id
        );
        if (active) {
          setServiceId(
            String(first?.id || first?._id || first?.service_id || "")
          );
        }
      } catch (err) {
        if (active) {
          setServiceError(err.message || "Unable to load provider services.");
        }
      } finally {
        if (active) setServiceLoading(false);
      }
    }

    loadService();
    return () => {
      active = false;
    };
  }, [bookingProviderId]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 4000);
    return () => clearTimeout(t);
  }, [notice]);

  const byDate = useMemo(() => {
    const map = {};
    [...schedules]
      .sort((a, b) => (a.startTime || "").localeCompare(b.startTime || ""))
      .forEach((s) => (map[s.date] ||= []).push(s));
    return map;
  }, [schedules]);

  if (!now) return <div className="min-h-96 rounded-2xl bg-[#f1f4f7]" />;

  const todayKey = toKey(now);
  const dayBlocks = byDate[selected] || [];
  const dayFull = dayBlocks.some((b) => b.fullDay);
  const canContinue = !loading && !error && selected >= todayKey && !dayFull;

  const goToday = () => {
    setSelected(todayKey);
    setMonth(new Date(now.getFullYear(), now.getMonth(), 1));
  };

  const shiftMonth = (n) =>
    setMonth((m) => new Date(m.getFullYear(), m.getMonth() + n, 1));

  const handleContinue = () => {
    if (!canContinue || !bookingProviderId || !serviceId) return;
    const params = new URLSearchParams({
      provider_id: String(bookingProviderId),
      service_id: String(serviceId),
    });
    router.push(`/customer/bookings/new?${params.toString()}`);
  };

  return (
    <section className="min-w-0 space-y-4 text-[#27313c] [color-scheme:light]">
      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-white p-4 text-sm text-red-700">
          {error}
          <button type="button" onClick={load} className="rounded-lg bg-red-50 px-4 py-2 font-semibold hover:bg-red-100">
            Try again
          </button>
        </div>
      )}

      <div className="grid items-start gap-4 2xl:grid-cols-[minmax(0,1fr)_300px]">
        {/* ---------- Calendar ---------- */}
        <div className="overflow-hidden rounded-2xl border border-[#e1e6ec] bg-white shadow-sm">
          <header className="flex flex-wrap items-center justify-between gap-3 p-4">
            <h2 className="text-lg font-bold">
              {month.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
              {loading && <span className="ml-3 text-xs font-medium text-[#708090]">Loading…</span>}
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                disabled={month <= new Date(now.getFullYear(), now.getMonth(), 1)}
                aria-label="Previous month"
                className="rounded-xl border border-[#e1e6ec] p-2 text-[#708090] transition hover:border-[#e7730b] hover:text-[#e7730b] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-[#e1e6ec] disabled:hover:text-[#708090]"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6" /></svg>
              </button>
              <button
                type="button"
                onClick={goToday}
                className="rounded-xl border border-[#e1e6ec] px-4 py-2 text-sm font-semibold text-[#708090] transition hover:border-[#e7730b] hover:text-[#e7730b]"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="Next month"
                className="rounded-xl border border-[#e1e6ec] p-2 text-[#708090] transition hover:border-[#e7730b] hover:text-[#e7730b]"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m9 18 6-6-6-6" /></svg>
              </button>
              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close availability"
                  className="rounded-xl border border-[#e1e6ec] p-2 text-[#708090] transition hover:border-red-300 hover:text-red-500"
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
                </button>
              )}
            </div>
          </header>

          <div className="grid grid-cols-7 border-y border-[#e1e6ec] bg-[#f1f4f7]">
            {WEEKDAYS.map((d) => (
              <div key={d} className="py-2 text-center text-[11px] font-semibold uppercase tracking-wider text-[#708090]">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-px bg-[#e1e6ec]">
            {monthCells(month).map((day, i) => {
              if (!day) return <div key={`empty-${i}`} aria-hidden="true" className="bg-white" />;

              const key = toKey(day);
              const blocks = byDate[key] || [];
              const past = key < todayKey;
              const full = blocks.some((b) => b.fullDay);
              const limited = !full && blocks.length > 0;
              const isSel = key === selected;
              const disabled = past || full;

              const status = past ? "" : full ? "Unavailable" : limited ? "Limited" : "Open";

              return (
                <button
                  key={key}
                  type="button"
                  disabled={disabled}
                  onClick={() => setSelected(key)}
                  aria-pressed={isSel}
                  aria-label={`${longDate(key, { weekday: "long", month: "long", day: "numeric" })}${status ? `, ${status}` : ""}`}
                  style={
                    full && !past
                      ? { backgroundImage: "repeating-linear-gradient(135deg, transparent 0 6px, rgba(112,128,144,0.12) 6px 8px)" }
                      : undefined
                  }
                  className={[
                    "relative flex min-h-14 min-w-0 flex-col items-center gap-1 p-1.5 outline-none transition sm:min-h-16",
                    disabled ? "cursor-default bg-[#f1f4f7]" : "bg-white hover:bg-[#fff3e8]",
                    isSel ? "z-10 ring-2 ring-inset ring-[#e7730b]" : "focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#708090]",
                  ].join(" ")}
                >
                  <span
                    className={[
                      "grid h-7 w-7 place-items-center rounded-full text-sm font-semibold",
                      key === todayKey ? "bg-[#b45605] text-white" : "",
                      disabled && key !== todayKey ? "text-[#708090]/50" : "",
                      full && !past ? "line-through" : "",
                    ].join(" ")}
                  >
                    {day.getDate()}
                  </span>

                  {status && (
                    <>
                      <span
                        className={`h-1.5 w-1.5 rounded-full sm:hidden ${
                          full ? "bg-[#708090]" : limited ? "bg-[#fa7814]" : "bg-emerald-500"
                        }`}
                      />
                      <span
                        className={`hidden max-w-full truncate rounded-md px-1 py-0.5 text-[10px] font-semibold sm:inline ${
                          full
                            ? "bg-[#708090]/15 text-[#5b6875]"
                            : limited
                              ? "bg-[#fff3e8] text-[#b45605]"
                              : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {status}
                      </span>
                    </>
                  )}
                </button>
              );
            })}
          </div>

          <footer className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#e1e6ec] px-4 py-3 text-xs text-[#708090]">
            <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Open</span>
            <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-[#fa7814]" /> Limited – some times taken</span>
            <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-[#708090]" /> Unavailable</span>
          </footer>
        </div>

        {/* ---------- Selected day + summary ---------- */}
        <aside className="space-y-4">
          <div className="rounded-2xl border border-[#e1e6ec] bg-white p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#b45605]">
              {longDate(selected, { weekday: "long" })}
            </p>
            <h2 className="text-2xl font-extrabold">
              {longDate(selected, { month: "long", day: "numeric" })}
            </h2>

            {/* Provider's planned work */}
            {dayBlocks.length > 0 && (
              <div className="mt-4 rounded-2xl bg-[#f1f4f7] p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#708090]">
                  Provider is busy
                </p>
                <ul className="mt-2 space-y-2">
                  {dayBlocks.map((b) => (
                    <li key={b._id} className="text-sm font-bold">
                      {b.fullDay ? "All day" : `${fmt(toMin(b.startTime))} – ${fmt(toMin(b.endTime))}`}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Summary */}
          <div className="rounded-2xl border border-[#e1e6ec] bg-white p-5 shadow-sm">
            <h3 className="text-sm font-bold">Your selection</h3>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-[#708090]">Date</dt>
                <dd className="font-semibold">{longDate(selected, { weekday: "short", month: "short", day: "numeric" })}</dd>
              </div>
            </dl>
            {(serviceLoading || serviceError) && (
              <p className="mt-3 text-xs text-[#708090]">
                {serviceLoading ? "Loading available services…" : serviceError}
              </p>
            )}
            <button
              type="button"
              disabled={!canContinue || serviceLoading || !serviceId}
              onClick={handleContinue}
              className="mt-4 w-full rounded-xl bg-[#b45605] py-3.5 text-sm font-bold text-white shadow-lg shadow-[#e7730b]/25 transition hover:bg-[#e7730b] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Continue to booking
            </button>
          </div>
        </aside>
      </div>

     
    </section>
  );
}