"use client";

import { useEffect, useRef } from "react";
import { Left, Right } from "./icons";
import { addDays, addMonths, formatDate, formatTime, monthGrid, toKey, fromKey } from "@/utils/dateUtils";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default function ScheduleCalendar({
  month, onMonthChange, selected, onSelect, onAdd, byDate, todayKey, loading,
}) {
  const gridRef = useRef(null);
  const moveFocus = useRef(false);

  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    gridRef.current?.querySelector(`[data-date="${selected}"]`)?.focus();
  }, [selected, month]);

  const pick = (key) => {
    const d = fromKey(key);
    onSelect(key);
    if (d.getMonth() !== month.getMonth() || d.getFullYear() !== month.getFullYear()) {
      onMonthChange(new Date(d.getFullYear(), d.getMonth(), 1));
    }
  };

  const onKeyDown = (e) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!step) return;
    e.preventDefault();
    moveFocus.current = true;
    pick(toKey(addDays(fromKey(selected), step)));
  };

  const shift = (n) => {
    const next = addMonths(fromKey(selected), n);
    onSelect(toKey(next));
    onMonthChange(new Date(next.getFullYear(), next.getMonth(), 1));
  };

  const navButton = "rounded-xl border border-slategray-line p-2 text-slategray transition hover:border-christine hover:text-christine";

  return (
    <section className="overflow-hidden rounded-3xl border border-slategray-line bg-white shadow-sm">
      <header className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
        <h2 className="text-lg font-bold text-ink sm:text-xl">
         {(month || new Date()).toLocaleDateString("en-US", {
  month: "long",
  year: "numeric",
})}
          {loading && <span className="ml-3 text-xs font-medium text-slategray">Loading…</span>}
        </h2>
        <div className="flex items-center gap-2">
          <button type="button" className={navButton} onClick={() => shift(-1)} aria-label="Previous month"><Left /></button>
          <button type="button" className={`${navButton} px-4 text-sm font-semibold`} onClick={() => pick(todayKey)}>Today</button>
          <button type="button" className={navButton} onClick={() => shift(1)} aria-label="Next month"><Right /></button>
        </div>
      </header>

      <div className="grid grid-cols-7 border-y border-slategray-line bg-slategray-soft">
        {WEEKDAYS.map((d) => (
          <div key={d} className="py-2 text-center text-[11px] font-semibold uppercase tracking-wider text-slategray">{d}</div>
        ))}
      </div>

      <div ref={gridRef} onKeyDown={onKeyDown} className="grid grid-cols-7 gap-px bg-slategray-line">
      {monthGrid(month || new Date()).map((day) => {
          const key = toKey(day);
          const items = byDate[key] || [];
          const outside = day.getMonth() !== month.getMonth();
          const isSelected = key === selected;
          const isToday = key === todayKey;
          const isPast = key < todayKey;
          const fullDay = items.some((s) => s.fullDay);

          return (
            <button
              key={key}
              type="button"
              data-date={key}
              tabIndex={isSelected ? 0 : -1}
              aria-pressed={isSelected}
              aria-label={`${formatDate(key, { weekday: "long", month: "long", day: "numeric" })}, ${items.length} scheduled`}
              onClick={() => pick(key)}
              onDoubleClick={() => !isPast && !fullDay && onAdd(key)}
              className={[
                "relative flex min-h-16 min-w-0 flex-col items-stretch justify-start gap-1 p-1.5 text-left outline-none transition sm:min-h-28 sm:p-2",
                outside || isPast ? "bg-slategray-soft" : "bg-white hover:bg-ecstasy-soft",
                isSelected ? "z-10 ring-2 ring-inset ring-christine" : "focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-slategray",
              ].join(" ")}
            >
              <span className={[
                "grid h-7 w-7 place-items-center rounded-full text-sm font-semibold",
                isToday ? "bg-christine-dark text-white shadow" : outside || isPast ? "text-slategray/60" : "text-ink",
              ].join(" ")}>
                {day.getDate()}
              </span>

              {/* Phone: dots. Larger screens: chips. */}
              <span className="flex justify-center gap-1 sm:hidden">
                {items.slice(0, 3).map((s) => (
                  <span key={s._id} className={`h-1.5 w-1.5 rounded-full ${s.fullDay ? "bg-slategray" : "bg-ecstasy"}`} />
                ))}
              </span>
              <span className={`hidden min-w-0 flex-col gap-1 sm:flex ${isPast ? "opacity-60" : ""}`}>
                {items.slice(0, 2).map((s) => (
                  <span key={s._id} className={[
                    "truncate rounded-md px-1.5 py-0.5 text-[11px] font-medium",
                    s.fullDay ? "bg-slategray text-white" : "border-l-2 border-ecstasy bg-ecstasy-soft text-christine-dark",
                  ].join(" ")}>
                    {s.fullDay ? "All day" : formatTime(s.startTime)} · {s.location}
                  </span>
                ))}
                {items.length > 2 && <span className="px-1 text-[11px] font-semibold text-slategray">+{items.length - 2} more</span>}
              </span>
            </button>
          );
        })}
      </div>

      <footer className="flex flex-wrap items-center gap-4 border-t border-slategray-line px-5 py-3 text-xs text-slategray">
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-ecstasy" /> Time slot</span>
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-slategray" /> Full day</span>
        <span className="hidden sm:inline">Double-click a day to add quickly</span>
      </footer>
    </section>
  );
}
