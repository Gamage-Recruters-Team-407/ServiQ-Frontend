
"use client";

import { CalendarDays, Clock, Pencil, Trash2 } from "lucide-react";

export default function AvailabilityCard({
  slot,
  onEdit,
  onDelete,
}) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm transition hover:shadow-md">

      <div className="flex items-start justify-between">

        <div>
          <div className="flex items-center gap-2 text-orange-600">
            <CalendarDays size={18} />
            <span className="text-sm font-semibold">
              {new Date(
                `${slot.date}T00:00:00`
              ).toLocaleDateString("en-GB", {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </span>
          </div>

          <div className="mt-4 flex items-center gap-2 text-gray-700">
            <Clock size={18} />
            <span className="font-medium">
              {slot.startTime} - {slot.endTime}
            </span>
          </div>

          {slot.note && (
            <p className="mt-3 text-sm text-gray-500">
              {slot.note}
            </p>
          )}
        </div>

        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${
            slot.isActive
              ? "bg-green-100 text-green-700"
              : "bg-gray-100 text-gray-600"
          }`}
        >
          {slot.isActive ? "Active" : "Inactive"}
        </span>

      </div>

      <div className="mt-5 flex justify-end gap-2 border-t pt-4">

        <button
          onClick={() => onEdit(slot)}
          className="flex items-center gap-2 rounded-lg bg-blue-50 px-3 py-2 text-sm font-medium text-blue-600 hover:bg-blue-100"
        >
          <Pencil size={15} />
          Edit
        </button>

        <button
          onClick={() => onDelete(slot._id)}
          className="flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-100"
        >
          <Trash2 size={15} />
          Delete
        </button>

      </div>
    </div>
  );
}
