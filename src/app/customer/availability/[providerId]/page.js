"use client";

// Route: app/customer/availability/[providerId]/page.js
// The "Check Availability" button on the providers page links here.

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { scheduleService } from "@/services/scheduleService";

/* ---------- Settings you may want to change ---------- */
const WORK_START = 8 * 60; // 08:00 – earliest bookable start
const WORK_END = 20 * 60; // 20:00 – latest finish
const STEP = 30; // minutes between start times
const DURATIONS = [60, 120, 180, 240]; // minutes the customer can choose
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/* ---------- Date helpers (local time, "YYYY-MM-DD" keys) ---------- */
const pad = (n) => String(n).padStart(2, "0");
const toKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromKey = (k) => {
  const [y, m, d] = k.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const monthGrid = (month) => {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const start = addDays(first, -((first.getDay() + 6) % 7));
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
};
const toMin = (t) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};
const fmt = (min) => {
  const h = Math.floor(min / 60);
  return `${h % 12 || 12}:${pad(min % 60)} ${h < 12 ? "AM" : "PM"}`;
};
const fmtDur = (min) => {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return [h && `${h} hr`, m && `${m} min`].filter(Boolean).join(" ");
};
const longDate = (k, o) => fromKey(k).toLocaleDateString("en-US", o);

export default function ProviderAvailabilityPage() {
  const { providerId } = useParams();

  const [now, setNow] = useState(null); // set on the client only
  const [month, setMonth] = useState(null);
  const [selected, setSelected] = useState(null);

  const [schedules, setSchedules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [duration, setDuration] = useState(60);
  const [slot, setSlot] = useState(null); // start minute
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

  const todayKey = now ? toKey(now) : "";
  const nowMin = now ? now.getHours() * 60 + now.getMinutes() : 0;

  /* ---------- Slots for the selected day ---------- */
  const slots = useMemo(() => {
    if (!selected) return [];
    const blocks = byDate[selected] || [];
    const list = [];
    for (let start = WORK_START; start + duration <= WORK_END; start += STEP) {
      const end = start + duration;
      const busy = blocks.some(
        (b) => b.fullDay || (toMin(b.startTime) < end && toMin(b.endTime) > start)
      );
      const past = selected < todayKey || (selected === todayKey && start <= nowMin);
      list.push({ start, end, state: past ? "past" : busy ? "busy" : "free" });
    }
    return list;
  }, [selected, byDate, duration, todayKey, nowMin]);

  const freeCount = slots.filter((s) => s.state === "free").length;
  const chosen = slots.find((s) => s.start === slot && s.state === "free");

  const groups = [
    { label: "Morning", items: slots.filter((s) => s.start < 12 * 60) },
    { label: "Afternoon", items: slots.filter((s) => s.start >= 12 * 60 && s.start < 17 * 60) },
    { label: "Evening", items: slots.filter((s) => s.start >= 17 * 60) },
  ].filter((g) => g.items.length > 0);

  const pickDay = (key) => {
    setSelected(key);
    setSlot(null);
    const d = fromKey(key);
    if (d.getMonth() !== month.getMonth() || d.getFullYear() !== month.getFullYear()) {
      setMonth(new Date(d.getFullYear(), d.getMonth(), 1));
    }
  };

  const shiftMonth = (n) =>
    setMonth((m) => new Date(m.getFullYear(), m.getMonth() + n, 1));

  // UI only: connect this to your booking API / next step later.
  const handleContinue = () => {
    if (!chosen) return;
    setNotice("Booking step is not connected yet — this is the customer view only.");
    // e.g. router.push(`/customer/book/${providerId}?date=${selected}&start=${chosen.start}&duration=${duration}`)
  };

  if (!now) return <main className="min-h-screen bg-[#f1f4f7]" />;

  const dayBlocks = byDate[selected] || [];
  const dayFull = dayBlocks.some((b) => b.fullDay);

  return (
    <main className="min-h-screen bg-[#f1f4f7] text-[#27313c] [color-scheme:light]">
      {/* ---------- Header ---------- */}
      

      <div className="relative mx-auto -mt-14 max-w-7xl space-y-5 px-4 pb-24 sm:px-8">
        {error && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-white p-4 text-sm text-red-700 shadow-lg">
            {error}
            <button type="button" onClick={load} className="rounded-lg bg-red-50 px-4 py-2 font-semibold hover:bg-red-100">
              Try again
            </button>
          </div>
        )}

        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
          {/* ---------- Calendar ---------- */}
          <section className="overflow-hidden rounded-3xl border border-[#e1e6ec] bg-white shadow-xl shadow-slate-300/30">
            <header className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
              <h2 className="text-lg font-bold sm:text-xl">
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
                  onClick={() => pickDay(todayKey)}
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
              {monthGrid(month).map((day) => {
                const key = toKey(day);
                const blocks = byDate[key] || [];
                const outside = day.getMonth() !== month.getMonth();
                const past = key < todayKey;
                const full = blocks.some((b) => b.fullDay);
                const limited = !full && blocks.length > 0;
                const isSel = key === selected;
                const disabled = past || outside;

                const status = past ? "" : full ? "Unavailable" : limited ? "Limited" : "Open";

                return (
                  <button
                    key={key}
                    type="button"
                    disabled={disabled}
                    onClick={() => pickDay(key)}
                    aria-pressed={isSel}
                    aria-label={`${longDate(key, { weekday: "long", month: "long", day: "numeric" })}${status ? `, ${status}` : ""}`}
                    style={
                      full && !disabled
                        ? { backgroundImage: "repeating-linear-gradient(135deg, transparent 0 6px, rgba(112,128,144,0.12) 6px 8px)" }
                        : undefined
                    }
                    className={[
                      "relative flex min-h-14 min-w-0 flex-col items-center gap-1 p-1.5 outline-none transition sm:min-h-24 sm:items-start sm:p-2.5",
                      disabled ? "cursor-default bg-[#f1f4f7]" : "bg-white",
                      !disabled && !full ? "hover:bg-[#fff3e8]" : "",
                      full && !disabled ? "cursor-pointer" : "",
                      isSel ? "z-10 ring-2 ring-inset ring-[#e7730b]" : "focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#708090]",
                    ].join(" ")}
                  >
                    <span
                      className={[
                        "grid h-7 w-7 place-items-center rounded-full text-sm font-semibold",
                        key === todayKey ? "bg-[#b45605] text-white" : "",
                        disabled && key !== todayKey ? "text-[#708090]/50" : "",
                        full && !disabled ? "text-[#708090] line-through" : "",
                      ].join(" ")}
                    >
                      {day.getDate()}
                    </span>

                    {status && !outside && (
                      <>
                        <span
                          className={`h-1.5 w-1.5 rounded-full sm:hidden ${
                            full ? "bg-[#708090]" : limited ? "bg-[#fa7814]" : "bg-emerald-500"
                          }`}
                        />
                        <span
                          className={`hidden rounded-md px-1.5 py-0.5 text-[11px] font-semibold sm:inline ${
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

            <footer className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#e1e6ec] px-5 py-3 text-xs text-[#708090]">
              <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Open</span>
              <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-[#fa7814]" /> Limited – some times taken</span>
              <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-[#708090]" /> Unavailable</span>
            </footer>
          </section>

          {/* ---------- Time picker ---------- */}
          <aside className="space-y-4 lg:sticky lg:top-6">
            <div className="rounded-3xl border border-[#e1e6ec] bg-white p-5 shadow-xl shadow-slate-300/30">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#b45605]">
                {longDate(selected, { weekday: "long" })}
              </p>
              <h2 className="text-2xl font-extrabold">
                {longDate(selected, { month: "long", day: "numeric" })}
              </h2>

              {/* Duration */}
              <p className="mb-2 mt-5 text-sm font-semibold">How long do you need?</p>
              <div className="grid grid-cols-4 gap-2">
                {DURATIONS.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => {
                      setDuration(d);
                      setSlot(null);
                    }}
                    aria-pressed={duration === d}
                    className={`rounded-xl border py-2 text-sm font-semibold transition ${
                      duration === d
                        ? "border-[#e7730b] bg-[#fff3e8] text-[#b45605]"
                        : "border-[#e1e6ec] text-[#708090] hover:border-[#e7730b]"
                    }`}
                  >
                    {d / 60}h
                  </button>
                ))}
              </div>

              {/* Provider's planned work */}
              {dayBlocks.length > 0 && (
                <div className="mt-5 rounded-2xl bg-[#f1f4f7] p-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#708090]">
                    Provider is busy
                  </p>
                  <ul className="mt-2 space-y-2">
                    {dayBlocks.map((b) => (
                      <li key={b._id} className="text-sm">
                        <span className="font-bold">
                          {b.fullDay ? "All day" : `${fmt(toMin(b.startTime))} – ${fmt(toMin(b.endTime))}`}
                        </span>
                        <span className="text-[#708090]"> · working at {b.location}</span>
                        {b.reason && <p className="text-xs text-[#708090]">{b.reason}</p>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Slots */}
              <div className="mt-5">
                {selected < todayKey ? (
                  <p className="rounded-2xl border border-dashed border-[#cfd6de] p-6 text-center text-sm text-[#708090]">
                    This day has passed.
                  </p>
                ) : dayFull ? (
                  <div className="rounded-2xl border border-dashed border-[#cfd6de] p-6 text-center">
                    <p className="font-semibold">Fully booked out</p>
                    <p className="mt-1 text-sm text-[#708090]">
                      The provider is unavailable all day. Try another date.
                    </p>
                  </div>
                ) : freeCount === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#cfd6de] p-6 text-center">
                    <p className="font-semibold">No free times</p>
                    <p className="mt-1 text-sm text-[#708090]">
                      Try a shorter duration or a different day.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <p className="text-sm font-semibold">
                      Choose a start time{" "}
                      <span className="font-normal text-[#708090]">· {freeCount} available</span>
                    </p>
                    {groups.map((g) => (
                      <div key={g.label}>
                        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#708090]">
                          {g.label}
                        </p>
                        <div className="grid grid-cols-3 gap-2">
                          {g.items.map((s) => {
                            const active = slot === s.start && s.state === "free";
                            return (
                              <button
                                key={s.start}
                                type="button"
                                disabled={s.state !== "free"}
                                onClick={() => setSlot(s.start)}
                                aria-pressed={active}
                                title={s.state === "busy" ? "Provider is busy" : s.state === "past" ? "Already passed" : ""}
                                className={[
                                  "rounded-xl border py-2 text-xs font-semibold transition sm:text-sm",
                                  active
                                    ? "border-[#b45605] bg-[#b45605] text-white shadow-lg shadow-[#e7730b]/25"
                                    : s.state === "free"
                                      ? "border-[#e1e6ec] hover:border-[#e7730b] hover:bg-[#fff3e8]"
                                      : "cursor-not-allowed border-transparent bg-[#f1f4f7] text-[#708090]/60 line-through",
                                ].join(" ")}
                              >
                                {fmt(s.start)}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Summary */}
            <div className="rounded-3xl border border-[#e1e6ec] bg-white p-5 shadow-xl shadow-slate-300/30">
              <h3 className="text-sm font-bold">Your selection</h3>
              {chosen ? (
                <dl className="mt-3 space-y-2 text-sm">
                  <div className="flex justify-between gap-4">
                    <dt className="text-[#708090]">Date</dt>
                    <dd className="font-semibold">{longDate(selected, { weekday: "short", month: "short", day: "numeric" })}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-[#708090]">Time</dt>
                    <dd className="font-semibold">{fmt(chosen.start)} – {fmt(chosen.end)}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-[#708090]">Duration</dt>
                    <dd className="font-semibold">{fmtDur(duration)}</dd>
                  </div>
                </dl>
              ) : (
                <p className="mt-2 text-sm text-[#708090]">Select a day and a start time to continue.</p>
              )}
              <button
                type="button"
                disabled={!chosen}
                onClick={handleContinue}
                className="mt-4 w-full rounded-xl bg-[#b45605] py-3.5 text-sm font-bold text-white shadow-lg shadow-[#e7730b]/25 transition hover:bg-[#e7730b] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Continue to booking
              </button>
            </div>
          </aside>
        </div>
      </div>

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
        {notice && (
          <p className="rounded-full bg-[#27313c] px-5 py-3 text-center text-sm font-semibold text-white shadow-xl">
            {notice}
          </p>
        )}
      </div>
    </main>
  );
}