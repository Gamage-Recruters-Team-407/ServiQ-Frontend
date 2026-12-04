"use client";

import { useState, useEffect } from "react";
import { X, Info } from "lucide-react";

const CUSTOMER_STATUS_OPTIONS = [
  {
    value: "Active",
    label: "Active",
    dot: "bg-[#15803D]",
    description: "Can sign in and create bookings."
  },
  {
    value: "Inactive",
    label: "Inactive",
    dot: "bg-[#64748B]",
    description: "Account is dormant; customer can reactivate."
  },
  {
    value: "Restricted",
    label: "Restricted",
    dot: "bg-[#B45309]",
    description: "Can sign in but cannot create new bookings."
  },
  {
    value: "Suspended",
    label: "Suspended",
    dot: "bg-[#DC2626]",
    description: "Blocked from signing in and booking."
  }
];

const PROVIDER_STATUS_OPTIONS = [
  {
    value: "Active",
    label: "Active",
    dot: "bg-[#15803D]",
    description: "Visible in search and can receive bookings."
  },
  {
    value: "Inactive",
    label: "Inactive",
    dot: "bg-[#64748B]",
    description: "Hidden from search; provider can reactivate."
  },
  {
    value: "Restricted",
    label: "Restricted",
    dot: "bg-[#B45309]",
    description: "Can sign in but receives no new bookings."
  },
  {
    value: "Suspended",
    label: "Suspended",
    dot: "bg-[#DC2626]",
    description: "Blocked from signing in and from search."
  }
];

const STATUS_BADGE = {
  Active: { pill: "bg-[#DCFCE7] text-[#15803D]", dot: "bg-[#15803D]" },
  Inactive: { pill: "bg-[#F1F5F9] text-[#64748B]", dot: "bg-[#64748B]" },
  Restricted: { pill: "bg-[#FFEDD5] text-[#B45309]", dot: "bg-[#B45309]" },
  Suspended: { pill: "bg-[#FEE2E2] text-[#DC2626]", dot: "bg-[#DC2626]" },
  Pending: { pill: "bg-[#FFEDD5] text-[#EA580C]", dot: "bg-[#F97316]" },
  "Pending Verification": { pill: "bg-[#FFEDD5] text-[#EA580C]", dot: "bg-[#F97316]" }
};

export default function ChangeStatusModal({
  isOpen,
  user,
  entityType = "customer",
  onClose,
  onConfirm,
  submitting = false
}) {
  const [selectedStatus, setSelectedStatus] = useState("Suspended");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [notifyEmail, setNotifyEmail] = useState(true);
  const [upcomingBookingsAction, setUpcomingBookingsAction] = useState(
    "Keep and let provider complete them"
  );
  const [error, setError] = useState("");

  useEffect(() => {
    if (isOpen && user) {
      setSelectedStatus(user.status === "Suspended" ? "Active" : "Suspended");
      setReason("");
      setNotes("");
      setNotifyEmail(true);
      setUpcomingBookingsAction("Keep and let provider complete them");
      setError("");
    }
  }, [isOpen, user]);

  if (!isOpen || !user) return null;

  const isProvider = entityType === "provider";
  const entityLabel = isProvider ? "provider" : "customer";
  const statusOptions = isProvider ? PROVIDER_STATUS_OPTIONS : CUSTOMER_STATUS_OPTIONS;
  const currentBadge = STATUS_BADGE[user.status] || STATUS_BADGE.Active;
  const targetBadge = STATUS_BADGE[selectedStatus] || STATUS_BADGE.Suspended;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmedReason = reason.trim();
    if (trimmedReason.length < 3) {
      setError("Reason is required (at least 3 characters).");
      return;
    }
    setError("");
    const fullReason = notes.trim()
      ? `${trimmedReason} — ${notes.trim()}`
      : trimmedReason;
    await onConfirm({
      userId: user.userId || user.id,
      status: selectedStatus,
      reason: fullReason,
      notifyEmail,
      upcomingBookingsAction: isProvider ? upcomingBookingsAction : undefined
    });
  };

  const actionButtonLabel =
    selectedStatus === "Suspended"
      ? `Suspend ${entityLabel}`
      : selectedStatus === "Restricted"
      ? `Restrict ${entityLabel}`
      : selectedStatus === "Inactive"
      ? `Deactivate ${entityLabel}`
      : `Activate ${entityLabel}`;

  const isDestructive = selectedStatus === "Suspended";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg bg-white border border-[#E2E8F0] rounded-2xl shadow-xl overflow-hidden max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2E8F0]">
          <h2 className="text-lg font-bold text-[#0F172A]">
            {isProvider ? "Change provider status" : "Change customer status"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-lg border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A] hover:bg-[#FFF7ED] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Summary & transition */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-[#FFF7ED] border border-[#FFEDD5]">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-9 h-9 rounded-full bg-[#FFEDD5] text-[#EA580C] text-xs font-bold flex items-center justify-center shrink-0">
                {user.initials}
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#0F172A] truncate">{user.name}</p>
                <p className="text-xs text-[#64748B] truncate">
                  {isProvider
                    ? `${user.code} · ${user.category} · ${user.type}`
                    : `${user.code} · ${user.email}`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs font-semibold">
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full ${currentBadge.pill}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${currentBadge.dot}`} />
                {user.status}
              </span>
              <span className="text-[#64748B]">→</span>
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full ${targetBadge.pill}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${targetBadge.dot}`} />
                {selectedStatus}
              </span>
            </div>
          </div>

          {/* Select new status */}
          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-2">
              Select new status
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {statusOptions.map((opt) => {
                const isCurrent = user.status === opt.value;
                const isSelected = selectedStatus === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={isCurrent}
                    onClick={() => setSelectedStatus(opt.value)}
                    className={`text-left p-3 rounded-xl border transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                      isSelected
                        ? "bg-[#FFF7ED] border-[#F97316] ring-1 ring-[#F97316]"
                        : "bg-white border-[#E2E8F0] hover:border-[#FDBA74]"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${opt.dot}`} />
                      <span className="text-sm font-semibold text-[#0F172A]">
                        {opt.label} {isCurrent ? "(current)" : ""}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#64748B] leading-snug">
                      {opt.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Reason (required) */}
          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
              Reason <span className="text-[#64748B] font-normal">(required)</span>
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Policy violation"
              className="w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#F97316]"
            />
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
              Notes <span className="text-[#64748B] font-normal">(recorded in the audit trail)</span>
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add details for this change..."
              className="w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#F97316] resize-none"
            />
          </div>

          {/* Email notification checkbox */}
          <label className="flex items-center gap-2.5 text-sm text-[#0F172A] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={notifyEmail}
              onChange={(e) => setNotifyEmail(e.target.checked)}
              className="w-4 h-4 accent-[#F97316] rounded"
            />
            Notify the {entityLabel} by email about this change
          </label>

          {/* Upcoming bookings (provider only) */}
          {isProvider && (
            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                Upcoming bookings{" "}
                <span className="text-[#64748B] font-normal">
                  ({user.upcomingBookings ?? 4} affected)
                </span>
              </label>
              <select
                value={upcomingBookingsAction}
                onChange={(e) => setUpcomingBookingsAction(e.target.value)}
                className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:outline-none focus:border-[#F97316]"
              >
                <option value="Keep and let provider complete them">
                  Keep and let provider complete them
                </option>
                <option value="Cancel and notify affected customers">
                  Cancel and notify affected customers
                </option>
              </select>
            </div>
          )}

          {/* Info notice */}
          <div className="flex items-start gap-2.5 p-3 rounded-xl bg-[#FFF7ED] border border-[#FDBA74] text-xs text-[#9A3412]">
            <Info className="w-4 h-4 text-[#F97316] shrink-0 mt-0.5" />
            <span>
              {isProvider
                ? selectedStatus === "Suspended"
                  ? "The provider is removed from search results and cannot log in. Earnings and payouts are preserved."
                  : "Provider earnings, payouts, and historical bookings are always preserved."
                : selectedStatus === "Suspended"
                ? "The customer will be signed out and cannot log in. Existing bookings and financial records are preserved."
                : "Existing bookings and financial records are always preserved in the marketplace audit trail."}
            </span>
          </div>

          {error && (
            <p className="text-xs font-medium text-[#DC2626]">{error}</p>
          )}

          {/* Footer */}
          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#E2E8F0]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-[#E2E8F0] bg-white hover:bg-[#FFF7ED] text-sm font-semibold text-[#0F172A] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`px-4 py-2 rounded-xl text-sm font-semibold text-white cursor-pointer disabled:opacity-60 transition-colors ${
                isDestructive
                  ? "bg-[#DC2626] hover:bg-[#B91C1C]"
                  : "bg-[#F97316] hover:bg-[#EA580C]"
              }`}
            >
              {submitting ? "Updating..." : actionButtonLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
