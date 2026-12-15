"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Search,
  RefreshCw,
  Download,
  Eye,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Ban,
  ChevronLeft,
  ChevronRight,
  RotateCcw
} from "lucide-react";
import { adminService } from "@/services/adminService";
import AuditLogInspectModal from "@/components/admin/AuditLogInspectModal";
import { getAuditResourceCode } from "@/utils/adminResourceCode";

const EVENT_TYPE_OPTIONS = [
  "Authentication and Security",
  "Application",
  "Administrative Audit",
  "Transaction",
  "Integration and Notification",
  "AI Operational",
  "Performance and Availability"
];
const PAYOUT_FILTER = "payouts";

const OUTCOME_BADGE = {
  SUCCESS: { pill: "bg-[#DCFCE7] text-[#15803D]", dot: "bg-[#15803D]" },
  FAILURE: { pill: "bg-[#FEE2E2] text-[#DC2626]", dot: "bg-[#DC2626]" },
  DENIED: { pill: "bg-[#FFEDD5] text-[#B45309]", dot: "bg-[#B45309]" }
};

const DATE_PRESET_OPTIONS = [
  { value: "7d", label: "Last 7 Days" },
  { value: "today", label: "Today" },
  { value: "30d", label: "Last 30 Days" },
  { value: "all", label: "All Time" },
  { value: "custom", label: "Custom Range" }
];

function toDateInputValue(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getDateRangeForPreset(preset) {
  const now = new Date();
  const todayStr = toDateInputValue(now);

  if (preset === "today") {
    return { startDate: todayStr, endDate: todayStr };
  }
  if (preset === "7d") {
    const start = new Date(now);
    start.setDate(start.getDate() - 7);
    return { startDate: toDateInputValue(start), endDate: todayStr };
  }
  if (preset === "30d") {
    const start = new Date(now);
    start.setDate(start.getDate() - 30);
    return { startDate: toDateInputValue(start), endDate: todayStr };
  }
  return { startDate: "", endDate: "" };
}

function formatDateTime(dateVal) {
  if (!dateVal) return "—";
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

function escapeCsvCell(value) {
  const raw = String(value ?? "");
  const str = /^[\t\r\n]|^\s*[=+@-]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export default function AdminAuditLogsPage() {
  return (
    <Suspense fallback={<p role="status" className="text-sm text-[#64748B]">Loading audit logs...</p>}>
      <AuditLogsFromUrl />
    </Suspense>
  );
}

function AuditLogsFromUrl() {
  const payoutId = useSearchParams().get("payoutId");
  const payoutSearch = /^[0-9a-f]{24}$/i.test(payoutId || "") ? payoutId.toLowerCase() : "";
  return <AuditLogsContent key={payoutSearch} payoutSearch={payoutSearch} />;
}

function AuditLogsContent({ payoutSearch }) {
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 20, totalPages: 1 });
  const [summary, setSummary] = useState({ total: 0, successCount: 0, failureCount: 0, deniedCount: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const initialDatePreset = payoutSearch ? "all" : "7d";
  const initialRange = getDateRangeForPreset(initialDatePreset);
  const [searchInput, setSearchInput] = useState(payoutSearch);
  const [search, setSearch] = useState(payoutSearch);
  const [actorIdInput, setActorIdInput] = useState("");
  const [actorId, setActorId] = useState("");
  const [resourceTypeInput, setResourceTypeInput] = useState("");
  const [resourceType, setResourceType] = useState("");
  const [eventType, setEventType] = useState(payoutSearch ? PAYOUT_FILTER : "");
  const [outcome, setOutcome] = useState("");
  const [classification, setClassification] = useState(payoutSearch ? "all" : "significant");
  const [datePreset, setDatePreset] = useState(initialDatePreset);
  const [startDate, setStartDate] = useState(initialRange.startDate);
  const [endDate, setEndDate] = useState(initialRange.endDate);
  const [page, setPage] = useState(1);

  const [selectedLog, setSelectedLog] = useState(null);
  const requestVersion = useRef(0);

  const loadAuditLogs = useCallback(async () => {
    const version = ++requestVersion.current;
    setLoading(true);
    setError("");
    try {
      const params = { page, limit: 20, sortOrder: "desc" };
      if (search.trim()) params.search = search.trim();
      if (actorId) params.actor_id = actorId;
      if (eventType === PAYOUT_FILTER) {
        params.resource_type = "Payout";
      } else {
        if (resourceType) params.resource_type = resourceType;
        if (eventType) params.event_type = eventType;
      }
      if (outcome) params.outcome = outcome;
      if (classification && classification !== "all") params.classification = classification;
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;

      const res = await adminService.getAuditLogs(params);
      if (version !== requestVersion.current) return;
      setLogs(Array.isArray(res?.data) ? res.data : []);
      if (res?.pagination) setPagination(res.pagination);
      if (res?.summary) setSummary(res.summary);
    } catch (err) {
      if (version !== requestVersion.current) return;
      setError(err.message || "Failed to load audit logs.");
      setLogs([]);
    } finally {
      if (version === requestVersion.current) setLoading(false);
    }
  }, [page, search, actorId, resourceType, eventType, outcome, classification, startDate, endDate]);

  useEffect(() => {
    const timer = setTimeout(loadAuditLogs, 0);
    return () => {
      clearTimeout(timer);
      requestVersion.current += 1;
    };
  }, [loadAuditLogs]);

  function handleSearchSubmit(e) {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
    setActorId(actorIdInput.trim());
    if (eventType !== PAYOUT_FILTER) setResourceType(resourceTypeInput.trim());
  }

  function handleDatePresetChange(nextPreset) {
    setDatePreset(nextPreset);
    setPage(1);
    if (nextPreset === "custom") return;
    const range = getDateRangeForPreset(nextPreset);
    setStartDate(range.startDate);
    setEndDate(range.endDate);
  }

  function handleResetFilters() {
    const defaultRange = getDateRangeForPreset("7d");
    setSearchInput("");
    setSearch("");
    setActorIdInput("");
    setActorId("");
    setResourceTypeInput("");
    setResourceType("");
    setEventType("");
    setOutcome("");
    setClassification("significant");
    setDatePreset("7d");
    setStartDate(defaultRange.startDate);
    setEndDate(defaultRange.endDate);
    setPage(1);
  }

  function handleExportCsv() {
    if (!logs.length) return;
    const headers = [
      "Timestamp",
      "Classification",
      "Event Type",
      "Description",
      "Technical Action",
      "Actor Name",
      "Actor Email",
      "Actor ID",
      "Actor Role",
      "Resource Type",
      "Resource ID",
      "Outcome",
      "Reason",
      "Correlation Reference",
      "IP Address"
    ];
    const rows = logs.map((log) => [
      formatDateTime(log.logged_at),
      log.classification || (log.is_routine_read ? "Routine Read" : "Significant Event"),
      log.event_type,
      log.description,
      log.action,
      log.actor?.name || "System",
      log.actor?.email || "",
      log.actor?.id || "",
      log.actor?.role || log.actor_role || "",
      log.resource_type,
      log.resource_id || "",
      log.outcome,
      log.reason || "",
      log.correlation_reference || "",
      log.ip_address || ""
    ]);
    const csvContent = [headers, ...rows]
      .map((row) => row.map(escapeCsvCell).join(","))
      .join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `serviq-audit-logs-page-${pagination.page}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const hasActiveFilters = Boolean(
    search || actorIdInput || actorId || resourceTypeInput || resourceType || eventType || outcome || classification !== "significant" || datePreset !== "7d"
  );

  return (
    <div className="space-y-6 pb-16">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#FFEDD5] text-[#F97316]">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <h1 className="text-2xl font-bold text-[#0F172A]">
              System Activity &amp; Audit Logs
            </h1>
          </div>
          <p className="mt-1 text-sm text-[#64748B]">
            Review account changes, security events, and transaction activity.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadAuditLogs}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2 text-sm font-medium text-[#0F172A] transition hover:bg-[#FFF7ED] disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 text-[#F97316] ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={loading || logs.length === 0}
            className="inline-flex items-center gap-2 rounded-lg bg-[#F97316] px-3.5 py-2 text-sm font-medium text-white transition hover:bg-[#EA580C] disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-[#64748B]">Matching Events</p>
          <p className="mt-1 text-2xl font-bold text-[#0F172A]">{summary.total}</p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium uppercase tracking-wide text-[#64748B]">Success</p>
            <CheckCircle2 className="h-4 w-4 text-[#15803D]" />
          </div>
          <p className="mt-1 text-2xl font-bold text-[#15803D]">{summary.successCount}</p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium uppercase tracking-wide text-[#64748B]">Failure</p>
            <AlertTriangle className="h-4 w-4 text-[#DC2626]" />
          </div>
          <p className="mt-1 text-2xl font-bold text-[#DC2626]">{summary.failureCount}</p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium uppercase tracking-wide text-[#64748B]">Denied</p>
            <Ban className="h-4 w-4 text-[#B45309]" />
          </div>
          <p className="mt-1 text-2xl font-bold text-[#B45309]">{summary.deniedCount}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-4">
        <form onSubmit={handleSearchSubmit} className="flex flex-col gap-3 lg:flex-row lg:items-end">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <input
              type="text"
              aria-label="Search audit logs"
              maxLength={100}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search actor name/email/ID, correlation ref, action, resource ID..."
              className="w-full rounded-lg border border-[#E2E8F0] bg-white py-2 pl-9 pr-3 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:border-[#F97316] focus:outline-none"
            />
          </div>
          <label className="grid gap-1 text-xs font-medium text-[#64748B]">
            Actor ID
            <input
              value={actorIdInput}
              onChange={(e) => setActorIdInput(e.target.value)}
              pattern="[A-Fa-f0-9]{24}"
              title="Enter the actor's 24-character ID"
              maxLength={24}
              className="rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#0F172A]"
            />
          </label>
          <label className="grid gap-1 text-xs font-medium text-[#64748B]">
            Resource type
            <input
              value={eventType === PAYOUT_FILTER ? "Payout" : resourceTypeInput}
              disabled={eventType === PAYOUT_FILTER}
              onChange={(e) => setResourceTypeInput(e.target.value)}
              placeholder="e.g. Service"
              maxLength={60}
              className="rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#0F172A]"
            />
          </label>
          <button
            type="submit"
            className="rounded-lg bg-[#F97316] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#EA580C]"
          >
            Apply filters
          </button>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#FFF7ED] px-3.5 py-2 text-sm font-medium text-[#EA580C] transition hover:bg-[#FFEDD5]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          )}
        </form>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div>
            <label htmlFor="audit-event-type" className="mb-1 block text-xs font-medium text-[#64748B]">
              Event Type
            </label>
            <select
              id="audit-event-type"
              value={eventType}
              onChange={(e) => {
                setEventType(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#F97316] focus:outline-none"
            >
              <option value="">All Event Types</option>
              <option value={PAYOUT_FILTER}>Payouts</option>
              {EVENT_TYPE_OPTIONS.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="audit-outcome" className="mb-1 block text-xs font-medium text-[#64748B]">
              Outcome
            </label>
            <select
              id="audit-outcome"
              value={outcome}
              onChange={(e) => {
                setOutcome(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#F97316] focus:outline-none"
            >
              <option value="">All Outcomes</option>
              <option value="SUCCESS">SUCCESS</option>
              <option value="FAILURE">FAILURE</option>
              <option value="DENIED">DENIED</option>
            </select>
          </div>

          <div>
            <label htmlFor="audit-classification" className="mb-1 block text-xs font-medium text-[#64748B]">
              Classification
            </label>
            <select
              id="audit-classification"
              value={classification}
              onChange={(e) => {
                setClassification(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#F97316] focus:outline-none"
            >
              <option value="significant">Significant Events Only</option>
              <option value="all">All Events</option>
              <option value="routine">Routine Reads Only</option>
            </select>
          </div>

          <div>
            <label htmlFor="audit-date-preset" className="mb-1 block text-xs font-medium text-[#64748B]">
              Date Range
            </label>
            <select
              id="audit-date-preset"
              value={datePreset}
              onChange={(e) => handleDatePresetChange(e.target.value)}
              className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#F97316] focus:outline-none"
            >
              {DATE_PRESET_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="audit-start-date" className="mb-1 block text-xs font-medium text-[#64748B]">
              Start Date
            </label>
            <input
              id="audit-start-date"
              type="date"
              value={startDate}
              onChange={(e) => {
                setDatePreset("custom");
                setStartDate(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#F97316] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="audit-end-date" className="mb-1 block text-xs font-medium text-[#64748B]">
              End Date
            </label>
            <input
              id="audit-end-date"
              type="date"
              value={endDate}
              onChange={(e) => {
                setDatePreset("custom");
                setEndDate(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#F97316] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-sm text-[#DC2626]">
          {error}
        </div>
      )}

      {/* Audit Logs Table */}
      <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-[#E2E8F0] text-left text-sm">
            <thead className="bg-[#FFF7ED] text-xs font-semibold uppercase tracking-wide text-[#64748B]">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Activity &amp; Action</th>
                <th className="px-4 py-3">Event Type</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Resource</th>
                <th className="px-4 py-3">Outcome</th>
                <th className="px-4 py-3 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-[#64748B]">
                    Loading audit logs...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-[#64748B]">
                    No audit log entries match the selected filters.
                  </td>
                </tr>
              ) : (
                logs.map((log) => {
                  const badge = OUTCOME_BADGE[log.outcome] || {
                    pill: "bg-[#F1F5F9] text-[#64748B]",
                    dot: "bg-[#64748B]"
                  };
                  const isRoutine = log.is_routine_read || log.classification === "Routine AI Operation";
                  return (
                    <tr key={log._id} className="hover:bg-[#FFF7ED]/50">
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-[#64748B]">
                        {formatDateTime(log.logged_at)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-medium text-[#0F172A]">{log.description}</p>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              isRoutine
                                ? "bg-[#F1F5F9] text-[#64748B]"
                                : "bg-[#FFEDD5] text-[#EA580C]"
                            }`}
                          >
                            {log.classification || (log.is_routine_read ? "Routine Read" : "Significant Event")}
                          </span>
                        </div>
                        <p className="mt-0.5 font-mono text-xs text-[#64748B]">{log.action}</p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-[#0F172A]">
                        {log.event_type}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-[#0F172A]">{log.actor?.name || "System"}</p>
                        <p className="text-xs text-[#64748B]">
                          {log.actor?.role || log.actor_role || "—"}
                          {log.actor?.email ? ` · ${log.actor.email}` : ""}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-xs font-medium text-[#0F172A]">{log.resource_type}</p>
                        {log.resource_id && (
                          <p className="font-mono text-xs text-[#64748B]">{getAuditResourceCode(log) || log.resource_id}</p>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${badge.pill}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${badge.dot}`} />
                          {log.outcome}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedLog(log)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] px-2.5 py-1.5 text-xs font-medium text-[#0F172A] transition hover:border-[#FDBA74] hover:bg-[#FFF7ED] hover:text-[#EA580C]"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Inspect
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex flex-col items-center justify-between gap-3 border-t border-[#E2E8F0] bg-[#FFF7ED]/40 px-4 py-3 sm:flex-row">
          <p className="text-xs text-[#64748B]">
            Showing page <span className="font-semibold text-[#0F172A]">{pagination.page}</span> of{" "}
            <span className="font-semibold text-[#0F172A]">{pagination.totalPages}</span> (
            {pagination.total} total records)
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={pagination.page <= 1 || loading}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-[#FFF7ED] disabled:opacity-50"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Previous
            </button>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              disabled={pagination.page >= pagination.totalPages || loading}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-[#FFF7ED] disabled:opacity-50"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Audit Log Inspect Modal */}
      <AuditLogInspectModal log={selectedLog} onClose={() => setSelectedLog(null)} />
    </div>
  );
}
