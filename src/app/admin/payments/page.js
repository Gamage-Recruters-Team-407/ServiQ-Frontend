"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, CalendarDays, CheckCircle2, Clock, CreditCard, Download, Eye, RefreshCw, Search } from "lucide-react";
import StatCard from "@/components/admin/StatCard";
import { apiClient } from "@/services/api";

const EMPTY_FILTERS = { search: "", status: "", category: "", from: "", to: "" };
const PAGE_SIZE = 10;
const INPUT = "rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A]";
const BUTTON = "rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm font-semibold text-[#9A3412] hover:bg-[#FFF7ED] disabled:opacity-50";
const PRIMARY_BUTTON = "rounded-xl bg-[#F97316] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#EA580C] disabled:opacity-50";
const STATUS_STYLES = {
  "Pending Verification": "bg-[#FFEDD5] text-[#9A3412]",
  Confirmed: "bg-[#DCFCE7] text-[#166534]",
  Failed: "bg-[#FEE2E2] text-[#991B1B]"
};
const TRANSACTION_DATE = new Intl.DateTimeFormat("en-LK", {
  timeZone: "Asia/Colombo", dateStyle: "medium", timeStyle: "short"
});
const COLOMBO_DATE = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Colombo", year: "numeric", month: "2-digit", day: "2-digit"
});
const SUMMARY_CARDS = [
  { title: "Total payments", icon: CreditCard, tone: "neutral" },
  { title: "Confirmed payments", status: "Confirmed", icon: CheckCircle2, tone: "positive" },
  { title: "Pending verification", status: "Pending Verification", icon: Clock, tone: "warning" },
  { title: "Failed payments", status: "Failed", icon: AlertCircle, tone: "danger" }
];

function formatMoney(amount, currency = "LKR") {
  return `${currency} ${amount.toLocaleString("en-LK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function exportCsv(transactions, page) {
  const rows = [
    ["Payment ID", "Customer", "Service", "Category", "Provider", "Amount", "Currency", "Status", "Created"],
    ...transactions.map((row) => [
      row.transaction_reference, row.customer_name, row.service_name, row.service_category,
      row.provider_name, row.amount, row.currency, row.status, row.created_at
    ])
  ];
  const csv = rows.map((row) => row.map((value) => {
    const cell = String(value ?? "");
    const safe = typeof value === "string" && (/^[\s]*[=+@-]/.test(cell) || /^[\t\r\n]/.test(cell)) ? `'${cell}` : cell;
    return `"${safe.replaceAll('"', '""')}"`;
  }).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `serviq-payments-page-${page}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function PaymentSummary({ groups }) {
  const currencies = [...new Set((groups ?? []).map(({ currency }) => currency))];
  return (
    <section aria-label="Payment summary" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {SUMMARY_CARDS.map(({ title, status, icon, tone }) => {
        const totals = new Map(currencies.map((currency) => [currency, 0]));
        let count = 0;
        for (const group of groups ?? []) {
          if (status && group.status !== status) continue;
          totals.set(group.currency, totals.get(group.currency) + group.amount);
          count += group.count;
        }
        const entries = totals.size ? [...totals] : [["LKR", 0]];
        return (
          <StatCard key={title} title={title} icon={icon} changeTone={tone}
            value={groups ? entries.map(([currency, amount]) => <span key={currency} className="block break-words">{formatMoney(amount, currency)}</span>) : "—"}
            change={groups ? `${count.toLocaleString()} ${count === 1 ? "transaction" : "transactions"}` : undefined}
          />
        );
      })}
    </section>
  );
}

function formatDate(value) {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? TRANSACTION_DATE.format(date) : "-";
}

function TransactionStatus({ status }) {
  return <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_STYLES[status] || "bg-slate-100 text-slate-700"}`}><span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />{status || "Unknown"}</span>;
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
    ["Customer", transaction.customer_name],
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
    const params = new URLSearchParams({ page: request.page, limit: PAGE_SIZE });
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
  const firstRow = pagination ? (pagination.page - 1) * pagination.limit + 1 : 0;
  const today = COLOMBO_DATE.format(new Date());
  const thisMonth = { from: `${today.slice(0, 7)}-01`, to: today };
  const { from, to } = request.filters;
  const datePreset = !from && !to ? "all" : from === thisMonth.from && to === thisMonth.to ? "month" : "custom";

  function changeDatePreset(preset) {
    const dates = preset === "month" ? thisMonth : { from: "", to: "" };
    setDraft((current) => ({ ...current, ...dates }));
    setFilterError("");
    load({ ...request.filters, ...dates });
  }

  return (
    <div className="space-y-5 pb-16">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">Payment Monitoring</h1>
          <p className="mt-1 text-sm text-[#64748B]">Review checkout payments and their verification status.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="inline-flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-3 text-[#475569]">
            <CalendarDays aria-hidden="true" className="h-4 w-4" />
            <select aria-label="Payment date range" className="bg-white py-2 text-sm font-semibold" value={datePreset} onChange={(event) => changeDatePreset(event.target.value)}>
              <option value="all">All time</option>
              <option value="month">This month</option>
              {datePreset === "custom" && <option value="custom" disabled>Custom range</option>}
            </select>
          </label>
          <button type="button" className={`${BUTTON} inline-flex items-center gap-2`} onClick={() => load(request.filters, request.page)}>
            <RefreshCw aria-hidden="true" className="h-4 w-4" /> Refresh
          </button>
          <button type="button" className={`${PRIMARY_BUTTON} inline-flex items-center gap-2`} disabled={!transactions.length} onClick={() => exportCsv(transactions, pagination.page)}>
            <Download aria-hidden="true" className="h-4 w-4" /> Export page CSV
          </button>
        </div>
      </header>
      <PaymentSummary groups={result?.summary} />
      <section aria-label="Payment filters" className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
        <form onSubmit={applyFilters} className="flex flex-wrap items-end gap-3 text-[#475569]">
          <label className="grid min-w-52 flex-1 gap-1 text-sm">
            Search
            <span className="relative">
              <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
              <input type="search" maxLength={100} placeholder="Reference, customer, service or provider" className={`${INPUT} w-full pl-9`} value={draft.search} onChange={(e) => setDraft({ ...draft, search: e.target.value })} />
            </span>
          </label>
          <label className="grid min-w-0 gap-1 text-sm">
            Category
            <select className={`${INPUT} max-w-full sm:max-w-48`} value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })}>
              <option value="">All categories</option>
              {[...new Set([...(result?.categories ?? []), ...(draft.category ? [draft.category] : [])])].map((name) => <option key={name}>{name}</option>)}
            </select>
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
          <button type="submit" className={PRIMARY_BUTTON}>Apply filters</button>
          <button type="button" className={BUTTON} onClick={() => { setDraft(EMPTY_FILTERS); setFilterError(""); load(EMPTY_FILTERS); }}>Reset</button>
        </form>
        {filterError && <p role="alert" className="mt-2 text-sm text-[#DC2626]">{filterError}</p>}
      </section>
      <section aria-labelledby="payment-transactions-title" className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm sm:p-5">
        <h2 id="payment-transactions-title" className="border-l-2 border-[#F97316] pl-2 text-base font-semibold text-[#0F172A]">Payment transactions</h2>
        {error && (
          <div className="flex flex-wrap items-center gap-3">
            <p role="alert" className="text-sm text-[#DC2626]">{error}</p>
            <button type="button" className={BUTTON} onClick={() => load(request.filters, request.page)}>Retry</button>
          </div>
        )}
        {!result && !error && <p role="status" className="text-sm text-[#64748B]">Loading transactions...</p>}
        {result && transactions.length === 0 && <p className="text-sm text-[#64748B]">No transactions match these filters.</p>}
        {transactions.length > 0 && (
          <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
            <table className="min-w-full text-left text-sm">
              <thead className="whitespace-nowrap bg-[#FFF7ED] text-xs text-[#475569]">
                <tr>
                  {["Payment ID", "Customer", "Service booked", "Provider", "Amount", "Status", "Action"].map((label) => (
                    <th key={label} scope="col" className="px-3 py-2">{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {transactions.map((transaction) => (
                  <tr key={transaction._id} className="text-[#0F172A] hover:bg-[#F8FAFC]">
                    <td className="whitespace-nowrap px-3 py-3 font-semibold"><span className="block">{transaction.transaction_reference}</span><span className="text-xs font-normal text-[#64748B]">{formatDate(transaction.created_at)}</span></td>
                    <td className="min-w-28 px-3 py-3">{transaction.customer_name || "—"}</td>
                    <td className="min-w-32 px-3 py-3"><span className="block font-medium">{transaction.service_name}</span>{transaction.service_category && <span className="text-xs text-[#64748B]">{transaction.service_category}</span>}</td>
                    <td className="min-w-28 px-3 py-3"><span className="block">{transaction.provider_name}</span>{transaction.provider_city && <span className="text-xs text-[#64748B]">{transaction.provider_city}</span>}</td>
                    <td className="whitespace-nowrap px-3 py-3 font-semibold tabular-nums">{formatMoney(transaction.amount, transaction.currency)}</td>
                    <td className="px-3 py-3"><TransactionStatus status={transaction.status} /></td>
                    <td className="px-3 py-3">
                      <button type="button" className={`${BUTTON} inline-flex items-center gap-1.5 whitespace-nowrap`} onClick={() => setSelectedId(transaction._id)} aria-label={`View ${transaction.transaction_reference}`}><Eye aria-hidden="true" className="h-3.5 w-3.5" /> View details</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {pagination && (
          <nav aria-label="Transaction pages" className="flex flex-wrap items-center justify-between gap-3 text-sm">
            <span className="text-[#64748B]">{transactions.length ? `Showing ${firstRow}–${firstRow + transactions.length - 1} of ${pagination.total}` : "0 shown"} transactions</span>
            <div className="flex gap-2">
              <button type="button" className={BUTTON} disabled={pagination.page <= 1} onClick={() => load(request.filters, pagination.page - 1)}>Previous</button>
              <span className="self-center rounded-lg bg-[#FFF7ED] px-3 py-2 font-semibold text-[#9A3412]">{pagination.page} / {pagination.totalPages}</span>
              <button type="button" className={BUTTON} disabled={pagination.page >= pagination.totalPages} onClick={() => load(request.filters, pagination.page + 1)}>Next</button>
            </div>
          </nav>
        )}
      </section>
      {selectedId && <TransactionDetails key={selectedId} id={selectedId} onClose={() => setSelectedId(null)} />}
    </div>
  );
}
