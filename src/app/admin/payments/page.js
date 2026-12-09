"use client";

import { useEffect, useRef, useState } from "react";
import { formatMoney } from "@/components/booking/bookingHelpers";
import { apiClient } from "@/services/api";

const EMPTY_FILTERS = { search: "", status: "", from: "", to: "" };
const INPUT = "rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A]";
const BUTTON = "rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm font-semibold text-[#9A3412] hover:bg-[#FFF7ED] disabled:opacity-50";
const STATUS_STYLES = {
  "Pending Verification": "bg-[#FFEDD5] text-[#9A3412]",
  Confirmed: "bg-[#DCFCE7] text-[#166534]",
  Failed: "bg-[#FEE2E2] text-[#991B1B]"
};
const TRANSACTION_DATE = new Intl.DateTimeFormat("en-LK", {
  timeZone: "Asia/Colombo", dateStyle: "medium", timeStyle: "short"
});

function formatDate(value) {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? TRANSACTION_DATE.format(date) : "-";
}

function TransactionStatus({ status }) {
  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_STYLES[status] || "bg-slate-100 text-slate-700"}`}>{status || "Unknown"}</span>;
}

function TransactionDetails({ id, onClose }) {
  const dialogRef = useRef(null);
  const [transaction, setTransaction] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog.open) dialog.showModal();

    let active = true;
    apiClient(`/admin/payments/${encodeURIComponent(id)}`)
      .then(({ data }) => { if (active) setTransaction(data); })
      .catch((err) => { if (active) setError(err.message || "Unable to load transaction details."); });
    return () => { active = false; };
  }, [id]);

  const details = transaction && [
    ["Reference", transaction.transaction_reference],
    ["Service", transaction.service_name],
    ["Category", transaction.service_category],
    ["Provider", transaction.provider_name],
    ["Amount", formatMoney(transaction.amount, transaction.currency)],
    ["Created", formatDate(transaction.created_at)],
    ["Confirmed", formatDate(transaction.confirmed_at)],
    ["Booking reference", "Unavailable"]
  ];

  return (
    <dialog ref={dialogRef} onClose={onClose} aria-labelledby="payment-details-title" className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xl backdrop:bg-[#0F172A]/50">
      <div className="flex items-center justify-between gap-3">
        <h2 id="payment-details-title" className="font-semibold text-[#0F172A]">Transaction details</h2>
        <button type="button" className={BUTTON} onClick={() => dialogRef.current.close()}>Close</button>
      </div>
      {error && <p role="alert" className="mt-4 text-sm text-[#DC2626]">{error}</p>}
      {!transaction && !error && <p role="status" className="mt-4 text-sm text-[#64748B]">Loading details...</p>}
      {transaction && (
        <>
          <div className="my-4"><TransactionStatus status={transaction.status} /></div>
          <dl className="grid gap-3 break-words text-sm sm:grid-cols-2">
            {details.map(([label, value]) => (
              <div key={label}>
                <dt className="font-semibold text-[#0F172A]">{label}</dt>
                <dd className="text-[#64748B]">{value || "-"}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
    </dialog>
  );
}

export default function AdminPaymentsPage() {
  const [draft, setDraft] = useState(EMPTY_FILTERS);
  const [request, setRequest] = useState({ filters: EMPTY_FILTERS, page: 1 });
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [filterError, setFilterError] = useState("");
  const [selectedId, setSelectedId] = useState(null);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({ page: request.page, limit: 20 });
    for (const [key, value] of Object.entries(request.filters)) {
      if (value) params.set(key, value);
    }
    apiClient(`/admin/payments?${params}`)
      .then((response) => { if (active) setResult(response); })
      .catch((err) => { if (active) setError(err.message || "Unable to load payment transactions."); });
    return () => { active = false; };
  }, [request]);

  function load(filters, page = 1) {
    setResult(null);
    setError("");
    setRequest({ filters, page });
  }

  function applyFilters(event) {
    event.preventDefault();
    if (draft.from && draft.to && draft.from > draft.to) {
      setFilterError("End date must be on or after the start date.");
      return;
    }
    setFilterError("");
    load({ ...draft, search: draft.search.trim() });
  }

  const transactions = result?.data ?? [];
  const pagination = result?.pagination;

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold text-[#0F172A]">Payment <span className="text-[#EA580C]">Monitoring</span></h1>
        <p className="mt-1 text-sm text-[#64748B]">Review checkout transactions and their recorded verification status.</p>
      </header>
      <section aria-label="Checkout transactions" className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-5">
        <form onSubmit={applyFilters} className="flex flex-wrap items-end gap-3">
          <label className="grid gap-1 text-sm">
            Search
            <input type="search" maxLength={100} placeholder="Reference, service or provider" className={INPUT} value={draft.search} onChange={(e) => setDraft({ ...draft, search: e.target.value })} />
          </label>
          <label className="grid gap-1 text-sm">
            Status
            <select className={INPUT} value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value })}>
              <option value="">All statuses</option>
              {Object.keys(STATUS_STYLES).map((status) => <option key={status}>{status}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm">
            Created from
            <input type="date" className={INPUT} value={draft.from} onChange={(e) => setDraft({ ...draft, from: e.target.value })} />
          </label>
          <label className="grid gap-1 text-sm">
            Created to
            <input type="date" className={INPUT} value={draft.to} onChange={(e) => setDraft({ ...draft, to: e.target.value })} />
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
        {!result && !error && <p role="status" className="text-sm text-[#64748B]">Loading transactions...</p>}
        {result && transactions.length === 0 && <p className="text-sm text-[#64748B]">No transactions match these filters.</p>}
        {transactions.length > 0 && (
          <div className="overflow-x-auto">
            <table className="min-w-full whitespace-nowrap text-left text-sm">
              <thead className="bg-[#FFF7ED] text-[#0F172A]">
                <tr>
                  {["Reference", "Service", "Provider", "Amount", "Created", "Status", "Details"].map((label) => (
                    <th key={label} scope="col" className="px-3 py-2">{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {transactions.map((transaction) => (
                  <tr key={transaction._id}>
                    <td className="px-3 py-3 font-medium">{transaction.transaction_reference}</td>
                    <td className="px-3 py-3">{transaction.service_name}</td>
                    <td className="px-3 py-3">{transaction.provider_name}</td>
                    <td className="px-3 py-3">{formatMoney(transaction.amount, transaction.currency)}</td>
                    <td className="px-3 py-3">{formatDate(transaction.created_at)}</td>
                    <td className="px-3 py-3"><TransactionStatus status={transaction.status} /></td>
                    <td className="px-3 py-3">
                      <button type="button" className={BUTTON} onClick={() => setSelectedId(transaction._id)} aria-label={`View ${transaction.transaction_reference}`}>View</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {pagination && (
          <nav aria-label="Transaction pages" className="flex flex-wrap items-center justify-between gap-3 text-sm">
            <span className="text-[#64748B]">Page {pagination.page} of {pagination.totalPages} ? {pagination.total} transactions</span>
            <div className="flex gap-2">
              <button type="button" className={BUTTON} disabled={pagination.page <= 1} onClick={() => load(request.filters, pagination.page - 1)}>Previous</button>
              <button type="button" className={BUTTON} disabled={pagination.page >= pagination.totalPages} onClick={() => load(request.filters, pagination.page + 1)}>Next</button>
            </div>
          </nav>
        )}
      </section>
      {selectedId && <TransactionDetails key={selectedId} id={selectedId} onClose={() => setSelectedId(null)} />}
    </div>
  );
}
