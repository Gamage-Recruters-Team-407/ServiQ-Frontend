"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ClipboardCheck, Clock, RefreshCw, Search } from "lucide-react";
import StatCard from "@/components/admin/StatCard";
import { formatMoney } from "@/components/booking/bookingHelpers";
import { apiClient } from "@/services/api";
import { EARNINGS_STATUSES, PAYOUT_STATUSES } from "@/utils/constants";

const REPORTS = {
  payouts: { title: "Payout requests", tabLabel: "Payout Requests", statuses: PAYOUT_STATUSES, status: "payout_status", amount: "payout_amount", date: "created_at", dateLabel: "Created" },
  earnings: { title: "Earnings", tabLabel: "Provider Earnings", statuses: EARNINGS_STATUSES, status: "earnings_status", amount: "earnings_amount", date: "calculated_at", dateLabel: "Calculated" }
};
const EMPTY_FILTERS = { providerId: "", status: "", from: "", to: "", search: "", sortOrder: "" };
const INPUT = "rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A]";
const BUTTON = "rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm font-semibold text-[#9A3412] hover:bg-[#FFF7ED] disabled:opacity-50";
const PRIMARY_BUTTON = "rounded-xl bg-[#F97316] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#EA580C] disabled:opacity-50";
const REJECT_BUTTON = "rounded-lg border border-[#FECACA] px-3 py-2 text-sm font-semibold text-[#B91C1C] transition-colors hover:bg-[#FEF2F2] disabled:opacity-50";
const CONFIRM_REJECTION_BUTTON = "rounded-xl bg-[#B91C1C] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#991B1B] disabled:opacity-50";
const DATE = new Intl.DateTimeFormat("en-LK", { timeZone: "Asia/Colombo", dateStyle: "medium", timeStyle: "short" });
const PAYOUT_CARDS = [
  { status: PAYOUT_STATUSES.PENDING, icon: Clock },
  { status: PAYOUT_STATUSES.AWAITING_APPROVAL, icon: ClipboardCheck },
  { status: PAYOUT_STATUSES.PROCESSING, icon: RefreshCw },
  { status: PAYOUT_STATUSES.FAILED, icon: AlertTriangle },
  { status: PAYOUT_STATUSES.REQUIRES_REVIEW, icon: AlertTriangle }
];
const INVESTIGATION_STATUSES = [PAYOUT_STATUSES.FAILED, PAYOUT_STATUSES.REQUIRES_REVIEW];
const UNCONFIRMED_PAYOUT_STATUSES = [
  PAYOUT_STATUSES.PENDING,
  PAYOUT_STATUSES.AWAITING_APPROVAL,
  PAYOUT_STATUSES.APPROVED,
  PAYOUT_STATUSES.PROCESSING,
  PAYOUT_STATUSES.REJECTED
];
const STATUS_STYLES = {
  payouts: {
    [PAYOUT_STATUSES.AWAITING_APPROVAL]: "bg-[#FFEDD5] text-[#9A3412]",
    [PAYOUT_STATUSES.APPROVED]: "bg-[#DBEAFE] text-[#1D4ED8]",
    [PAYOUT_STATUSES.PROCESSING]: "bg-[#DBEAFE] text-[#1D4ED8]",
    [PAYOUT_STATUSES.SUCCESSFUL]: "bg-[#DCFCE7] text-[#166534]",
    [PAYOUT_STATUSES.FAILED]: "bg-[#FEE2E2] text-[#B91C1C]",
    [PAYOUT_STATUSES.REJECTED]: "bg-[#FEE2E2] text-[#B91C1C]",
    [PAYOUT_STATUSES.REQUIRES_REVIEW]: "bg-[#FEF3C7] text-[#92400E]"
  },
  earnings: {
    [EARNINGS_STATUSES.PENDING]: "bg-[#FFEDD5] text-[#9A3412]",
    [EARNINGS_STATUSES.CALCULATED]: "bg-[#F1F5F9] text-[#475569]",
    [EARNINGS_STATUSES.CONFIRMED]: "bg-[#DBEAFE] text-[#1D4ED8]",
    [EARNINGS_STATUSES.AVAILABLE]: "bg-[#DCFCE7] text-[#166534]",
    [EARNINGS_STATUSES.ON_HOLD]: "bg-[#FEF3C7] text-[#92400E]",
    [EARNINGS_STATUSES.PARTIALLY_ADJUSTED]: "bg-[#FFEDD5] text-[#9A3412]",
    [EARNINGS_STATUSES.ADJUSTED]: "bg-[#FFEDD5] text-[#9A3412]",
    [EARNINGS_STATUSES.REVERSED]: "bg-[#FEE2E2] text-[#B91C1C]",
    [EARNINGS_STATUSES.PAID_OUT]: "bg-[#DCFCE7] text-[#166534]"
  }
};
const REVIEW_ACTIONS = {
  submit_for_approval: { confirm: "Confirm submission", note: "Submission note (optional)", success: "Payout is now awaiting approval." },
  approve: { confirm: "Confirm approval", note: "Approval note (optional)", success: "Payout approved for processing." },
  reject: { confirm: "Confirm rejection", note: "Rejection reason for the provider", success: "Payout request rejected." }
};

const PAYOUT_STATUS_LABELS = {
  [PAYOUT_STATUSES.PENDING]: "Pending submission",
  [PAYOUT_STATUSES.APPROVED]: "Approved – awaiting payment",
  [PAYOUT_STATUSES.REJECTED]: "Request rejected"
};

function StatusBadge({ kind, value, label }) {
  const color = STATUS_STYLES[kind][value] || "bg-[#F1F5F9] text-[#475569]";
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${color}`}>
      {kind === "earnings" && <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" />}
      {label || (kind === "payouts" && PAYOUT_STATUS_LABELS[value]) || value || "—"}
    </span>
  );
}

function EarningsStatusBadge({ earning }) {
  const status = earning.earnings_status;
  if (status === EARNINGS_STATUSES.PAID_OUT && UNCONFIRMED_PAYOUT_STATUSES.includes(earning.linked_payout?.status)) {
    return <StatusBadge kind="payouts" value={PAYOUT_STATUSES.REQUIRES_REVIEW} label="Paid Out status needs review" />;
  }
  if (status !== EARNINGS_STATUSES.AVAILABLE) {
    return <StatusBadge kind="earnings" value={status} />;
  }
  if (earning.linked_payout?.status === PAYOUT_STATUSES.SUCCESSFUL) {
    return <StatusBadge kind="payouts" value={PAYOUT_STATUSES.REQUIRES_REVIEW} label="Payout successful – check earning" />;
  }
  if (earning.linked_payout?.status) {
    return <StatusBadge kind="payouts" value={earning.linked_payout.status} />;
  }
  return earning.payout_id
    ? <StatusBadge kind="payouts" label="Linked payout unavailable" />
    : <StatusBadge kind="earnings" value={status} label="Available for payout" />;
}

function formatDate(value) {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? DATE.format(date) : "-";
}

function detailFields(record, kind) {
  if (kind === "payouts") {
    return [
      ["Method", record.payout_method],
      ["Initiated", formatDate(record.initiated_at)],
      ["Completed", formatDate(record.completed_at)],
      ["External transaction reference", record.external_txn_ref || "Not available"]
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

function LinkedEarnings({ payoutId, payoutStatus }) {
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiClient(`/admin/payouts/${encodeURIComponent(payoutId)}/earnings?page=${page}&limit=5`)
      .then((data) => { if (active) setResult(data); })
      .catch((err) => { if (active) setError(err.message || "Unable to load linked earnings."); });
    return () => { active = false; };
  }, [payoutId, page]);

  function changePage(nextPage) {
    setResult(null);
    setPage(nextPage);
  }

  if (error) return <p role="alert" className="text-sm text-[#B91C1C]">{error}</p>;
  if (!result) return <p role="status" className="text-sm text-[#64748B]">Loading linked earnings...</p>;
  if (!result.data.length) return <p className="text-sm text-[#64748B]">No earnings are linked to this payout.</p>;

  return (
    <div className="space-y-2">
      <p className="text-sm text-[#64748B]">{result.pagination.total.toLocaleString()} linked {result.pagination.total === 1 ? "earning" : "earnings"}</p>
      <ul className="divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0] px-3 text-sm">
        {result.data.map((earning) => (
          <li key={earning._id} className="flex flex-wrap items-start justify-between gap-2 py-2">
            <div className="min-w-0 break-all">
              <span className="block font-medium">{formatMoney(earning.earnings_amount, earning.currency)}</span>
              <span className="block text-xs text-[#64748B]">Booking {earning.booking_id || "—"}</span>
            </div>
            <EarningsStatusBadge earning={{ ...earning, payout_id: payoutId, linked_payout: { status: payoutStatus } }} />
          </li>
        ))}
      </ul>
      {result.pagination.totalPages > 1 && (
        <nav aria-label="Linked earnings pages" className="flex items-center justify-between gap-2 text-xs text-[#64748B]">
          <button type="button" className={BUTTON} disabled={page <= 1} onClick={() => changePage(page - 1)}>Previous</button>
          <span>Page {page} of {result.pagination.totalPages}</span>
          <button type="button" className={BUTTON} disabled={page >= result.pagination.totalPages} onClick={() => changePage(page + 1)}>Next</button>
        </nav>
      )}
    </div>
  );
}

function FinanceDetails({ kind, id, onClose, onReviewed, onOpenPayout }) {
  const dialogRef = useRef(null);
  const panelRef = useRef(null);
  const [record, setRecord] = useState(null);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const [decision, setDecision] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [detailsRevision, setDetailsRevision] = useState(0);
  const report = REPORTS[kind];
  const isPayout = kind === "payouts";
  const canReview = isPayout && record?.payout_status === PAYOUT_STATUSES.AWAITING_APPROVAL;
  const isPending = isPayout && record?.payout_status === PAYOUT_STATUSES.PENDING;
  const eligibility = record?.eligibility;
  const checksPassed = Boolean(eligibility && !eligibility.issue);

  function refreshDetails() {
    setError("");
    setRecord(null);
    setDetailsRevision((current) => current + 1);
  }

  useEffect(() => {
    if (!isPayout || !panelRef.current) return;
    panelRef.current.focus({ preventScroll: true });
    panelRef.current.scrollIntoView({ block: "nearest" });
  }, [isPayout, id]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    let active = true;
    apiClient(`/admin/${kind}/${encodeURIComponent(id)}`)
      .then(({ data }) => { if (active) setRecord(data); })
      .catch((err) => { if (active) setError(err.message || "Unable to load details."); });
    return () => { active = false; };
  }, [kind, id, detailsRevision]);

  async function submitDecision(event) {
    event.preventDefault();
    const allowed = decision === "submit_for_approval" ? isPending : canReview;
    if (!allowed || !decision || saving) return;
    if (decision !== "reject" && !checksPassed) return;
    const trimmedReason = reason.trim();
    if (decision === "reject" && trimmedReason.length < 3) {
      setActionError("Enter a rejection reason of at least 3 characters.");
      return;
    }

    setActionError("");
    setSaving(true);
    try {
      const { data } = await apiClient(`/admin/payouts/${encodeURIComponent(id)}/review`, {
        method: "POST",
        body: { action: decision, ...(trimmedReason && { reason: trimmedReason }) }
      });
      const releasedCount = data.released_earnings_count;
      setNotice(decision === "reject" && releasedCount > 0
        ? `Payout request rejected. ${releasedCount} linked earning${releasedCount === 1 ? "" : "s"} released.`
        : REVIEW_ACTIONS[decision].success);
      setDecision("");
      setReason("");
      setRecord((current) => ({
        ...current,
        payout_status: data.payout_status,
        ...(decision === "reject" && { rejection_reason: trimmedReason })
      }));
      onReviewed();
    } catch (err) {
      setActionError(err.message || "Unable to save the review decision.");
      if (err.code === "PAYOUT_STATUS_CHANGED" || err.code === "PAYOUT_ALREADY_REVIEWED") {
        setDecision("");
        setReason("");
        refreshDetails();
        onReviewed();
      } else if (err.code === "PAYOUT_INELIGIBLE") {
        setDecision("");
        refreshDetails();
      }
    } finally {
      setSaving(false);
    }
  }

  const fields = record && [
    ["Reference", record.payout_reference || record._id],
    ["Provider", record.provider_id?.name],
    ["Provider ID", record.provider_id?.id],
    ["Status", record[report.status]],
    ["Amount", formatMoney(record[report.amount], record.currency)],
    [report.dateLabel, formatDate(record[report.date])],
    ...detailFields(record, kind)
  ];

  const details = (
    <>
      <div className="flex items-center justify-between gap-3">
        <h2 id="provider-finance-detail" className="border-l-2 border-[#F97316] pl-2 font-semibold text-[#0F172A]">{isPayout ? "Selected payout details" : "Earnings details"}</h2>
        <button type="button" className={BUTTON} disabled={saving} onClick={() => isPayout ? onClose() : dialogRef.current.close()}>Close</button>
      </div>
      {error && <p role="alert" className="mt-4 text-sm text-[#DC2626]">{error}</p>}
      {!record && !error && <p role="status" className="mt-4 text-sm text-[#64748B]">Loading details...</p>}
      {record && (
        <dl className="mt-4 grid gap-3 break-words text-sm sm:grid-cols-2 lg:grid-cols-3">
          {fields.map(([label, value]) => (
            <div key={label}>
              <dt className="font-semibold text-[#0F172A]">{label}</dt>
              <dd className="text-[#64748B]">
                {label === "Status" && value ? (
                  isPayout ? <StatusBadge kind={kind} value={value} /> : <EarningsStatusBadge earning={record} />
                ) : value || "-"}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {isPayout && record?.payout_status === PAYOUT_STATUSES.REJECTED && (
        <div className="mt-4 rounded-lg bg-[#FEF2F2] p-3 text-sm text-[#991B1B]">
          <p className="font-semibold">Rejection reason</p>
          <p className="mt-1 whitespace-pre-wrap break-words">{record.rejection_reason || "No rejection reason on file."}</p>
        </div>
      )}
      {isPayout && INVESTIGATION_STATUSES.includes(record?.payout_status) && (
        <div className="mt-4 rounded-lg bg-[#FFF7ED] p-3 text-sm text-[#9A3412]">
          <p className="font-semibold">Failure or review reason</p>
          <p className="mt-1 whitespace-pre-wrap break-words">{record.failure_reason || "No reason on file."}</p>
        </div>
      )}
      {isPayout && record && (
        <Link href={{ pathname: "/admin/audit-logs", query: { payoutId: id } }} className={`mt-4 inline-flex ${BUTTON}`}>
          View audit history
        </Link>
      )}
      {record?.linked_payout && (
        <button type="button" className={`mt-4 ${BUTTON}`} onClick={() => onOpenPayout(record.linked_payout.id)}>
          View request {record.linked_payout.reference || record.linked_payout.id}
        </button>
      )}
      {(canReview || isPending) && (
        <section className="mt-4 space-y-3 border-t border-[#E2E8F0] pt-4" aria-label="Review payout request">
          {eligibility && (
            <div className="space-y-2 rounded-lg bg-[#F8FAFC] p-3 text-sm text-[#475569]">
              <dl className="grid gap-2 sm:grid-cols-2">
                {[
                  ["Requested amount", formatMoney(record.payout_amount, record.currency)],
                  ["Eligible linked earnings", formatMoney(eligibility.eligibleLinkedTotal, record.currency)],
                  ["Payout destination", eligibility.destinationConfigured ? "Configured" : "Missing"],
                  ["Provider account", eligibility.providerAccountStatus || "Unavailable"],
                  ...(eligibility.shortfall > 0 ? [["Shortfall", formatMoney(eligibility.shortfall, record.currency)]] : []),
                  ...(eligibility.excess > 0 ? [["Excess linked amount", formatMoney(eligibility.excess, record.currency)]] : [])
                ].map(([label, value]) => (
                  <div key={label}><dt className="font-semibold text-[#0F172A]">{label}</dt><dd>{value}</dd></div>
                ))}
              </dl>
              {eligibility.issue && (
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-[#B91C1C]">{eligibility.issue}</p>
                  <button type="button" className={BUTTON} onClick={() => { setActionError(""); refreshDetails(); }}>Refresh checks</button>
                </div>
              )}
            </div>
          )}
          {!eligibility && <p role="alert" className="text-sm text-[#B91C1C]">Payout eligibility checks are unavailable. Reopen the request to try again.</p>}
          <p id="payout-decision-help" className="text-sm text-[#475569]">
            {isPending ? "Submit this request to the approval queue after checking its destination and linked earnings." : "Approval makes this request available for payout processing."}
          </p>
          {!decision ? (
            <div className="flex flex-wrap gap-2">
              {isPending && <button type="button" className={PRIMARY_BUTTON} disabled={!checksPassed} onClick={() => setDecision("submit_for_approval")}>Submit for approval</button>}
              <button type="button" className={isPending ? BUTTON : PRIMARY_BUTTON} disabled={!canReview || !checksPassed} aria-describedby="payout-decision-help" onClick={() => setDecision("approve")}>Approve</button>
              <button type="button" className={REJECT_BUTTON} disabled={!canReview} aria-describedby="payout-decision-help" onClick={() => setDecision("reject")}>Reject</button>
            </div>
          ) : (
            <form className="space-y-3" onSubmit={submitDecision}>
              <p className="break-words text-sm text-[#475569]">
                {record.provider_id?.name || record.provider_id?.id || "Provider unavailable"} · {record.payout_reference || record._id} · {formatMoney(record.payout_amount, record.currency)}
              </p>
              <label className="grid gap-1 text-sm font-medium">
                {REVIEW_ACTIONS[decision].note}
                <textarea className={INPUT} rows={3} maxLength={500} required={decision === "reject"} disabled={saving} value={reason} onChange={(event) => setReason(event.target.value)} />
              </label>
              <div className="flex flex-wrap gap-2">
                <button type="submit" disabled={saving} className={decision === "reject" ? CONFIRM_REJECTION_BUTTON : PRIMARY_BUTTON}>
                  {saving ? "Saving..." : REVIEW_ACTIONS[decision].confirm}
                </button>
                <button type="button" disabled={saving} className={BUTTON} onClick={() => { setDecision(""); setReason(""); setActionError(""); }}>Cancel</button>
              </div>
            </form>
          )}
        </section>
      )}
      {actionError && <p role="alert" className="mt-3 text-sm text-[#B91C1C]">{actionError}</p>}
      {notice && <p role="status" className="mt-3 rounded-lg bg-[#DCFCE7] px-3 py-2 text-sm text-[#166534]">{notice}</p>}
    </>
  );

  if (isPayout) {
    return (
      <div className="grid gap-4 xl:grid-cols-3">
        <section ref={panelRef} tabIndex={-1} aria-labelledby="provider-finance-detail" className="min-w-0 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm outline-none xl:col-span-2">
          {details}
        </section>
        <section aria-labelledby="payout-linked-earnings" className="min-w-0 space-y-3 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
          <h2 id="payout-linked-earnings" className="font-semibold text-[#0F172A]">Linked earnings</h2>
          {record && <LinkedEarnings key={record.payout_status === PAYOUT_STATUSES.REJECTED ? "rejected" : "linked"} payoutId={id} payoutStatus={record.payout_status} />}
        </section>
      </div>
    );
  }

  return (
    <dialog ref={dialogRef} onClose={onClose} aria-labelledby="provider-finance-detail" className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-xl overflow-auto rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xl backdrop:bg-[#0F172A]/50">
      {details}
    </dialog>
  );
}

function PayoutSummary({ counts, selectedStatus, onFilter }) {
  return (
    <section aria-label="Payout status summary" className="space-y-3">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {PAYOUT_CARDS.map(({ status, icon }) => (
          <div key={status} className="relative [&>div]:h-full">
            <StatCard
              title={status}
              value={counts?.[status]?.toLocaleString() ?? "—"}
              icon={icon}
              change={selectedStatus === status ? "Clear filter" : "Filter requests"}
              changeTone={selectedStatus === status ? "warning" : "neutral"}
            />
            <button
              type="button"
              aria-label={`Filter payouts by ${status}`}
              aria-pressed={selectedStatus === status}
              onClick={() => onFilter(selectedStatus === status ? "" : status)}
              className="absolute inset-0 cursor-pointer rounded-2xl border border-transparent hover:border-[#FDBA74] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F97316] aria-pressed:border-[#F97316]"
            />
          </div>
        ))}
      </div>
      {counts?.[PAYOUT_STATUSES.AWAITING_APPROVAL] === 0 && (
        <p className="text-sm text-[#64748B]">No payouts are awaiting approval.</p>
      )}
    </section>
  );
}

function FinanceReport({ kind, initialPayoutId, onOpenPayout }) {
  const report = REPORTS[kind];
  const [draft, setDraft] = useState(EMPTY_FILTERS);
  const [request, setRequest] = useState({ filters: EMPTY_FILTERS, page: 1 });
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [filterError, setFilterError] = useState("");
  const [selectedId, setSelectedId] = useState(initialPayoutId);
  const selectedButton = useRef(null);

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
    setSelectedId(null);
    selectedButton.current = null;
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
    load({ ...draft, providerId, search: draft.search.trim() });
  }

  const rows = result?.data ?? [];
  const pagination = result?.pagination;
  const isEarnings = kind === "earnings";
  const columns = ["Reference", "Provider", "Amount", report.dateLabel, isEarnings ? "Earning / payout status" : "Status", ...(isEarnings ? ["Payout request"] : []), "Actions"];

  return (
    <>
    {kind === "payouts" && (
      <PayoutSummary counts={result?.statusCounts} selectedStatus={request.filters.status} onFilter={(status) => {
        const filters = { ...request.filters, status };
        setDraft(filters);
        setFilterError("");
        load(filters);
      }} />
    )}
    <form onSubmit={applyFilters} aria-label={`${report.title} filters`} className="flex flex-wrap items-end gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
        {kind === "payouts" && (
          <label className="min-w-44 flex-1 grid gap-1 text-xs font-medium text-[#475569]">
            Payout reference
            <span className="relative">
              <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#64748B]" />
              <input type="search" className={`${INPUT} w-full pl-9`} placeholder="Search payout reference" maxLength={100} value={draft.search} onChange={(event) => setDraft({ ...draft, search: event.target.value })} />
            </span>
          </label>
        )}
        <label className="grid gap-1 text-sm">
          Provider ID
          <input className={INPUT} maxLength={24} value={draft.providerId} onChange={(event) => setDraft({ ...draft, providerId: event.target.value })} />
        </label>
        <label className="grid gap-1 text-sm">
          {isEarnings ? "Earning record status" : "Status"}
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
        {kind === "payouts" && (
          <label className="grid gap-1 text-sm">
            Sort by
            <select className={INPUT} value={draft.sortOrder} onChange={(event) => setDraft({ ...draft, sortOrder: event.target.value })}>
              <option value="">Newest first</option>
              <option value="asc">Oldest first</option>
            </select>
          </label>
        )}
        <button type="submit" className={PRIMARY_BUTTON}>Apply filters</button>
        <button type="button" className={BUTTON} onClick={() => { setDraft(EMPTY_FILTERS); setFilterError(""); load(EMPTY_FILTERS); }}>Reset</button>
        {filterError && <p role="alert" className="w-full text-sm text-[#DC2626]">{filterError}</p>}
      </form>
    <section aria-labelledby="finance-report-title" className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm sm:p-5">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="finance-report-title" className="border-l-2 border-[#F97316] pl-2 text-base font-semibold text-[#0F172A]">
          {kind === "payouts" ? "Provider payout requests" : "Provider earnings records"}
        </h2>
        {pagination && <span className="rounded-full bg-[#FFF7ED] px-3 py-1 text-xs font-semibold text-[#9A3412]">{pagination.total.toLocaleString()} records</span>}
      </header>
      {error && (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className="text-sm text-[#DC2626]">{error}</p>
          <button type="button" className={BUTTON} onClick={() => load(request.filters, request.page)}>Retry</button>
        </div>
      )}
      {!result && !error && <p role="status" className="text-sm text-[#64748B]">Loading {kind}...</p>}
      {result && !rows.length && <p className="text-sm text-[#64748B]">No {kind} records match these filters.</p>}
      {rows.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
          <table className="min-w-full whitespace-nowrap text-left text-sm">
            <thead className="bg-[#FFF7ED] text-[#0F172A]">
              <tr>
                {columns.map((label) => (
                  <th key={label} scope="col" className="px-3 py-2">{label}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {rows.map((row) => {
                const selected = selectedId === row._id;
                let action = "View details";
                if ([PAYOUT_STATUSES.PENDING, PAYOUT_STATUSES.AWAITING_APPROVAL].includes(row.payout_status)) action = "Review request";
                if (INVESTIGATION_STATUSES.includes(row.payout_status)) action = "Investigate";
                return (
                <tr key={row._id} className={selected ? "bg-[#FFF7ED]" : "hover:bg-[#F8FAFC]"}>
                  <td className="px-3 py-3 font-medium">{row.payout_reference || row._id}</td>
                  <td className="px-3 py-3">
                    {row.provider_id?.name || "Provider"}
                    <span className="block text-xs text-[#64748B]">{row.provider_id?.id}</span>
                  </td>
                  <td className="px-3 py-3">{formatMoney(row[report.amount], row.currency)}</td>
                  <td className="px-3 py-3">{formatDate(row[report.date])}</td>
                  <td className="px-3 py-3">
                    {isEarnings ? <EarningsStatusBadge earning={row} /> : <StatusBadge kind={kind} value={row[report.status]} />}
                  </td>
                  {isEarnings && (
                    <td className="px-3 py-3">
                      {row.linked_payout ? (
                        <button type="button" className="font-semibold text-[#9A3412] underline" onClick={() => onOpenPayout(row.linked_payout.id)}>
                          View request <span className="block text-xs font-normal">{row.linked_payout.reference || row.linked_payout.id}</span>
                        </button>
                      ) : (
                        <span className="text-[#64748B]">{row.payout_id ? "Unavailable" : "—"}</span>
                      )}
                    </td>
                  )}
                  <td className="px-3 py-3"><button type="button" className={BUTTON} aria-expanded={kind === "payouts" ? selected : undefined} onClick={(event) => {
                    selectedButton.current = event.currentTarget;
                    setSelectedId(row._id);
                  }} aria-label={`${action} ${row.payout_reference || row._id}`}>
                    {action}
                  </button></td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {pagination && (
        <nav aria-label="Report pages" className="flex flex-wrap items-center justify-between gap-3 text-sm">
            <span className="text-[#64748B]">Page {pagination.page} of {pagination.totalPages} · {pagination.total} records</span>
          <div className="flex gap-2">
            <button type="button" className={BUTTON} disabled={pagination.page <= 1} onClick={() => load(request.filters, pagination.page - 1)}>Previous</button>
            <button type="button" className={BUTTON} disabled={pagination.page >= pagination.totalPages} onClick={() => load(request.filters, pagination.page + 1)}>Next</button>
          </div>
        </nav>
      )}
    </section>
    {selectedId && <FinanceDetails kind={kind} key={selectedId} id={selectedId} onClose={() => {
      setSelectedId(null);
      selectedButton.current?.focus();
    }} onOpenPayout={onOpenPayout} onReviewed={() => {
      setResult(null);
      setError("");
      setRequest((current) => ({ ...current, page: 1 }));
    }} />}
    </>
  );
}

export default function AdminPayoutsPage() {
  const [kind, setKind] = useState("payouts");
  const [jumpToPayout, setJumpToPayout] = useState(null);

  function openPayout(id) {
    setJumpToPayout(id);
    setKind("payouts");
  }
  return (
    <div className="space-y-5 pb-16">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">Admin Payout Management</h1>
        <p className="mt-1 text-sm text-[#64748B]">Review payout requests and track provider earnings.</p>
      </div>
      <nav aria-label="Provider finance reports" className="flex flex-wrap gap-1 rounded-xl border border-[#E2E8F0] bg-white p-1 w-fit">
        {Object.entries(REPORTS).map(([key, report]) => (
          <button key={key} type="button" aria-pressed={key === kind} className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${key === kind ? "bg-[#FFF7ED] text-[#9A3412]" : "text-[#475569] hover:bg-[#F8FAFC]"}`} onClick={() => { if (key !== kind) { setJumpToPayout(null); setKind(key); } }}>
            {report.tabLabel}
          </button>
        ))}
      </nav>
      <FinanceReport key={kind} kind={kind} initialPayoutId={jumpToPayout} onOpenPayout={openPayout} />
    </div>
  );
}
