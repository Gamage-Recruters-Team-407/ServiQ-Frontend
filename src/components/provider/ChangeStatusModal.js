"use client";

import { useEffect, useRef, useState } from "react";
import { providerService, ApiError } from "@/services/providerService";

const OPTIONS = ["Active", "Inactive", "Suspended", "Restricted"];
const inputCls =
  "w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2.5 text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#F97316]";

export default function ChangeStatusModal({ provider, onClose, onDone }) {
  const options = OPTIONS.filter((s) => s !== provider.account_status);
  const [status, setStatus] = useState(options[0]);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const selectRef = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    selectRef.current?.focus();
    const onKey = (e) => { if (e.key === "Escape") closeRef.current(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (status !== "Active" && !reason.trim()) return setError("Enter a reason for this change.");
    setBusy(true);
    try {
      const updated = await providerService.changeProviderStatus(provider.id, { status, reason: reason.trim() || undefined });
      onDone(updated);
    } catch (err) {
      setError(err instanceof ApiError ? err.fieldErrors[0]?.message || err.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 p-4" onClick={onClose}>
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="status-modal-title"
        onClick={(e) => e.stopPropagation()}
        onSubmit={submit}
        className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl"
      >
        <h2 id="status-modal-title" className="text-lg font-bold text-[#0F172A]">Change status</h2>
        <p className="mb-4 text-sm text-[#64748B]">{provider.name} | Current: {provider.account_status}</p>

        {error && <p role="alert" className="mb-3 rounded-lg border border-[#DC2626] bg-[#FEF2F2] px-3 py-2 text-sm text-[#DC2626]">{error}</p>}

        <label htmlFor="new-status" className="mb-1.5 block text-xs font-semibold text-[#0F172A]">New status</label>
        <select id="new-status" ref={selectRef} value={status} onChange={(e) => setStatus(e.target.value)} className={inputCls}>
          {options.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        {status === "Active" && provider.verification_status !== "Verified" && (
          <p className="mt-1 text-xs text-[#B45309]">This provider is not verified yet, so activation will be refused.</p>
        )}

        <label htmlFor="status-reason" className="mb-1.5 mt-4 block text-xs font-semibold text-[#0F172A]">
          Reason {status === "Active" ? "(optional)" : "*"}
        </label>
        <textarea id="status-reason" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} className={inputCls} placeholder="Why is the status changing?" />

        <div className="mt-5 flex justify-end gap-3">
          <button type="button" onClick={onClose} className="rounded-lg border border-[#F97316] bg-white px-5 py-2 text-sm font-semibold text-[#0F172A] hover:bg-[#FFF7ED]">Cancel</button>
          <button type="submit" disabled={busy} className="rounded-lg bg-[#F97316] px-5 py-2 text-sm font-semibold text-[#0F172A] hover:bg-[#EA580C] disabled:opacity-60">
            {busy ? "Saving..." : "Confirm change"}
          </button>
        </div>
      </form>
    </div>
  );
}