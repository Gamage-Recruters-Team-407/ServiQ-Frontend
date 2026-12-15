"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Briefcase,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileText,
  Gavel,
  Inbox,
  Layers,
  LoaderCircle,
  Lock,
  MessageSquare,
  Paperclip,
  Plus,
  RefreshCw,
  Send,
  ShieldAlert,
  StickyNote,
  Tag,
  Upload,
  User,
  Clock,
  ArrowRight,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { bookingService } from "@/services/bookingService";
import { disputeService } from "@/services/disputeService";

const STATUSES = ["Submitted", "Under Review", "In Investigation", "Escalated", "Resolved", "Closed"];
const CATEGORIES = [
  "Service Quality",
  "Incomplete Service Delivery",
  "Scheduling or Attendance",
  "Payment-related Issues",
  "Service Description or Expectation Mismatch",
  "Other",
];
const OUTCOMES = [
  "Customer Refund",
  "Provider Payout",
  "Partial Refund",
  "Dismissed",
  "Mutual Agreement",
  "Other",
];
const TRANSITIONS = {
  Submitted: ["Under Review"],
  "Under Review": ["In Investigation", "Escalated", "Resolved"],
  "In Investigation": ["Escalated", "Resolved"],
  Escalated: ["In Investigation", "Resolved"],
};
// Visual-only progress track for the case detail view
const PROGRESS_STEPS = ["Submitted", "Under Review", "In Investigation", "Resolved", "Closed"];
const PAGE_SIZE = 10;

const PANEL = "rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm sm:p-6";
const INPUT =
  "w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] outline-none transition placeholder:text-[#94A3B8] hover:border-[#94A3B8] focus:border-[#EA580C] focus:ring-4 focus:ring-[#F97316]/15";
const PRIMARY =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-[#EA580C] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#C2410C] hover:shadow active:scale-[0.98] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#F97316]/30 disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100";
const SECONDARY =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm font-semibold text-[#334155] transition hover:border-[#F97316] hover:bg-[#FFF7ED] hover:text-[#C2410C] active:scale-[0.98] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#F97316]/20 disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100";

const STATUS_TONES = {
  Submitted: { pill: "bg-blue-50 text-blue-700 ring-blue-200", dot: "bg-blue-500", bar: "bg-blue-500" },
  "Under Review": { pill: "bg-amber-50 text-amber-800 ring-amber-200", dot: "bg-amber-500", bar: "bg-amber-500" },
  "In Investigation": { pill: "bg-violet-50 text-violet-700 ring-violet-200", dot: "bg-violet-500", bar: "bg-violet-500" },
  Escalated: { pill: "bg-rose-50 text-rose-700 ring-rose-200", dot: "bg-rose-500", bar: "bg-rose-500" },
  Resolved: { pill: "bg-emerald-50 text-emerald-700 ring-emerald-200", dot: "bg-emerald-500", bar: "bg-emerald-500" },
  Closed: { pill: "bg-slate-100 text-slate-600 ring-slate-200", dot: "bg-slate-400", bar: "bg-slate-400" },
};

function getErrorMessage(error, fallback) {
  return error?.message || fallback;
}

function getId(value) {
  if (!value) return "";
  if (typeof value === "string") return value;
  return String(value._id || value.id || "");
}

function displayName(value) {
  if (!value) return "—";
  if (typeof value === "string") return value;
  return value.name || [value.first_name, value.last_name].filter(Boolean).join(" ") || value.email || "—";
}

function formatRole(value) {
  if (!value) return "Unknown";
  return String(value).charAt(0).toUpperCase() + String(value).slice(1);
}

function wasRaisedByRole(raisedByRole, role) {
  const raisedBy = String(raisedByRole || "").toLowerCase();
  return role === "customer"
    ? raisedBy === "customer"
    : role === "provider" && (raisedBy === "provider" || raisedBy === "service provider");
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
}

function StatusPill({ status }) {
  const tone = STATUS_TONES[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold ring-1 ring-inset ${
        tone?.pill || "bg-slate-100 text-slate-700 ring-slate-200"
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${tone?.dot || "bg-slate-400"}`} aria-hidden="true" />
      {status || "Unknown"}
    </span>
  );
}

function Field({ label, children }) {
  return (
    <label className="block space-y-1.5 text-sm font-semibold text-[#334155]">
      <span>{label}</span>
      {children}
    </label>
  );
}

function SectionTitle({ icon: Icon, title, count, hint }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h3 className="flex items-center gap-2.5 font-bold text-[#0F172A]">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-[#FFF7ED] text-[#EA580C]">
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
        {title}
        {typeof count === "number" && (
          <span className="rounded-full bg-[#FFEDD5] px-2 py-0.5 text-xs font-bold text-[#9A3412]">{count}</span>
        )}
      </h3>
      {hint && <span className="text-xs text-[#64748B]">{hint}</span>}
    </div>
  );
}

function MetaTile({ icon: Icon, label, children }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
      <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white text-[#EA580C] shadow-sm ring-1 ring-[#E2E8F0]">
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <dt className="text-xs font-semibold text-[#64748B]">{label}</dt>
        <dd className="mt-0.5 break-words text-sm font-semibold text-[#0F172A]">{children}</dd>
      </div>
    </div>
  );
}

function ProgressTrack({ status }) {
  const activeIndex = status === "Escalated" ? 2 : Math.max(PROGRESS_STEPS.indexOf(status), 0);
  return (
    <div className="mt-6" aria-label={`Case progress: ${status}`}>
      <ol className="flex items-center">
        {PROGRESS_STEPS.map((step, index) => {
          const done = index < activeIndex || (index === activeIndex && (status === "Closed" || status === "Resolved"));
          const current = index === activeIndex && !done;
          return (
            <li key={step} className={`flex items-center ${index < PROGRESS_STEPS.length - 1 ? "flex-1" : ""}`}>
              <div className="flex flex-col items-center gap-1.5">
                <span
                  className={`grid h-7 w-7 place-items-center rounded-full text-xs font-bold transition ${
                    done
                      ? "bg-[#EA580C] text-white"
                      : current
                        ? "bg-white text-[#EA580C] ring-2 ring-[#EA580C] ring-offset-2"
                        : "bg-[#F1F5F9] text-[#94A3B8]"
                  }`}
                >
                  {done ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : index + 1}
                </span>
                <span
                  className={`hidden text-[11px] font-semibold sm:block ${
                    done || current ? "text-[#9A3412]" : "text-[#94A3B8]"
                  }`}
                >
                  {step}
                </span>
              </div>
              {index < PROGRESS_STEPS.length - 1 && (
                <span
                  className={`mx-2 mb-0 h-0.5 flex-1 rounded-full sm:mb-5 ${
                    index < activeIndex ? "bg-[#EA580C]" : "bg-[#E2E8F0]"
                  }`}
                />
              )}
            </li>
          );
        })}
      </ol>
      {status === "Escalated" && (
        <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1 text-xs font-bold text-rose-700 ring-1 ring-inset ring-rose-200">
          <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" /> This case has been escalated
        </p>
      )}
    </div>
  );
}

function ListSkeleton() {
  return (
    <div className="space-y-3" aria-hidden="true">
      {[0, 1, 2, 3].map((item) => (
        <div key={item} className="flex animate-pulse items-center gap-4 rounded-xl border border-[#E2E8F0] p-4">
          <div className="h-11 w-11 rounded-xl bg-[#F1F5F9]" />
          <div className="flex-1 space-y-2">
            <div className="h-3.5 w-1/3 rounded bg-[#F1F5F9]" />
            <div className="h-3 w-1/2 rounded bg-[#F1F5F9]" />
          </div>
          <div className="h-6 w-24 rounded-full bg-[#F1F5F9]" />
        </div>
      ))}
    </div>
  );
}

export default function DisputePortal({ role }) {
  const isAdmin = role === "admin";
  const { user } = useAuth();
  const [disputes, setDisputes] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [statistics, setStatistics] = useState(null);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [directionFilter, setDirectionFilter] = useState("raised_against_me");
  const [page, setPage] = useState(1);
  const [showCreate, setShowCreate] = useState(false);
  const [bookings, setBookings] = useState([]);
  const [bookingsLoading, setBookingsLoading] = useState(false);
  const [bookingsError, setBookingsError] = useState("");
  const [createForm, setCreateForm] = useState({ booking_id: "", category: CATEGORIES[0], title: "", description: "" });
  const [evidenceDescription, setEvidenceDescription] = useState("");
  const [evidenceFiles, setEvidenceFiles] = useState(null);
  const [responseDrafts, setResponseDrafts] = useState({});
  const [adminForms, setAdminForms] = useState({
    status: "",
    statusDescription: "",
    note: "",
    findings: "",
    outcome: OUTCOMES[0],
    resolutionDescription: "",
    correctiveAction: "",
    requestFrom: "",
    requestMessage: "",
  });

  const fetchList = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = {
        page,
        limit: PAGE_SIZE,
        status: statusFilter,
        category: categoryFilter,
        direction: isAdmin ? "" : directionFilter,
      };
      const result = isAdmin
        ? await disputeService.getAllDisputes(params)
        : await disputeService.getMyDisputes(params);
      setDisputes(Array.isArray(result?.data) ? result.data : []);
      setPagination(result?.pagination || result?.meta?.pagination || null);
      if (isAdmin) {
        const stats = await disputeService.getStatistics();
        setStatistics(stats);
      }
    } catch (requestError) {
      setDisputes([]);
      setPagination(null);
      setError(getErrorMessage(requestError, "Could not load disputes."));
    } finally {
      setLoading(false);
    }
  }, [categoryFilter, directionFilter, isAdmin, page, statusFilter]);

  useEffect(() => {
    Promise.resolve().then(fetchList);
  }, [fetchList]);

  const loadDetail = useCallback(async (reference) => {
    setDetailLoading(true);
    setError("");
    try {
      const result = await disputeService.getDisputeById(reference);
      setSelected(result?.data || null);
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Could not load this dispute."));
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const beginCreate = async () => {
    setShowCreate(true);
    setBookingsError("");
    if (bookings.length || bookingsLoading) return;
    setBookingsLoading(true);
    try {
      const response = role === "provider"
        ? await bookingService.getProviderBookings({ page: 1, limit: 50 })
        : await bookingService.getBookings({ page: 1, limit: 50 });
      setBookings(Array.isArray(response?.data) ? response.data : []);
    } catch (requestError) {
      setBookingsError(getErrorMessage(requestError, "Could not load your bookings."));
    } finally {
      setBookingsLoading(false);
    }
  };

  const runAction = async (action, successMessage) => {
    if (!selected) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
      setNotice(successMessage);
      await Promise.all([loadDetail(selected.dispute_reference), fetchList()]);
      return true;
    } catch (requestError) {
      setError(getErrorMessage(requestError, "This action could not be completed."));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const submitCreate = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await disputeService.raiseDispute(createForm);
      const created = result?.data;
      setShowCreate(false);
      setCreateForm({ booking_id: "", category: CATEGORIES[0], title: "", description: "" });
      setNotice("Your dispute has been submitted.");
      await fetchList();
      if (created?.dispute_reference) await loadDetail(created.dispute_reference);
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Could not submit your dispute."));
    } finally {
      setBusy(false);
    }
  };

  const submitEvidence = async (event) => {
    event.preventDefault();
    if (!evidenceFiles?.length || !selected) return;
    const form = event.currentTarget;
    const formData = new FormData();
    Array.from(evidenceFiles).slice(0, 5).forEach((file) => formData.append("evidence", file));
    if (evidenceDescription.trim()) formData.append("description", evidenceDescription.trim());
    const uploaded = await runAction(
      () => disputeService.uploadEvidence(selected.dispute_reference, formData),
      "Evidence uploaded successfully."
    );
    if (uploaded) {
      setEvidenceFiles(null);
      setEvidenceDescription("");
      form.reset();
    }
  };

  const submitInformationResponse = async (event, requestId) => {
    event.preventDefault();
    const response = responseDrafts[requestId]?.trim();
    if (!response) return;
    await runAction(
      () => disputeService.submitInformationResponse(selected.dispute_reference, requestId, response),
      "Your response has been sent."
    );
    setResponseDrafts((drafts) => ({ ...drafts, [requestId]: "" }));
  };

  const bookingsForForm = useMemo(() => bookings.map((booking) => ({
    id: getId(booking),
    label: `${booking.booking_reference || getId(booking)} · ${booking.service?.name || "Service"} · ${booking.booking_status || "Booking"}`,
  })).filter((booking) => booking.id), [bookings]);

  const statsByStatus = new Map((statistics?.by_status || []).map((item) => [item._id, item.count]));
  const currentPage = pagination?.page || page;
  const totalPages = pagination?.total_pages || 1;
  const myUserId = getId(user);

  const headerTitle = isAdmin ? "Dispute management" : role === "provider" ? "Dispute responses" : "Disputes & claims";
  const hasActiveFilters = Boolean(statusFilter || categoryFilter);

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 pb-12">

      {notice && (
        <div role="status" className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 shadow-sm">
          <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span className="flex-1">{notice}</span>
          <button type="button" aria-label="Dismiss message" className="rounded-lg p-1 hover:bg-emerald-100" onClick={() => setNotice("")}>
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
      {error && (
        <div role="alert" className="flex items-center gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800 shadow-sm">
          <AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span className="flex-1">{error}</span>
          <button type="button" aria-label="Dismiss error" className="rounded-lg p-1 hover:bg-rose-100" onClick={() => setError("")}>
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Admin statistics */}
      {isAdmin && !selected && (
        <section aria-label="Dispute statistics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className={`${PANEL} !p-5`}>
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wide text-[#64748B]">All cases</p>
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#FFF7ED] text-[#EA580C]">
                <Layers className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-3 text-3xl font-extrabold tracking-tight text-[#0F172A]">{statistics?.total ?? "—"}</p>
          </div>
    {["Submitted", "In Investigation", "Resolved"].map((status) => (
  <div className={`${PANEL} relative overflow-hidden !p-5`} key={status}>
    <span
      className={`absolute inset-x-0 top-0 h-1 ${STATUS_TONES[status].bar}`}
      aria-hidden="true"
    />

    <div className="flex items-center justify-between">
      <p className="text-xs font-bold uppercase tracking-wide text-[#64748B]">
        {status}
      </p>
    </div>

    <p className="mt-3 text-3xl font-extrabold tracking-tight text-[#0F172A]">
      {statsByStatus.get(status) || 0}
    </p>
  </div>
))}
        </section>
      )}

      {/* Create dispute */}
      {showCreate && !isAdmin && !selected && (
        <section className={`${PANEL} border-[#FDBA74]/60`}>
          <div className="mb-5 flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#FFF7ED] text-[#EA580C]">
                <Plus className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-lg font-bold text-[#0F172A]">Tell us what happened</h2>
                <p className="mt-0.5 text-sm text-[#64748B]">Choose the related booking and explain the issue clearly.</p>
              </div>
            </div>
            <button type="button" aria-label="Close form" className={`${SECONDARY} !px-3`} onClick={() => setShowCreate(false)}>
              <X className="h-4 w-4" aria-hidden="true" /> Close
            </button>
          </div>
          <form onSubmit={submitCreate} className="grid gap-4 md:grid-cols-2">
            <Field label="Booking">
              <select required className={INPUT} value={createForm.booking_id} onChange={(event) => setCreateForm({ ...createForm, booking_id: event.target.value })}>
                <option value="">{bookingsLoading ? "Loading your bookings…" : "Select a booking"}</option>
                {bookingsForForm.map((booking) => <option key={booking.id} value={booking.id}>{booking.label}</option>)}
              </select>
              {bookingsError && <span className="block text-xs font-medium text-rose-700">{bookingsError}</span>}
              {!bookingsLoading && !bookingsError && bookings.length === 0 && (
                <span className="block text-xs text-[#64748B]">No bookings found. Only bookings linked to your account can be used.</span>
              )}
            </Field>
            <Field label="Issue category">
              <select className={INPUT} value={createForm.category} onChange={(event) => setCreateForm({ ...createForm, category: event.target.value })}>
                {CATEGORIES.map((category) => <option key={category}>{category}</option>)}
              </select>
            </Field>
            <div className="md:col-span-2">
              <Field label="Title">
                <input required maxLength={150} className={INPUT} value={createForm.title} onChange={(event) => setCreateForm({ ...createForm, title: event.target.value })} placeholder="Summarize your concern" />
              </Field>
            </div>
            <div className="md:col-span-2">
              <Field label="Description">
                <textarea required minLength={1} maxLength={5000} rows={5} className={INPUT} value={createForm.description} onChange={(event) => setCreateForm({ ...createForm, description: event.target.value })} placeholder="Include relevant dates, what was agreed, and how you would like us to help." />
              </Field>
              <p className="mt-1 text-right text-xs text-[#64748B]">{createForm.description.length}/5000</p>
            </div>
            <div className="flex flex-wrap gap-2 border-t border-[#E2E8F0] pt-4 md:col-span-2">
              <button type="submit" className={PRIMARY} disabled={busy || bookingsLoading || !bookingsForForm.length}>
                {busy ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Send className="h-4 w-4" aria-hidden="true" />} Submit dispute
              </button>
              <button type="button" className={SECONDARY} onClick={() => setShowCreate(false)}>Cancel</button>
            </div>
          </form>
        </section>
      )}

      {selected && (
        <button
          type="button"
          aria-label={`Back to ${headerTitle}`}
          className={SECONDARY}
          onClick={() => {
            setSelected(null);
            setNotice("");
            setError("");
          }}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to disputes
        </button>
      )}

      {selected ? (
        detailLoading ? (
          <div className={`${PANEL} flex items-center justify-center gap-2 py-16 text-sm text-[#64748B]`}>
            <LoaderCircle className="h-5 w-5 animate-spin text-[#EA580C]" aria-hidden="true" /> Loading dispute…
          </div>
        ) : selected ? (
          <DisputeDetails
            dispute={selected}
            isAdmin={isAdmin}
            role={role}
            userId={myUserId}
            busy={busy}
            evidenceDescription={evidenceDescription}
            setEvidenceDescription={setEvidenceDescription}
            setEvidenceFiles={setEvidenceFiles}
            responseDrafts={responseDrafts}
            setResponseDrafts={setResponseDrafts}
            adminForms={adminForms}
            setAdminForms={setAdminForms}
            onEvidenceSubmit={submitEvidence}
            onInformationResponse={submitInformationResponse}
            onAction={runAction}
          />
        ) : null
      ) : (
        <>
          {/* Filters */}
          <section aria-label="Dispute filters" className={`${PANEL} flex flex-wrap items-end gap-4 !p-4 sm:!p-5`}>
            {!isAdmin && (
              <div role="group" aria-label="Filter disputes by who raised them" className="inline-flex rounded-xl bg-[#F1F5F9] p-1">
                {[
                  ["raised_by_me", "Raised by me"],
                  ["raised_against_me", "Against me"],
                ].map(([direction, label]) => (
                  <button
                    key={direction}
                    type="button"
                    aria-pressed={directionFilter === direction}
                    className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                      directionFilter === direction
                        ? "bg-[#EA580C] text-white shadow-sm"
                        : "text-[#475569] hover:text-[#C2410C]"
                    }`}
                    onClick={() => {
                      setDirectionFilter(direction);
                      setPage(1);
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
            <Field >
              <select className={`${INPUT} min-w-44`} value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }}>
                <option value="">All statuses</option>
                {STATUSES.map((status) => <option key={status}>{status}</option>)}
              </select>
            </Field>
            {isAdmin && (
              <Field >
                <select className={`${INPUT} min-w-48`} value={categoryFilter} onChange={(event) => { setCategoryFilter(event.target.value); setPage(1); }}>
                  <option value="">All categories</option>
                  {CATEGORIES.map((category) => <option key={category}>{category}</option>)}
                </select>
              </Field>
            )}
            <div className="ml-auto flex flex-wrap items-center gap-2">
              {hasActiveFilters && (
                <button
                  type="button"
                  className="text-sm font-semibold text-[#C2410C] underline decoration-[#FDBA74] underline-offset-2 hover:text-[#9A3412]"
                  onClick={() => { setStatusFilter(""); setCategoryFilter(""); setPage(1); }}
                >
                  Clear filters
                </button>
              )}
              <button type="button" className={SECONDARY} onClick={fetchList} disabled={loading}>
                <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" /> Refresh
              </button>
            </div>
          </section>

          {/* List */}
          <section className={PANEL} aria-live="polite">
            {loading ? (
              <ListSkeleton />
            ) : disputes.length === 0 ? (
              <div className="py-14 text-center">
                <div className="mx-auto grid h-16 w-16 place-items-center rounded-3xl bg-[#FFF7ED] text-[#EA580C] ring-8 ring-[#FFF7ED]/60">
                  <Inbox className="h-7 w-7" aria-hidden="true" />
                </div>
                <h2 className="mt-5 text-lg font-bold text-[#0F172A]">No disputes found</h2>
                <p className="mx-auto mt-1 max-w-sm text-sm text-[#64748B]">
                  {isAdmin
                    ? "Cases will appear here when a customer or provider submits one."
                    : directionFilter === "raised_by_me"
                      ? "Disputes you submit will appear here."
                      : "Disputes raised against you will appear here."}
                </p>
                {!isAdmin && !showCreate && <button type="button" className={`${PRIMARY} mt-5`} onClick={beginCreate}><Plus className="h-4 w-4" aria-hidden="true" /> Raise a dispute</button>}
              </div>
            ) : (
              <>
              <ul className="grid gap-3.5">
  {disputes.map((dispute) => {
    const tone = STATUS_TONES[dispute.status];
    const filerName = displayName(dispute.raised_by);
    const raisedByMe = wasRaisedByRole(dispute.raised_by_role, role);
    return (
      <li key={dispute._id || dispute.dispute_reference}>
        <button
          type="button"
          onClick={() => loadDetail(dispute.dispute_reference)}
          className="group relative flex w-full items-center gap-4 overflow-hidden rounded-xl border border-[#E2E8F0] bg-white py-4 pl-5 pr-3.5 text-left shadow-sm transition duration-200 hover:border-[#FDBA74] hover:bg-[#FFF7ED]/40 hover:shadow-md focus:outline-none focus-visible:ring-4 focus-visible:ring-[#F97316]/25"
        >
          <span className={`absolute inset-y-0 left-0 w-1.5 ${tone?.bar || "bg-slate-300"}`} aria-hidden="true" />

          {/* Left: title + meta */}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="shrink-0 rounded-md bg-[#FFEDD5] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#9A3412]">
                {dispute.dispute_reference}
              </span>
              <h3 className="truncate text-sm font-bold text-[#0F172A] transition group-hover:text-[#C2410C]">
                {dispute.title || "Dispute"}
              </h3>
            </div>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#64748B]">
              <span className="truncate">{dispute.category}</span>
              <span className="text-[#CBD5E1]">·</span>
              <span>
                {isAdmin && filerName !== "—" ? `${filerName} (${formatRole(dispute.raised_by_role)})` : `Filed by ${formatRole(dispute.raised_by_role)}`}
              </span>
            </p>
          </div>

          {/* Right: status, date, arrow */}
          <div className="flex shrink-0 items-center gap-3">
            <div className="hidden text-right sm:block">
              <StatusPill status={dispute.status} />
              <p className="mt-1 flex items-center justify-end gap-1 text-[11px] text-[#64748B]">
                <Clock className="h-3 w-3" aria-hidden="true" />
                {formatDate(dispute.updated_at || dispute.created_at)}
              </p>
            </div>
            <div className="sm:hidden">
              <StatusPill status={dispute.status} />
            </div>
            <span className="grid h-7 w-7 place-items-center rounded-full bg-[#F1F5F9] text-[#94A3B8] transition group-hover:bg-[#EA580C] group-hover:text-white">
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
        </button>
      </li>
    );
  })}
</ul>
                {totalPages > 1 && (
                  <nav aria-label="Dispute pages" className="mt-6 flex items-center justify-center gap-3 border-t border-[#E2E8F0] pt-5">
                    <button type="button" className={SECONDARY} aria-label="Previous page" disabled={loading || currentPage <= 1} onClick={() => setPage(currentPage - 1)}><ChevronLeft className="h-4 w-4" aria-hidden="true" /> Previous</button>
                    <span className="rounded-full bg-[#F1F5F9] px-4 py-2 text-sm font-semibold text-[#475569]">{currentPage} / {totalPages}</span>
                    <button type="button" className={SECONDARY} aria-label="Next page" disabled={loading || currentPage >= totalPages} onClick={() => setPage(currentPage + 1)}>Next <ChevronRight className="h-4 w-4" aria-hidden="true" /></button>
                  </nav>
                )}
              </>
            )}
          </section>
        </>
      )}
    </div>
  );
}

function DisputeDetails({
  dispute,
  isAdmin,
  role,
  userId,
  busy,
  evidenceDescription,
  setEvidenceDescription,
  setEvidenceFiles,
  responseDrafts,
  setResponseDrafts,
  adminForms,
  setAdminForms,
  onEvidenceSubmit,
  onInformationResponse,
  onAction,
}) {
  const booking = dispute.booking_id;
  const service = dispute.service_id;
  const allowedTransitions = TRANSITIONS[dispute.status] || [];
  const customerId = getId(dispute.customer_id);
  const providerId = getId(dispute.provider_id);
  const closeDispute = dispute.status === "Resolved";
  const canResolve = allowedTransitions.includes("Resolved");
  const raisedByRole = dispute.raised_by_role;

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(340px,0.8fr)]">
      <div className="space-y-6">
        {/* Summary */}
        <section className={PANEL}>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="inline-flex rounded-md bg-[#FFEDD5] px-2 py-1 text-xs font-bold uppercase tracking-wide text-[#9A3412]">{dispute.dispute_reference}</p>
              <h2 className="mt-2.5 text-xl font-extrabold tracking-tight text-[#0F172A] sm:text-2xl">{dispute.title}</h2>
              <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[#64748B]">
                <Tag className="h-3.5 w-3.5" aria-hidden="true" /> {dispute.category}
                <span className="text-[#CBD5E1]">·</span>
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" /> Filed {formatDate(dispute.created_at)}
              </p>
              {!isAdmin && (
                <p className="mt-3 inline-flex flex-wrap items-center gap-1 rounded-full bg-[#FFF7ED] px-3 py-1 text-sm font-semibold text-[#9A3412]">
                  {wasRaisedByRole(raisedByRole, role) ? "You raised this dispute" : "This dispute was raised against you"}
                  <span className="font-normal text-[#64748B]"> · Filed by {formatRole(raisedByRole)}</span>
                </p>
              )}
            </div>
            <StatusPill status={dispute.status} />
          </div>

          <ProgressTrack status={dispute.status} />

          <div className="mt-6">
            <p className="mb-2 text-xs font-bold uppercase tracking-wide text-[#64748B]">Description</p>
            <p className="whitespace-pre-wrap rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-sm leading-6 text-[#334155]">{dispute.description}</p>
          </div>

          <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
            <MetaTile icon={Briefcase} label="Booking">{booking?.booking_reference || displayName(booking)}</MetaTile>
            <MetaTile icon={Layers} label="Service">{displayName(service)}</MetaTile>
            <MetaTile icon={User} label="Raised by">{displayName(dispute.raised_by)} ({formatRole(raisedByRole)})</MetaTile>
            {isAdmin && <MetaTile icon={ShieldAlert} label="Priority">{dispute.priority || "Medium"}</MetaTile>}
          </dl>

          {dispute.resolution?.outcome && (
            <div className="mt-6 flex gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white text-emerald-700 ring-1 ring-emerald-200">
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wide text-emerald-800">Resolution · {dispute.resolution.outcome}</p>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-emerald-950">{dispute.resolution.description}</p>
                {dispute.resolution.corrective_action && <p className="mt-2 text-sm text-emerald-900"><strong>Corrective action:</strong> {dispute.resolution.corrective_action}</p>}
              </div>
            </div>
          )}
        </section>

        {/* Evidence */}
        <section className={PANEL}>
          <SectionTitle icon={Paperclip} title="Evidence" count={dispute.evidence?.length || 0} />
          {dispute.evidence?.length ? (
            <ul className="mt-4 space-y-2.5">
              {dispute.evidence.map((item, index) => (
                <li key={`${item.public_id || item.file_name}-${index}`} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] p-3.5 transition hover:border-[#FDBA74] hover:bg-[#FFF7ED]/50">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-[#FFF7ED] text-[#EA580C]">
                      <FileText className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <a href={item.file_url} target="_blank" rel="noreferrer" className="block truncate text-sm font-semibold text-[#C2410C] underline decoration-[#FDBA74] underline-offset-2">{item.file_name || `Evidence ${index + 1}`}</a>
                      <p className="mt-0.5 text-xs text-[#64748B]">{item.description || "No description"} · {displayName(item.uploaded_by_role)} · {formatDate(item.uploaded_at)}</p>
                    </div>
                  </div>
                  <a href={item.file_url} target="_blank" rel="noreferrer" className={`${SECONDARY} !px-3 !py-1.5 !text-xs`}>Open file</a>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-4 rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] py-8 text-center">
              <Paperclip className="mx-auto h-6 w-6 text-[#94A3B8]" aria-hidden="true" />
              <p className="mt-2 text-sm text-[#64748B]">No evidence has been added.</p>
            </div>
          )}
          {!isAdmin && dispute.status !== "Closed" && (
            <form onSubmit={onEvidenceSubmit} className="mt-5 space-y-3 border-t border-[#E2E8F0] pt-5">
              <Field label="Add evidence (up to 5 files)">
                <input required type="file" multiple accept="image/*,.pdf,.doc,.docx,.txt" onChange={(event) => setEvidenceFiles(event.target.files)} className={`${INPUT} file:mr-3 file:rounded-lg file:border-0 file:bg-[#FFF7ED] file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-[#9A3412]`} />
              </Field>
              <Field label="Description (optional)">
                <input maxLength={500} className={INPUT} value={evidenceDescription} onChange={(event) => setEvidenceDescription(event.target.value)} placeholder="Briefly explain what these files show" />
              </Field>
              <button type="submit" className={PRIMARY} disabled={busy}>
                {busy ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Upload className="h-4 w-4" aria-hidden="true" />} Upload evidence
              </button>
            </form>
          )}
        </section>

        {isAdmin && <CaseActivity history={dispute.history} />}
      </div>

      <div className="space-y-6 xl:sticky xl:top-6">
        {isAdmin ? (
          <section className={PANEL}>
            <SectionTitle icon={Gavel} title="Investigation actions" />
            {allowedTransitions.length > 0 && (
              <form className="mt-5 space-y-3" onSubmit={(event) => {
                event.preventDefault();
                onAction(
                  () => disputeService.updateStatus(dispute.dispute_reference, adminForms.status, adminForms.statusDescription),
                  "Case status updated."
                );
              }}>
                <Field label="Move case to">
                  <select required className={INPUT} value={adminForms.status} onChange={(event) => setAdminForms({ ...adminForms, status: event.target.value })}>
                    <option value="">Choose next status</option>
                    {allowedTransitions.map((status) => <option key={status}>{status}</option>)}
                  </select>
                </Field>
                <Field label="Update note (optional)">
                  <input className={INPUT} value={adminForms.statusDescription} onChange={(event) => setAdminForms({ ...adminForms, statusDescription: event.target.value })} placeholder="Shown in case activity" />
                </Field>
                <button type="submit" className={`${PRIMARY} w-full`} disabled={busy || !adminForms.status}>Update status</button>
              </form>
            )}

            {canResolve && (
              <form className="mt-6 space-y-3 border-t border-[#E2E8F0] pt-5" onSubmit={(event) => {
                event.preventDefault();
                onAction(
                  () => disputeService.resolveDispute(dispute.dispute_reference, {
                    outcome: adminForms.outcome,
                    description: adminForms.resolutionDescription,
                    corrective_action: adminForms.correctiveAction,
                  }),
                  "Resolution recorded."
                );
              }}>
                <h4 className="flex items-center gap-2 text-sm font-bold text-[#334155]"><CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" /> Record resolution</h4>
                <Field label="Outcome">
                  <select className={INPUT} value={adminForms.outcome} onChange={(event) => setAdminForms({ ...adminForms, outcome: event.target.value })}>
                    {OUTCOMES.map((outcome) => <option key={outcome}>{outcome}</option>)}
                  </select>
                </Field>
                <Field label="Resolution details">
                  <textarea required rows={3} className={INPUT} value={adminForms.resolutionDescription} onChange={(event) => setAdminForms({ ...adminForms, resolutionDescription: event.target.value })} />
                </Field>
                <Field label="Corrective action (optional)">
                  <textarea rows={2} className={INPUT} value={adminForms.correctiveAction} onChange={(event) => setAdminForms({ ...adminForms, correctiveAction: event.target.value })} />
                </Field>
                <button type="submit" className={`${PRIMARY} w-full`} disabled={busy}>Resolve dispute</button>
              </form>
            )}

            {closeDispute && (
              <button type="button" className={`${PRIMARY} mt-5 w-full`} disabled={busy} onClick={() => onAction(() => disputeService.closeDispute(dispute.dispute_reference), "Dispute closed.")}>
                Close resolved case
              </button>
            )}

            {allowedTransitions.length === 0 && !closeDispute && (
              <p className="mt-4 rounded-xl bg-[#F8FAFC] p-4 text-sm text-[#64748B]">No further actions are available for this case.</p>
            )}
          </section>
        ) : null}

        {!isAdmin && dispute.investigation?.information_requests?.length > 0 && (
          <section className={PANEL}>
            <SectionTitle icon={MessageSquare} title="Information requested" count={dispute.investigation.information_requests.length} />
            <div className="mt-4 space-y-4">
              {dispute.investigation.information_requests.map((request) => {
                const isRecipient = getId(request.requested_from) === userId;
                return (
                  <div key={request._id} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                    <div className="flex items-start gap-3">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#EA580C] text-white">
                        <Gavel className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold leading-6 text-[#334155]">{request.message}</p>
                        <p className="mt-1 text-xs text-[#64748B]">Requested {formatDate(request.created_at)}{request.responded_at ? ` · Responded ${formatDate(request.responded_at)}` : ""}</p>
                      </div>
                    </div>
                    {request.response && <p className="ml-11 mt-3 whitespace-pre-wrap rounded-xl rounded-tl-sm border border-[#FFEDD5] bg-white p-3 text-sm text-[#334155]">{request.response}</p>}
                    {!request.responded_at && isRecipient && (
                      <form className="ml-11 mt-3 space-y-2" onSubmit={(event) => onInformationResponse(event, request._id)}>
                        <textarea required rows={3} className={INPUT} value={responseDrafts[request._id] || ""} onChange={(event) => setResponseDrafts({ ...responseDrafts, [request._id]: event.target.value })} placeholder="Write your response" />
                        <button type="submit" className={PRIMARY} disabled={busy}><Send className="h-4 w-4" aria-hidden="true" /> Send response</button>
                      </form>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {!isAdmin && <CaseActivity history={dispute.history} />}

        {isAdmin && dispute.status !== "Closed" && (
          <>
            <section className={PANEL}>
              <SectionTitle icon={MessageSquare} title="Request more information" />
              <form className="mt-4 space-y-3" onSubmit={(event) => {
                event.preventDefault();
                onAction(
                  () => disputeService.requestInformation(dispute.dispute_reference, adminForms.requestFrom, adminForms.requestMessage),
                  "Information request sent."
                );
              }}>
                <Field label="Request from">
                  <select required className={INPUT} value={adminForms.requestFrom} onChange={(event) => setAdminForms({ ...adminForms, requestFrom: event.target.value })}>
                    <option value="">Choose participant</option>
                    <option value={customerId}>Customer · {displayName(dispute.customer_id)}</option>
                    <option value={providerId}>Provider · {displayName(dispute.provider_id)}</option>
                  </select>
                </Field>
                <Field label="Question">
                  <textarea required rows={3} className={INPUT} value={adminForms.requestMessage} onChange={(event) => setAdminForms({ ...adminForms, requestMessage: event.target.value })} placeholder="What additional information is needed?" />
                </Field>
                <button type="submit" className={`${SECONDARY} w-full`} disabled={busy || !adminForms.requestFrom}><Send className="h-4 w-4" aria-hidden="true" /> Send request</button>
              </form>
            </section>
            <section className={PANEL}>
              <SectionTitle icon={Lock} title="Internal investigation" hint="Admins only" />
              <form className="mt-4 space-y-3" onSubmit={(event) => {
                event.preventDefault();
                onAction(() => disputeService.addNote(dispute.dispute_reference, adminForms.note), "Private note added.");
                setAdminForms({ ...adminForms, note: "" });
              }}>
                <Field label="Private note">
                  <textarea required rows={3} className={INPUT} value={adminForms.note} onChange={(event) => setAdminForms({ ...adminForms, note: event.target.value })} placeholder="Visible to administrators only" />
                </Field>
                <button type="submit" className={`${SECONDARY} w-full`} disabled={busy}><StickyNote className="h-4 w-4" aria-hidden="true" /> Add private note</button>
              </form>
              <form className="mt-6 space-y-3 border-t border-[#E2E8F0] pt-5" onSubmit={(event) => {
                event.preventDefault();
                onAction(() => disputeService.recordFindings(dispute.dispute_reference, adminForms.findings), "Investigation findings saved.");
              }}>
                <Field label="Findings">
                  <textarea rows={4} className={INPUT} value={adminForms.findings} onChange={(event) => setAdminForms({ ...adminForms, findings: event.target.value })} placeholder="Record the investigation findings" />
                </Field>
                <button type="submit" className={`${SECONDARY} w-full`} disabled={busy || !adminForms.findings.trim()}>Save findings</button>
              </form>
              {dispute.investigation?.internal_notes?.length > 0 && (
                <div className="mt-6 border-t border-[#E2E8F0] pt-5">
                  <h4 className="text-sm font-bold text-[#334155]">Private notes</h4>
                  <ul className="mt-3 space-y-2">
                    {dispute.investigation.internal_notes.map((note) => <li key={note._id} className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">{note.note}<p className="mt-1 text-xs text-amber-800">{formatDate(note.created_at)}</p></li>)}
                  </ul>
                </div>
              )}
              {dispute.investigation?.findings && (
                <p className="mt-5 rounded-xl border border-violet-200 bg-violet-50 p-3 text-sm leading-6 text-violet-950"><strong>Current findings:</strong> {dispute.investigation.findings}</p>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}

function CaseActivity({ history = [] }) {
  return (
    <section className={PANEL}>
      <SectionTitle icon={MessageSquare} title="Case activity" count={history.length} />
      {history.length ? (
        <ol className="relative mt-5 space-y-5 border-l-2 border-[#FFEDD5] pl-6">
          {history.slice().reverse().map((entry, index) => (
            <li key={entry._id || `${entry.action}-${index}`} className="relative">
              <span className={`absolute -left-[31px] top-1 h-3 w-3 rounded-full ring-4 ring-white ${index === 0 ? "bg-[#EA580C]" : "bg-[#FDBA74]"}`} />
              <div className="rounded-xl bg-[#F8FAFC] px-4 py-3">
                <p className="text-sm font-semibold text-[#0F172A]">{entry.description || entry.action}</p>
                <p className="mt-1 text-xs text-[#64748B]">{formatDate(entry.created_at)}{entry.performed_by_role ? ` · ${entry.performed_by_role}` : ""}</p>
              </div>
            </li>
          ))}
        </ol>
      ) : <p className="mt-4 text-sm text-[#64748B]">No activity recorded yet.</p>}
    </section>
  );
}