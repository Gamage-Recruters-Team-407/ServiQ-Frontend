"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import StatsBar from "@/components/schedule/StatsBar";
import ScheduleCalendar from "@/components/schedule/ScheduleCalendar";
import DayPanel from "@/components/schedule/DayPanel";
import ScheduleDrawer from "@/components/schedule/ScheduleDrawer";
import ConfirmDelete from "@/components/schedule/ConfirmDelete";
import { Plus } from "@/components/schedule/icons";
import { scheduleService } from "@/services/scheduleService";
import { fromKey, toKey } from "@/utils/dateUtils";

const errorText = (err) => {
  if (err.status === 401) return "Your session has expired. Please sign in again.";
  if (err.status === 403) return "Only provider accounts can manage schedules.";
  return err.status ? err.message : "Can't reach the server. Check your connection.";
};

export default function ProviderSchedulePage() {
  // "Today" is set on the client only, to avoid a server/browser date mismatch.
  const [todayKey, setTodayKey] = useState(null);
const [month, setMonth] = useState(() => new Date());
  const [selected, setSelected] = useState(null);

  const [schedules, setSchedules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [drawer, setDrawer] = useState(null); // { date, schedule? }
  const [deleting, setDeleting] = useState(null);
  const [toast, setToast] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const res = await scheduleService.getMySchedules();
      setSchedules(res.data || []);
    } catch (err) {
      setLoadError(errorText(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const now = new Date();
    setTodayKey(toKey(now));
    setSelected(toKey(now));
    setMonth(new Date(now.getFullYear(), now.getMonth(), 1));
    load();
  }, [load]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 3000);
    return () => clearTimeout(timer);
  }, [toast]);

  const sorted = useMemo(
    () => [...schedules].sort((a, b) =>
      a.date.localeCompare(b.date) || (a.startTime || "").localeCompare(b.startTime || "")),
    [schedules]
  );

  const byDate = useMemo(
    () => sorted.reduce((map, s) => {
      (map[s.date] ||= []).push(s);
      return map;
    }, {}),
    [sorted]
  );

  const recentLocations = useMemo(
    () => [...new Set(
      [...schedules]
        .sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""))
        .map((s) => s.location)
    )].slice(0, 4),
    [schedules]
  );

const save = async (body) => {
  const id = drawer.schedule?._id;

  const res = id
    ? await scheduleService.updateSchedule(id, body)
    : await scheduleService.createSchedule(body);

  setSchedules((list) =>
    id
      ? list.map((s) => (s._id === id ? res.data : s))
      : [...list, res.data]
  );

  const d = fromKey(res.data.date);

  setSelected(res.data.date);
  setMonth(new Date(d.getFullYear(), d.getMonth(), 1));
  setDrawer(null);

  setToast(id ? "Schedule updated" : "Schedule added");
};

 const remove = async (schedule) => {
  await scheduleService.deleteSchedule(schedule._id);

  setSchedules((list) =>
    list.filter((s) => s._id !== schedule._id)
  );

  setDeleting(null);
  setToast("Schedule deleted");
};

  if (!todayKey) return <main className="min-h-screen bg-slategray-soft" />;

  const disabled = loading || Boolean(loadError);

  // The header button uses the selected day, falling back to today if that day has passed.
  const addFromHeader = () => setDrawer({ date: selected >= todayKey ? selected : todayKey });

  return (
    <main className="min-h-screen bg-slategray-soft text-ink [color-scheme:light]">
      <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:py-8">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="rounded-full bg-ecstasy-soft px-3 py-1 text-xs font-semibold text-christine-dark">Provider dashboard</span>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight">My Schedule</h1>
            <p className="text-sm text-slategray">Pick a day on the calendar to mark when and where you are working.</p>
          </div>
          <button type="button" onClick={addFromHeader} disabled={disabled}
            className="flex items-center gap-2 rounded-xl bg-christine-dark px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-christine/25 transition hover:-translate-y-0.5 hover:bg-christine disabled:opacity-50">
            <Plus /> New schedule
          </button>
        </header>

        {loadError && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {loadError}
            <button type="button" onClick={load} className="rounded-lg bg-white px-3 py-1.5 font-semibold shadow-sm">Try again</button>
          </div>
        )}

        <StatsBar schedules={sorted} month={month} todayKey={todayKey} />

        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          <ScheduleCalendar
            month={month}
            onMonthChange={setMonth}
            selected={selected}
            onSelect={setSelected}
            onAdd={(date) => !disabled && setDrawer({ date })}
            byDate={byDate}
            todayKey={todayKey}
            loading={loading}
          />
          <DayPanel
            date={selected}
            items={byDate[selected] || []}
            isPast={selected < todayKey}
            disabled={disabled}
            onAdd={(date) => setDrawer({ date })}
            onEdit={(schedule) => setDrawer({ date: schedule.date, schedule })}
            onDelete={setDeleting}
          />
        </div>
      </div>

      {drawer && (
        <ScheduleDrawer
          {...drawer}
          schedules={sorted}
          todayKey={todayKey}
          recentLocations={recentLocations}
          onClose={() => setDrawer(null)}
          onSave={save}
        />
      )}
      {deleting && <ConfirmDelete schedule={deleting} onClose={() => setDeleting(null)} onConfirm={remove} />}

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center">
        {toast && <p className="rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white shadow-xl">{toast}</p>}
      </div>
    </main>
  );
}
