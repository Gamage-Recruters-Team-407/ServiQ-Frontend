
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

const navButton = "rounded-xl border border-gray-200 p-2 text-gray-600 transition hover:border-[#F97316] hover:text-[#F97316]";

  return (
    <section className="overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-sm">
      <header className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
        <h2 className="text-lg font-bold text-gray-800 sm:text-xl">
          {(month || new Date()).toLocaleDateString("en-US", {
            month: "long",
            year: "numeric",
          })}
          {loading && <span className="ml-3 text-xs font-medium text-gray-500">Loading…</span>}
        </h2>

        <div className="flex items-center gap-2">
          <button type="button" className={navButton} onClick={() => shift(-1)} aria-label="Previous month"><Left /></button>
          <button type="button" className={`${navButton} px-4 text-sm font-semibold`} onClick={() => pick(todayKey)}>Today</button>
          <button type="button" className={navButton} onClick={() => shift(1)} aria-label="Next month"><Right /></button>
        </div>
      </header>

      <div className="grid grid-cols-7 border-y border-gray-200 bg-gray-50">
        {WEEKDAYS.map((d) => (
          <div key={d} className="py-2 text-center text-[11px] font-semibold uppercase tracking-wider text-gray-500">{d}</div>
        ))}
      </div>

      <div ref={gridRef} onKeyDown={onKeyDown} className="grid grid-cols-7 gap-px bg-gray-200">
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
                outside || isPast ? "bg-gray-50" : "bg-white hover:bg-[#FFEDD5]",
                isSelected ? "z-10 ring-2 ring-inset ring-[#F97316]" : "focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-400",
              ].join(" ")}
            >
              <span className={[
                "grid h-7 w-7 place-items-center rounded-full text-sm font-semibold",
                isToday ? "bg-[#F97316] text-white shadow" : outside || isPast ? "text-gray-400" : "text-gray-800",
              ].join(" ")}>
                {day.getDate()}
              </span>

              {/* Phone: dots. Larger screens: chips. */}
              <span className="flex justify-center gap-1 sm:hidden">
                {items.slice(0, 3).map((s) => (
                  <span key={s._id} className={`h-1.5 w-1.5 rounded-full ${s.fullDay ? "bg-gray-500" : "bg-[#F97316]"}`} />
                ))}
              </span>

              <span className={`hidden min-w-0 flex-col gap-1 sm:flex ${isPast ? "opacity-60" : ""}`}>
                {items.slice(0, 2).map((s) => (
                  <span key={s._id} className={[
                    "truncate rounded-md px-1.5 py-0.5 text-[11px] font-medium",
                    s.fullDay ? "bg-gray-500 text-white" : "border-l-2 border-[#F97316] bg-blue-50 text-[#F97316]",
                  ].join(" ")}>
                    {s.fullDay ? "All day" : formatTime(s.startTime)} · {s.location}
                  </span>
                ))}
                {items.length > 2 && <span className="px-1 text-[11px] font-semibold text-gray-500">+{items.length - 2} more</span>}
              </span>
            </button>
          );
        })}
      </div>

      <footer className="flex flex-wrap items-center gap-4 border-t border-gray-200 px-5 py-3 text-xs text-gray-500">
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-[#F97316]" /> Time slot</span>
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-gray-500" /> Full day</span>
        <span className="hidden sm:inline">Double-click a day to add quickly</span>
      </footer>
    </section>
  );
}
