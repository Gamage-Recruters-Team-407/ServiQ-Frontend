"use client";

import { useEffect, useRef, useState } from "react";
import { formatMoney } from "@/components/booking/bookingHelpers";
import { apiClient } from "@/services/api";
import { EARNINGS_STATUSES, PAYOUT_STATUSES } from "@/utils/constants";

const REPORTS = {
  payouts: { title: "Payouts", statuses: PAYOUT_STATUSES, status: "payout_status", amount: "payout_amount", date: "created_at", dateLabel: "Created" },
  earnings: { title: "Earnings", statuses: EARNINGS_STATUSES, status: "earnings_status", amount: "earnings_amount", date: "calculated_at", dateLabel: "Calculated" }
};
const EMPTY_FILTERS = { providerId: "", status: "", from: "", to: "" };
const INPUT = "rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A]";
const BUTTON = "rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm font-semibold text-[#9A3412] hover:bg-[#FFF7ED] disabled:opacity-50";
const DATE = new Intl.DateTimeFormat("en-LK", { timeZone: "Asia/Colombo", dateStyle: "medium", timeStyle: "short" });

function formatDate(value) {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? DATE.format(date) : "-";
}

function detailFields(record, kind) {
  if (kind === "payouts") {
    return [
      ["Method", record.payout_method],
      ["Initiated", formatDate(record.initiated_at)],
      ["Completed", formatDate(record.completed_at)]
    ];
  }
  return [
    ["Booking ID", record.booking_id],
    ["Transaction amount", formatMoney(record.transaction_amount, record.currency)],
    ["Commission", formatMoney(record.commission_amount, record.currency)],
    ["Adjustments", formatMoney(record.adjustment_amount, record.currency)],
    ["Linked payout ID", record.payout_id]
  ];
}

function FinanceDetails({ kind, id, onClose }) {
  const dialogRef = useRef(null);
  const [record, setRecord] = useState(null);
  const [error, setError] = useState("");
  const report = REPORTS[kind];

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog.open) dialog.showModal();
    let active = true;
    apiClient(`/admin/${kind}/${encodeURIComponent(id)}`)
      .then(({ data }) => { if (active) setRecord(data); })
      .catch((err) => { if (active) setError(err.message || "Unable to load details."); });
    return () => { active = false; };
  }, [kind, id]);

  const fields = record && [
    ["Reference", record.payout_reference || record._id],
    ["Provider", record.provider_id?.name],
    ["Provider ID", record.provider_id?.id],
    ["Status", record[report.status]],
    ["Amount", formatMoney(record[report.amount], record.currency)],
    [report.dateLabel, formatDate(record[report.date])],
    ...detailFields(record, kind)
  ];

  return (
    <dialog ref={dialogRef} onClose={onClose} aria-labelledby="provider-finance-detail" className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg overflow-auto rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xl backdrop:bg-[#0F172A]/50">
      <div className="flex items-center justify-between gap-3">
        <h2 id="provider-finance-detail" className="font-semibold text-[#0F172A]">{report.title} details</h2>
        <button type="button" className={BUTTON} onClick={() => dialogRef.current.close()}>Close</button>
      </div>
      {error && <p role="alert" className="mt-4 text-sm text-[#DC2626]">{error}</p>}
      {!record && !error && <p role="status" className="mt-4 text-sm text-[#64748B]">Loading details...</p>}
      {record && (
        <dl className="mt-4 grid gap-3 break-words text-sm sm:grid-cols-2">
          {fields.map(([label, value]) => (
            <div key={label}>
              <dt className="font-semibold text-[#0F172A]">{label}</dt>
              <dd className="text-[#64748B]">{value || "-"}</dd>
            </div>
          ))}
        </dl>
      )}
    </dialog>
  );
}

function FinanceReport({ kind }) {
  const report = REPORTS[kind];
  const [draft, setDraft] = useState(EMPTY_FILTERS);
  const [request, setRequest] = useState({ filters: EMPTY_FILTERS, page: 1 });
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [filterError, setFilterError] = useState("");
  const [selectedId, setSelectedId] = useState(null);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({ page: request.page, limit: 20 });
    for (const [field, value] of Object.entries(request.filters)) {
      if (value) params.set(field, value);
    }
    apiClient(`/admin/${kind}?${params}`)
      .then((response) => { if (active) setResult(response); })
      .catch((err) => { if (active) setError(err.message || "Unable to load records."); });
    return () => { active = false; };
  }, [kind, request]);

  function load(filters, page = 1) {
    setResult(null);
    setError("");
    setRequest({ filters, page });
  }

  function applyFilters(event) {
    event.preventDefault();
    const providerId = draft.providerId.trim();
    if (providerId && !/^[0-9a-f]{24}$/i.test(providerId)) {
      setFilterError("Enter a valid 24-character provider ID.");
      return;
    }
    if (draft.from && draft.to && draft.from > draft.to) {
      setFilterError("End date must be on or after the start date.");
      return;
    }
    setFilterError("");
    load({ ...draft, providerId });
  }

  const rows = result?.data ?? [];
  const pagination = result?.pagination;

  return (
    <section aria-label={report.title} className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-5">
      <form onSubmit={applyFilters} className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-sm">
          Provider ID
          <input className={INPUT} maxLength={24} value={draft.providerId} onChange={(event) => setDraft({ ...draft, providerId: event.target.value })} />
        </label>
        <label className="grid gap-1 text-sm">
          Status
          <select className={INPUT} value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value })}>
            <option value="">All statuses</option>
            {Object.values(report.statuses).map((status) => <option key={status}>{status}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          {report.dateLabel} from
          <input type="date" className={INPUT} value={draft.from} onChange={(event) => setDraft({ ...draft, from: event.target.value })} />
        </label>
        <label className="grid gap-1 text-sm">
          {report.dateLabel} to
          <input type="date" className={INPUT} value={draft.to} onChange={(event) => setDraft({ ...draft, to: event.target.value })} />
        </label>
        <button type="submit" className="rounded-lg bg-[#F97316] px-3 py-2 text-sm font-semibold text-[#0F172A] hover:bg-[#FB923C]">Apply filters</button>
        <button type="button" className={BUTTON} onClick={() => { setDraft(EMPTY_FILTERS); setFilterError(""); load(EMPTY_FILTERS); }}>Reset</button>
      </form>
      {filterError && <p role="alert" className="text-sm text-[#DC2626]">{filterError}</p>}
      {error && (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className="text-sm text-[#DC2626]">{error}</p>
          <button type="button" className={BUTTON} onClick={() => load(request.filters, request.page)}>Retry</button>
        </div>
      )}
      {!result && !error && <p role="status" className="text-sm text-[#64748B]">Loading {kind}...</p>}
      {result && !rows.length && <p className="text-sm text-[#64748B]">No {kind} records match these filters.</p>}
      {rows.length > 0 && (
        <div className="overflow-x-auto">
          <table className="min-w-full whitespace-nowrap text-left text-sm">
            <thead className="bg-[#FFF7ED] text-[#0F172A]">
              <tr>
                {["Reference", "Provider", "Amount", "Status", report.dateLabel, "Details"].map((label) => (
                  <th key={label} scope="col" className="px-3 py-2">{label}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {rows.map((row) => (
                <tr key={row._id}>
                  <td className="px-3 py-3 font-medium">{row.payout_reference || row._id}</td>
                  <td className="px-3 py-3">
                    {row.provider_id?.name || "Provider"}
                    <span className="block text-xs text-[#64748B]">{row.provider_id?.id}</span>
                  </td>
                  <td className="px-3 py-3">{formatMoney(row[report.amount], row.currency)}</td>
                  <td className="px-3 py-3"><span className="rounded-full bg-[#FFF7ED] px-2.5 py-1 text-xs font-semibold text-[#9A3412]">{row[report.status]}</span></td>
                  <td className="px-3 py-3">{formatDate(row[report.date])}</td>
                  <td className="px-3 py-3"><button type="button" className={BUTTON} onClick={() => setSelectedId(row._id)} aria-label={`View ${row.payout_reference || row._id}`}>View</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pagination && (
        <nav aria-label="Report pages" className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <span className="text-[#64748B]">Page {pagination.page} of {pagination.totalPages} ? {pagination.total} records</span>
          <div className="flex gap-2">
            <button type="button" className={BUTTON} disabled={pagination.page <= 1} onClick={() => load(request.filters, pagination.page - 1)}>Previous</button>
            <button type="button" className={BUTTON} disabled={pagination.page >= pagination.totalPages} onClick={() => load(request.filters, pagination.page + 1)}>Next</button>
          </div>
        </nav>
      )}
      {selectedId && <FinanceDetails kind={kind} key={selectedId} id={selectedId} onClose={() => setSelectedId(null)} />}
    </section>
  );
}

export default function AdminPayoutsPage() {
  const [kind, setKind] = useState("payouts");
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-[#0F172A]">Provider <span className="text-[#EA580C]">Earnings &amp; Payouts</span></h1>
      <nav aria-label="Provider finance reports" className="flex gap-2">
        {Object.entries(REPORTS).map(([key, report]) => (
          <button key={key} type="button" aria-pressed={key === kind} className={`${BUTTON} ${key === kind ? "border-[#FDBA74] bg-[#FFF7ED]" : "bg-white"}`} onClick={() => setKind(key)}>
            {report.title}
          </button>
        ))}
      </nav>
      <FinanceReport key={kind} kind={kind} />
    </div>
  );
}
