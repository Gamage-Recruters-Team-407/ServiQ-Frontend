"use client";

import { useState } from "react";
import Modal from "./Modal";
import { formatDate, timeLabel } from "@/utils/dateUtils";

export default function ConfirmDelete({ schedule, onClose, onConfirm }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const confirm = async () => {
    setBusy(true);
    setError("");
    try {
      await onConfirm(schedule);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <Modal onClose={onClose} label="Delete schedule" className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-3xl">
      <div className="p-6">
        <h2 className="text-lg font-bold">Delete this schedule?</h2>
        <p className="mt-2 text-sm text-slategray">
          {formatDate(schedule.date, { month: "long", day: "numeric" })}, {timeLabel(schedule)} at {schedule.location}.
          Customers will see this time as open again.
        </p>
        {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
        <div className="mt-5 flex gap-3">
          <button type="button" onClick={onClose} className="flex-1 rounded-xl border border-slategray-line py-2.5 text-sm font-semibold text-slategray">Keep it</button>
          <button type="button" onClick={confirm} disabled={busy} className="flex-1 rounded-xl bg-red-600 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50">
            {busy ? "Deleting…" : "Delete"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
