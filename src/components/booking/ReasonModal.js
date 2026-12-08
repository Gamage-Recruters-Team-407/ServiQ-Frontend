"use client";

import { useEffect, useRef, useState } from "react";

// Popup that asks for a reason (min 3 characters).
// Render it only when needed: {open && <ReasonModal ... />}  -> the text box starts empty every time.
export default function ReasonModal({
  title,
  description,
  label = "Reason",
  placeholder = "Type your reason here",
  confirmLabel = "Confirm",
  loading = false,
  error = "",
  onConfirm,
  onClose,
}) {
  const [reason, setReason] = useState("");
  const [touched, setTouched] = useState(false);
  const textareaRef = useRef(null);

  const trimmed = reason.trim();
  const tooShort = trimmed.length < 3;

  // Focus the text box when the popup opens
  useEffect(() => {
    textareaRef.current?.focus();
  }, []);

  // Close with the Escape key (not while saving)
  useEffect(() => {
    function handleKey(event) {
      if (event.key === "Escape" && !loading) onClose();
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [loading, onClose]);

  function handleSubmit(event) {
    event.preventDefault();
    setTouched(true);
    if (tooShort || loading) return;
    onConfirm(trimmed);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 p-4"
      onClick={() => !loading && onClose()}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="reason-modal-title"
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
      >
        <h2 id="reason-modal-title" className="text-lg font-semibold text-[#0F172A]">
          {title}
        </h2>
        {description && <p className="mt-1 text-sm text-[#64748B]">{description}</p>}

        <label htmlFor="reason-text" className="mt-4 block text-sm font-medium text-[#0F172A]">
          {label} <span className="text-[#DC2626]">*</span>
        </label>
        <textarea
          id="reason-text"
          ref={textareaRef}
          rows={4}
          maxLength={500}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          onBlur={() => setTouched(true)}
          placeholder={placeholder}
          disabled={loading}
          className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#0F172A] focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-[#F97316]/20 disabled:bg-[#F8FAFC]"
        />
        <div className="mt-1 flex justify-between text-xs">
          <span className="text-[#DC2626]">{touched && tooShort ? "Please enter at least 3 characters." : ""}</span>
          <span className="text-[#64748B]">{reason.length}/500</span>
        </div>

        {error && (
          <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-[#DC2626]">
            {error}
          </p>
        )}

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="rounded-lg border border-[#E2E8F0] px-4 py-2 text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFC] disabled:opacity-50"
          >
            Go back
          </button>
          <button
            type="submit"
            disabled={loading}
            className="rounded-lg bg-[#DC2626] px-4 py-2 text-sm font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-60"
          >
            {loading ? "Please wait..." : confirmLabel}
          </button>
        </div>
      </form>
    </div>
  );
}