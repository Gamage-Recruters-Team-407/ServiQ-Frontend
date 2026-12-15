/*
 * BookingProgress  (Dev7 - Booking Management)
 * --------------------------------------------
 * Horizontal progress line for a booking:
 *   Requested -> Accepted -> Confirmed -> In Progress -> Completed
 *
 * - Steps already reached get an orange tick and their date (from status_history).
 * - The current step gets a "Current" label.
 * - Rejected / Cancelled / Disputed: the line stops at the last reached step
 *   and a red (or amber) end step shows what happened.
 *
 * Used by the Customer, Provider and Admin Booking Details pages.
 * Props:
 *   status      - booking.booking_status ("Accepted", "IN_PROGRESS", ...)
 *   history     - booking.status_history (array, may be empty)
 *   requestedAt - booking.requested_at (date for the "Requested" step)
 */

import { Check, X } from "lucide-react";
import { formatDateTime } from "./bookingHelpers";

// The normal path of a booking, in order
const STEPS = [
  { key: "REQUESTED", label: "Requested" },
  { key: "ACCEPTED", label: "Accepted" },
  { key: "CONFIRMED", label: "Confirmed" },
  { key: "IN_PROGRESS", label: "In Progress" },
  { key: "COMPLETED", label: "Completed" },
];

// Statuses that end the normal path early
const END_STATES = {
  REJECTED: { label: "Rejected", tone: "red" },
  CANCELLED: { label: "Cancelled", tone: "red" },
  DISPUTED: { label: "Disputed", tone: "amber" },
};

// "In Progress" / "in_progress" / "IN_PROGRESS" -> "IN_PROGRESS"
function toKey(value) {
  return String(value || "").trim().toUpperCase().replace(/\s+/g, "_");
}

// status_history field names may differ, so accept a few (same as the details pages)
function historyStatus(item) {
  return item?.status || item?.to_status || item?.to || "";
}
function historyTime(item) {
  return item?.changed_at || item?.created_at || item?.at || null;
}

export default function BookingProgress({ status, history = [], requestedAt }) {
  const statusKey = toKey(status);
  const endState = END_STATES[statusKey];

  // First time each status appears in the history -> its date
  const dates = {};
  [...history]
    .sort((a, b) => new Date(historyTime(a)) - new Date(historyTime(b)))
    .forEach((item) => {
      const key = toKey(historyStatus(item));
      if (key && !dates[key]) dates[key] = historyTime(item);
    });
  if (!dates.REQUESTED && requestedAt) dates.REQUESTED = requestedAt;

  // How far along the normal path the booking got (index in STEPS)
  let reached = STEPS.findIndex((step) => step.key === statusKey);
  if (reached === -1) {
    // End state (or unknown): use the furthest normal step seen in the history
    reached = 0;
    STEPS.forEach((step, index) => {
      if (dates[step.key]) reached = Math.max(reached, index);
    });
  }

  // When the booking ended early, show only the steps it reached, then the end step
  const steps = endState ? STEPS.slice(0, reached + 1) : STEPS;

  return (
    <div className="overflow-x-auto pb-1">
      <ol className="flex min-w-[560px] items-start">
        {steps.map((step, index) => {
          const done = index < reached || (index === reached && (endState || statusKey === "COMPLETED"));
          const current = !endState && index === reached && statusKey !== "COMPLETED";
          const isLast = index === steps.length - 1 && !endState;
          return (
            <li key={step.key} className="relative flex-1">
              {/* Line to the next step (orange when this step is passed) */}
              {!isLast && (
                <span
                  aria-hidden="true"
                  className={`absolute left-[14px] right-0 top-[13px] h-0.5 ${
                    index < reached || (endState && index === reached) ? "bg-[#F97316]" : "bg-[#E2E8F0]"
                  }`}
                />
              )}
              <div className="relative flex flex-col items-start gap-1.5 pr-3">
                {/* Dot: tick (done), filled ring (current) or empty ring (upcoming) */}
                <span
                  className={`grid h-7 w-7 place-items-center rounded-full border-2 ${
                    done
                      ? "border-[#F97316] bg-[#F97316] text-white"
                      : current
                        ? "border-[#F97316] bg-white ring-4 ring-[#F97316]/15"
                        : "border-[#CBD5E1] bg-white"
                  }`}
                >
                  {done ? (
                    <Check aria-hidden="true" className="h-4 w-4" />
                  ) : current ? (
                    <span className="h-2.5 w-2.5 rounded-full bg-[#F97316]" />
                  ) : null}
                </span>
                {current && (
                  <span className="rounded-full bg-[#F97316] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                    Current
                  </span>
                )}
                <p className={`text-sm font-semibold ${done || current ? "text-[#0F172A]" : "text-[#94A3B8]"}`}>
                  {step.label}
                </p>
                <p className="text-xs text-[#64748B]">
                  {dates[step.key] ? formatDateTime(dates[step.key]) : done || current ? "" : "Upcoming"}
                </p>
              </div>
            </li>
          );
        })}

        {/* End step for Rejected / Cancelled / Disputed */}
        {endState && (
          <li className="relative flex-1">
            <div className="relative flex flex-col items-start gap-1.5 pr-3">
              <span
                className={`grid h-7 w-7 place-items-center rounded-full border-2 text-white ${
                  endState.tone === "red" ? "border-[#DC2626] bg-[#DC2626]" : "border-[#D97706] bg-[#D97706]"
                }`}
              >
                <X aria-hidden="true" className="h-4 w-4" />
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white ${
                  endState.tone === "red" ? "bg-[#DC2626]" : "bg-[#D97706]"
                }`}
              >
                Current
              </span>
              <p className="text-sm font-semibold text-[#0F172A]">{endState.label}</p>
              <p className="text-xs text-[#64748B]">{dates[statusKey] ? formatDateTime(dates[statusKey]) : ""}</p>
            </div>
          </li>
        )}
      </ol>
    </div>
  );
}
