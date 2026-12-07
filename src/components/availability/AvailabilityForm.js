
"use client";

import { useEffect, useState } from "react";
import { X, CalendarDays, Clock } from "lucide-react";

export default function AvailabilityForm({
  initialData,
  onSubmit,
  onClose,
  loading,
}) {
  const [form, setForm] = useState({
    date: "",
    startTime: "",
    endTime: "",
    note: "",
  });

  useEffect(() => {
    if (initialData) {
      setForm({
        date: initialData.date || "",
        startTime: initialData.startTime || "",
        endTime: initialData.endTime || "",
        note: initialData.note || "",
      });
    }
  }, [initialData]);

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    if (form.startTime >= form.endTime) {
      alert("End time must be later than start time.");
      return;
    }

    onSubmit(form);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">

        <div className="mb-6 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-gray-900">
              {initialData ? "Edit Availability" : "Add Availability"}
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Manage your available working hours.
            </p>
          </div>

          <button
            onClick={onClose}
            className="rounded-lg p-2 hover:bg-gray-100"
            type="button"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">

          <div>
            <label className="mb-2 block text-sm font-medium text-gray-700">
              Available Date
            </label>

            <div className="relative">
              <CalendarDays
                className="absolute left-3 top-3 text-gray-400"
                size={18}
              />

              <input
                type="date"
                name="date"
                value={form.date}
                onChange={handleChange}
                min={new Date().toLocaleDateString("en-CA", {
                  timeZone: "Asia/Colombo",
                })}
                required
                className="w-full rounded-xl border border-gray-300 py-3 pl-10 pr-3 outline-none focus:border-orange-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Start Time
              </label>

              <div className="relative">
                <Clock
                  className="absolute left-3 top-3 text-gray-400"
                  size={18}
                />

                <input
                  type="time"
                  name="startTime"
                  value={form.startTime}
                  onChange={handleChange}
                  required
                  className="w-full rounded-xl border border-gray-300 py-3 pl-10 pr-2 outline-none focus:border-orange-500"
                />
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                End Time
              </label>

              <div className="relative">
                <Clock
                  className="absolute left-3 top-3 text-gray-400"
                  size={18}
                />

                <input
                  type="time"
                  name="endTime"
                  value={form.endTime}
                  onChange={handleChange}
                  required
                  className="w-full rounded-xl border border-gray-300 py-3 pl-10 pr-2 outline-none focus:border-orange-500"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-gray-700">
              Note (Optional)
            </label>

            <textarea
              name="note"
              value={form.note}
              onChange={handleChange}
              maxLength={200}
              rows={3}
              placeholder="Example: Home visits only"
              className="w-full rounded-xl border border-gray-300 p-3 outline-none focus:border-orange-500"
            />
          </div>

          <div className="flex justify-end gap-3 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-gray-300 px-5 py-3 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={loading}
              className="rounded-xl bg-orange-600 px-6 py-3 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
            >
              {loading
                ? "Saving..."
                : initialData
                ? "Update Schedule"
                : "Save Availability"}
            </button>
          </div>

        </form>
      </div>
    </div>
  );
}
