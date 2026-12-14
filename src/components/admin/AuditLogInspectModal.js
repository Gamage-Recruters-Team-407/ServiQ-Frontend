"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Check, ChevronDown, ChevronRight, Copy, X } from "lucide-react";
import { getAuditResourceCode } from "@/utils/adminResourceCode";

const OUTCOME_BADGE = {
  SUCCESS: "bg-[#DCFCE7] text-[#15803D]",
  FAILURE: "bg-[#FEE2E2] text-[#DC2626]",
  DENIED: "bg-[#FEF3C7] text-[#B45309]"
};

const STATUS_VALUE_BADGE = {
  Active: "border border-[#BBF7D0] bg-[#DCFCE7] text-[#15803D]",
  Verified: "border border-[#BBF7D0] bg-[#DCFCE7] text-[#15803D]",
  Approved: "border border-[#BBF7D0] bg-[#DCFCE7] text-[#15803D]",
  Successful: "border border-[#BBF7D0] bg-[#DCFCE7] text-[#15803D]",
  Completed: "border border-[#BBF7D0] bg-[#DCFCE7] text-[#15803D]",
  Inactive: "border border-[#E2E8F0] bg-[#F1F5F9] text-[#64748B]",
  Archived: "border border-[#E2E8F0] bg-[#F1F5F9] text-[#64748B]",
  Restricted: "border border-[#FDE68A] bg-[#FEF3C7] text-[#B45309]",
  Pending: "border border-[#FDE68A] bg-[#FEF3C7] text-[#B45309]",
  "Pending Verification": "border border-[#FDE68A] bg-[#FEF3C7] text-[#B45309]",
  "Under Review": "border border-[#FDE68A] bg-[#FEF3C7] text-[#B45309]",
  Suspended: "border border-[#FECACA] bg-[#FEE2E2] text-[#DC2626]",
  Rejected: "border border-[#FECACA] bg-[#FEE2E2] text-[#DC2626]",
  Failed: "border border-[#FECACA] bg-[#FEE2E2] text-[#DC2626]",
  Cancelled: "border border-[#FECACA] bg-[#FEE2E2] text-[#DC2626]"
};

function formatDateTime(dateVal) {
  if (!dateVal) return "Not available";
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return String(dateVal);
  return d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });
}

function formatFieldLabel(key = "") {
  return String(key)
    .replace(/\./g, " · ")
    .replace(/_/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function flattenStateObject(obj, prefix = "") {
  if (obj === null || obj === undefined) return {};
  if (typeof obj !== "object" || Array.isArray(obj)) {
    return { [prefix || "value"]: obj };
  }
  const result = {};
  for (const [key, val] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (val !== null && typeof val === "object" && !Array.isArray(val) && !(val instanceof Date)) {
      const nested = flattenStateObject(val, path);
      if (Object.keys(nested).length > 0) {
        Object.assign(result, nested);
      } else {
        result[path] = val;
      }
    } else {
      result[path] = val;
    }
  }
  return result;
}

function buildStateDiffRows(previousState, newState) {
  const prevFlat = flattenStateObject(previousState);
  const newFlat = flattenStateObject(newState);
  const keys = Array.from(new Set([...Object.keys(prevFlat), ...Object.keys(newFlat)])).filter(
    (key) => key !== "reason" && !key.endsWith(".reason")
  );

  return keys.map((key) => {
    const prevVal = prevFlat[key];
    const nextVal = newFlat[key];
    const changed = JSON.stringify(prevVal) !== JSON.stringify(nextVal);
    return {
      key,
      label: formatFieldLabel(key),
      previousValue: prevVal,
      newValue: nextVal,
      changed
    };
  });
}

function formatJsonBlock(value) {
  if (value === null || value === undefined) return "Not available";
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

function renderFieldValue(key, value) {
  if (value === null || value === undefined || value === "") {
    return <span className="italic text-[#94A3B8]">Not available</span>;
  }

  const isStatusKey = /status$/i.test(key.split(".").pop() || "");
  if (isStatusKey && typeof value === "string") {
    const badgeClass = STATUS_VALUE_BADGE[value] || "bg-[#F1F5F9] text-[#0F172A]";
    return (
      <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${badgeClass}`}>
        {value}
      </span>
    );
  }

  if (typeof value === "boolean") {
    return <span className="font-medium text-[#0F172A]">{value ? "Yes" : "No"}</span>;
  }

  if (typeof value === "object") {
    return (
      <span className="break-all font-mono text-xs text-[#0F172A]">
        {JSON.stringify(value)}
      </span>
    );
  }

  return <span className="break-words text-[#0F172A]">{String(value)}</span>;
}

function CopyButton({ value, label }) {
  const [copied, setCopied] = useState(false);

  if (!value) return null;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(String(value));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Ignore clipboard permission failures gracefully
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={`Copy ${label}`}
      title={`Copy ${label}`}
      className="inline-flex shrink-0 items-center gap-1 rounded border border-[#E2E8F0] bg-white px-1.5 py-0.5 text-[11px] font-medium text-[#64748B] hover:border-[#FDBA74] hover:text-[#EA580C]"
    >
      {copied ? (
        <>
          <Check className="h-3 w-3 text-[#15803D]" />
          <span className="text-[#15803D]">Copied</span>
        </>
      ) : (
        <>
          <Copy className="h-3 w-3" />
          <span>Copy</span>
        </>
      )}
    </button>
  );
}

export default function AuditLogInspectModal({ log, onClose }) {
  const [showTechnicalDetails, setShowTechnicalDetails] = useState(false);
  const [showRawJson, setShowRawJson] = useState(false);

  useEffect(() => {
    if (!log) return undefined;
    function handleKeyDown(e) {
      if (e.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [log, onClose]);

  const diffRows = useMemo(
    () => (log ? buildStateDiffRows(log.previous_state, log.new_state) : []),
    [log]
  );

  if (!log) return null;

  const outcomeClass = OUTCOME_BADGE[log.outcome] || "bg-[#F1F5F9] text-[#64748B]";
  const actorId = log.actor?.id ? String(log.actor.id) : null;
  const administrativeReason =
    log.reason ||
    (log.new_state && typeof log.new_state === "object" ? log.new_state.reason : null) ||
    (log.previous_state && typeof log.previous_state === "object" ? log.previous_state.reason : null) ||
    null;
  const resourceCode = getAuditResourceCode(log);
  const displayedResourceId = resourceCode || log.resource_id;
  const resourceText = log.resource_type
    ? `${log.resource_type}${displayedResourceId ? ` (${displayedResourceId})` : ""}`
    : "Not available";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="audit-inspect-modal-title"
    >
      <div
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Fixed Header */}
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#E2E8F0] bg-white px-6 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-block rounded-full bg-[#FFEDD5] px-2.5 py-0.5 text-xs font-semibold text-[#EA580C]">
                {log.event_type}
              </span>
              <span
                className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  log.is_routine_read || log.classification === "Routine AI Operation"
                    ? "bg-[#F1F5F9] text-[#64748B]"
                    : "border border-[#FDBA74] bg-[#FFF7ED] text-[#F97316]"
                }`}
              >
                {log.classification || (log.is_routine_read ? "Routine Read" : "Significant Event")}
              </span>
              <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${outcomeClass}`}>
                {log.outcome}
              </span>
            </div>
            <h2 id="audit-inspect-modal-title" className="mt-2 text-lg font-bold text-[#0F172A]">
              {log.description}
            </h2>
            <p className="mt-0.5 break-all font-mono text-xs text-[#64748B]">{log.action}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-lg p-1.5 text-[#64748B] hover:bg-[#FFF7ED] hover:text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#F97316]"
            aria-label="Close inspect modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5 [scrollbar-width:thin] [scrollbar-color:#CBD5E1_transparent]">
          {administrativeReason && (
            <div className="rounded-xl border border-[#FDBA74] bg-[#FFF7ED] p-3.5 text-xs">
              <p className="font-semibold uppercase tracking-wide text-[#EA580C]">
                Administrative Reason
              </p>
              <p className="mt-1 text-sm text-[#0F172A]">{administrativeReason}</p>
            </div>
          )}

          {/* Core Summary Grid */}
          <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
            <div className="min-w-0 rounded-xl border border-[#E2E8F0] bg-[#FFF7ED]/50 p-3">
              <span className="font-semibold text-[#64748B]">Actor</span>
              <p className="mt-1 font-medium text-[#0F172A]">
                {log.actor?.name || "System"} ({log.actor?.role || log.actor_role || "Not available"})
              </p>
              {log.actor?.email && (
                <p className="mt-0.5 break-all text-[#64748B]">{log.actor.email}</p>
              )}
            </div>

            <div className="min-w-0 rounded-xl border border-[#E2E8F0] bg-[#FFF7ED]/50 p-3">
              <span className="font-semibold text-[#64748B]">Timestamp</span>
              <p className="mt-1 font-medium text-[#0F172A]">{formatDateTime(log.logged_at)}</p>
            </div>

            <div className="min-w-0 rounded-xl border border-[#E2E8F0] bg-[#FFF7ED]/50 p-3 sm:col-span-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[#64748B]">Affected Resource</span>
                {log.resource_id && <CopyButton value={log.resource_id} label="Resource ID" />}
              </div>
              <p className="mt-1 break-all font-medium text-[#0F172A]">{resourceText}</p>
              {resourceCode && (
                <p className="mt-1 break-all font-mono text-[#64748B]">{log.resource_id}</p>
              )}
            </div>
          </div>

          {/* Human-Readable Field-by-Field State Comparison */}
          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#64748B]">
              State Changes
            </h3>
            {diffRows.length === 0 ? (
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-xs text-[#64748B]">
                No state change snapshot was recorded for this event.
              </div>
            ) : (
              <div className="overflow-hidden rounded-xl border border-[#E2E8F0]">
                <div className="hidden grid-cols-12 border-b border-[#E2E8F0] bg-[#FFF7ED] px-4 py-2 text-[11px] font-semibold uppercase tracking-wide text-[#64748B] sm:grid">
                  <div className="col-span-4">Field</div>
                  <div className="col-span-8 grid grid-cols-[1fr_24px_1fr] items-center gap-2">
                    <span>Previous Value</span>
                    <span className="sr-only">Transition</span>
                    <span>New Value</span>
                  </div>
                </div>
                <div className="divide-y divide-[#E2E8F0]">
                  {diffRows.map((row) => (
                    <div
                      key={row.key}
                      className={`grid grid-cols-1 gap-2.5 px-4 py-3 text-xs sm:grid-cols-12 sm:items-center ${
                        row.changed ? "bg-[#FFF7ED]/60" : "bg-white"
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-2 sm:col-span-4">
                        <span className="font-semibold text-[#0F172A]">{row.label}</span>
                        {row.changed && (
                          <span className="inline-block rounded bg-[#FFEDD5] px-1.5 py-0.5 text-[10px] font-semibold text-[#EA580C]">
                            Changed
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:col-span-8">
                        <div className="min-w-0">
                          <span className="mb-0.5 block text-[10px] font-semibold uppercase tracking-wide text-[#64748B] sm:hidden">
                            Previous
                          </span>
                          {renderFieldValue(row.key, row.previousValue)}
                        </div>
                        <ArrowRight
                          className={`h-3.5 w-3.5 shrink-0 ${
                            row.changed ? "text-[#F97316]" : "text-[#CBD5E1]"
                          }`}
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <span className="mb-0.5 block text-[10px] font-semibold uppercase tracking-wide text-[#64748B] sm:hidden">
                            New
                          </span>
                          {renderFieldValue(row.key, row.newValue)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Collapsible Technical Details */}
          <div className="rounded-xl border border-[#E2E8F0] bg-white">
            <button
              type="button"
              onClick={() => setShowTechnicalDetails((v) => !v)}
              aria-expanded={showTechnicalDetails}
              className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-[#0F172A] hover:bg-[#FFF7ED]/60"
            >
              <span>Technical Details</span>
              {showTechnicalDetails ? (
                <ChevronDown className="h-4 w-4 text-[#64748B]" />
              ) : (
                <ChevronRight className="h-4 w-4 text-[#64748B]" />
              )}
            </button>
            {showTechnicalDetails && (
              <div className="grid grid-cols-1 gap-3 border-t border-[#E2E8F0] p-4 text-xs sm:grid-cols-2">
                <div className="min-w-0 rounded-lg bg-[#F8FAFC] p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#64748B]">Actor ID</span>
                    <CopyButton value={actorId} label="Actor ID" />
                  </div>
                  <p className="mt-1 break-all font-mono text-[#0F172A]">
                    {actorId || "Not available"}
                  </p>
                </div>

                <div className="min-w-0 rounded-lg bg-[#F8FAFC] p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#64748B]">Audit Record ID</span>
                    <CopyButton value={log._id} label="Audit Record ID" />
                  </div>
                  <p className="mt-1 break-all font-mono text-[#0F172A]">
                    {log._id || "Not available"}
                  </p>
                </div>

                <div className="min-w-0 rounded-lg bg-[#F8FAFC] p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#64748B]">Correlation Reference</span>
                    <CopyButton value={log.correlation_reference} label="Correlation Reference" />
                  </div>
                  <p className="mt-1 break-all font-mono text-[#0F172A]">
                    {log.correlation_reference || "Not available"}
                  </p>
                </div>

                <div className="min-w-0 rounded-lg bg-[#F8FAFC] p-2.5">
                  <span className="font-semibold text-[#64748B]">Source Component</span>
                  <p className="mt-1 break-words text-[#0F172A]">
                    {log.source_component || "Not available"}
                  </p>
                </div>

                <div className="min-w-0 rounded-lg bg-[#F8FAFC] p-2.5">
                  <span className="font-semibold text-[#64748B]">IP Address</span>
                  <p className="mt-1 break-all font-mono text-[#0F172A]">
                    {log.ip_address || "Not available"}
                  </p>
                </div>

                <div className="min-w-0 rounded-lg bg-[#F8FAFC] p-2.5">
                  <span className="font-semibold text-[#64748B]">Error Reference</span>
                  <p className="mt-1 break-all font-mono text-[#0F172A]">
                    {log.error_reference || "Not available"}
                  </p>
                </div>

                <div className="min-w-0 rounded-lg bg-[#F8FAFC] p-2.5 sm:col-span-2">
                  <span className="font-semibold text-[#64748B]">User Agent</span>
                  <p className="mt-1 break-all font-mono text-[#0F172A]">
                    {log.user_agent || "Not available"}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Collapsible Sanitized Raw JSON */}
          <div className="rounded-xl border border-[#E2E8F0] bg-white">
            <button
              type="button"
              onClick={() => setShowRawJson((v) => !v)}
              aria-expanded={showRawJson}
              className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-[#0F172A] hover:bg-[#FFF7ED]/60"
            >
              <span>View Raw JSON</span>
              {showRawJson ? (
                <ChevronDown className="h-4 w-4 text-[#64748B]" />
              ) : (
                <ChevronRight className="h-4 w-4 text-[#64748B]" />
              )}
            </button>
            {showRawJson && (
              <div className="grid grid-cols-1 gap-4 border-t border-[#E2E8F0] p-4 md:grid-cols-2">
                <div>
                  <h4 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                    Previous State (Sanitized)
                  </h4>
                  <pre className="max-h-52 overflow-auto rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 font-mono text-xs text-[#0F172A] [scrollbar-width:thin]">
                    {formatJsonBlock(log.previous_state)}
                  </pre>
                </div>
                <div>
                  <h4 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                    New State (Sanitized)
                  </h4>
                  <pre className="max-h-52 overflow-auto rounded-lg border border-[#FDBA74] bg-[#FFF7ED]/50 p-3 font-mono text-xs text-[#0F172A] [scrollbar-width:thin]">
                    {formatJsonBlock(log.new_state)}
                  </pre>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Fixed Footer */}
        <div className="flex shrink-0 justify-end border-t border-[#E2E8F0] bg-[#FFF7ED]/30 px-6 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-[#F97316] px-4 py-2 text-sm font-medium text-white hover:bg-[#EA580C] focus:outline-none focus:ring-2 focus:ring-[#F97316]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
