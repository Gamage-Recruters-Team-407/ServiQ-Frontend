
"use client";

import { useState } from "react";
import DayTimeline from "./DayTimeline";
import Modal from "./Modal";
import { findClash, formatDate, timeLabel } from "@/utils/dateUtils";

export default function ScheduleDrawer({
  date,
  schedule,
  schedules,
  todayKey,
  recentLocations,
  onClose,
  onSave,
}) {
  const [form, setForm] = useState(() => ({
    date: schedule?.date || date,
    fullDay: schedule?.fullDay || false,
    startTime: schedule?.startTime || "",
    endTime: schedule?.endTime || "",
    location: schedule?.location || "",
    reason: schedule?.reason || "",
  }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const daySchedules = schedules.filter((item) => item.date === form.date);
  const draft = { ...form, _id: schedule?._id };
  const clash = findClash(daySchedules, draft, schedule?._id);
  const invalidTime = !form.fullDay && (
    !form.startTime ||
    !form.endTime ||
    form.startTime >= form.endTime
  );
  const invalidDate = !form.date || form.date < todayKey;
  const canSave = !busy && !invalidDate && !invalidTime && Boolean(form.location.trim()) && !clash;

  const update = (event) => {
    const { name, value, checked, type } = event.target;
    setForm((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
    }));
    setError("");
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!canSave) return;

    setBusy(true);
    setError("");
    try {
      await onSave({
        date: form.date,
        fullDay: form.fullDay,
        startTime: form.fullDay ? "" : form.startTime,
        endTime: form.fullDay ? "" : form.endTime,
        location: form.location.trim(),
        reason: form.reason.trim(),
      });
    } catch (err) {
      setError(err.message || "Unable to save this schedule.");
      setBusy(false);
    }
  };

  return (
    <Modal
      onClose={onClose}
      label={schedule ? "Edit schedule" : "Add schedule"}
      className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-3xl"
    >
      <form onSubmit={submit} className="space-y-5 p-6 bg-[#FFFFFF] text-[#0F172A]">
        <header className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-[#0F172A]">
              {schedule ? "Edit schedule" : "Add schedule"}
            </h2>
            <p className="mt-1 text-sm text-[#64748B]">
              {formatDate(form.date, { weekday: "long", month: "long", day: "numeric" })}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close"
            className="rounded-lg px-3 py-1 text-xl text-[#64748B] hover:bg-[#FFF7ED] hover:text-[#0F172A] disabled:opacity-50"
          >
            ×
          </button>
        </header>

        <label className="block text-sm font-medium text-[#0F172A]">
          Date
          <input
            type="date"
            name="date"
            value={form.date}
            min={todayKey}
            onChange={update}
            required
            className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] px-3 py-2.5 text-[#0F172A] outline-none focus:border-[#F97316] focus:ring-2 focus:ring-[#FFEDD5]"
          />
        </label>

        <label className="flex items-center gap-2 text-sm font-medium text-[#0F172A]">
          <input
            type="checkbox"
            name="fullDay"
            checked={form.fullDay}
            onChange={update}
            className="h-4 w-4 accent-[#F97316]"
          />
          Block the full day
        </label>

        {!form.fullDay && (
          <div className="grid grid-cols-2 gap-3">
            <label className="text-sm font-medium text-[#0F172A]">
              Start time
              <input
                type="time"
                name="startTime"
                value={form.startTime}
                onChange={update}
                required
                className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] px-3 py-2.5 text-[#0F172A] outline-none focus:border-[#F97316] focus:ring-2 focus:ring-[#FFEDD5]"
              />
            </label>
            <label className="text-sm font-medium text-[#0F172A]">
              End time
              <input
                type="time"
                name="endTime"
                value={form.endTime}
                onChange={update}
                required
                className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] px-3 py-2.5 text-[#0F172A] outline-none focus:border-[#F97316] focus:ring-2 focus:ring-[#FFEDD5]"
              />
            </label>
          </div>
        )}

        {invalidTime && (
          <p role="alert" className="text-sm text-[#DC2626]">
            Choose an end time later than the start time.
          </p>
        )}
        {invalidDate && (
          <p role="alert" className="text-sm text-[#DC2626]">
            Choose today or a future date.
          </p>
        )}
        {clash && (
          <p role="alert" className="text-sm text-[#DC2626]">
            This overlaps with an existing {timeLabel(clash)} schedule on this date.
          </p>
        )}

        <label className="block text-sm font-medium text-[#0F172A]">
          Location
          <input
            type="text"
            name="location"
            value={form.location}
            onChange={update}
            list="schedule-locations"
            maxLength={120}
            required
            className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] px-3 py-2.5 text-[#0F172A] outline-none focus:border-[#F97316] focus:ring-2 focus:ring-[#FFEDD5]"
          />
          <datalist id="schedule-locations">
            {recentLocations.map((location) => (
              <option key={location} value={location} />
            ))}
          </datalist>
        </label>

        <label className="block text-sm font-medium text-[#0F172A]">
          Note <span className="font-normal text-[#64748B]">(optional)</span>
          <textarea
            name="reason"
            value={form.reason}
            onChange={update}
            maxLength={200}
            rows={2}
            className="mt-1 w-full rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] px-3 py-2.5 text-[#0F172A] outline-none focus:border-[#F97316] focus:ring-2 focus:ring-[#FFEDD5]"
          />
        </label>

        <DayTimeline
          items={daySchedules.filter((item) => item._id !== schedule?._id)}
          draft={invalidTime || invalidDate ? null : draft}
          clash={Boolean(clash)}
        />

        {error && (
          <p role="alert" className="text-sm text-[#DC2626]">{error}</p>
        )}

        <div className="flex justify-end gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] px-4 py-2.5 text-sm font-semibold text-[#64748B] transition hover:bg-[#FFF7ED] disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!canSave}
            className="rounded-xl bg-[#F97316] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#EA580C] disabled:opacity-50"
          >
            {busy ? "Saving…" : schedule ? "Save changes" : "Add schedule"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
