"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileText,
  LoaderCircle,
  Plus,
  RefreshCw,
  ShieldAlert,
  Upload,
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
const PAGE_SIZE = 10;
const PANEL = "rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm";
const INPUT = "w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] outline-none focus:border-[#EA580C] focus:ring-4 focus:ring-[#F97316]/15";
const PRIMARY = "inline-flex items-center justify-center gap-2 rounded-xl bg-[#EA580C] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#C2410C] disabled:cursor-not-allowed disabled:opacity-50";
const SECONDARY = "inline-flex items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm font-semibold text-[#334155] transition hover:border-[#F97316] hover:text-[#C2410C] disabled:opacity-50";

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

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
}

function StatusPill({ status }) {
  const tones = {
    Submitted: "bg-blue-50 text-blue-700",
    "Under Review": "bg-amber-50 text-amber-800",
    "In Investigation": "bg-violet-50 text-violet-700",
    Escalated: "bg-rose-50 text-rose-700",
    Resolved: "bg-emerald-50 text-emerald-700",
    Closed: "bg-slate-100 text-slate-600",
  };
  return (
    <span className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${tones[status] || "bg-slate-100 text-slate-700"}`}>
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
      const params = { page, limit: PAGE_SIZE, status: statusFilter, category: categoryFilter };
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
  }, [categoryFilter, isAdmin, page, statusFilter]);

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

  return (
    <div className="space-y-5 pb-12">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-[#FFEDD5] px-3 py-1 text-xs font-bold uppercase tracking-wide text-[#9A3412]">
            <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
            {isAdmin ? "Case management" : "Resolution center"}
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
            {isAdmin ? "Dispute management" : role === "provider" ? "Dispute responses" : "Disputes & claims"}
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            {isAdmin
              ? "Review claims, track investigations, and record fair resolutions."
              : "Follow your case, share supporting evidence, and respond to information requests."}
          </p>
        </div>
        {!isAdmin && !selected && (
          <button type="button" className={PRIMARY} onClick={beginCreate}>
            <Plus className="h-4 w-4" aria-hidden="true" /> Raise a dispute
          </button>
        )}
        {selected && (
          <button type="button" className={SECONDARY} onClick={() => { setSelected(null); setNotice(""); setError(""); }}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to disputes
          </button>
        )}
      </header>

      {notice && (
        <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" /> {notice}
        </div>
      )}
      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" /> {error}
        </div>
      )}

      {isAdmin && !selected && (
        <section aria-label="Dispute statistics" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className={`${PANEL} p-4`}>
            <p className="text-xs font-bold uppercase tracking-wide text-[#64748B]">All cases</p>
            <p className="mt-2 text-2xl font-extrabold text-[#0F172A]">{statistics?.total ?? "—"}</p>
          </div>
          {["Submitted", "In Investigation", "Resolved"].map((status) => (
            <div className={`${PANEL} p-4`} key={status}>
              <p className="text-xs font-bold uppercase tracking-wide text-[#64748B]">{status}</p>
              <p className="mt-2 text-2xl font-extrabold text-[#0F172A]">{statsByStatus.get(status) || 0}</p>
            </div>
          ))}
        </section>
      )}

      {showCreate && !isAdmin && !selected && (
        <section className={PANEL}>
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[#0F172A]">Tell us what happened</h2>
              <p className="mt-1 text-sm text-[#64748B]">Choose the related booking and explain the issue clearly.</p>
            </div>
            <button type="button" aria-label="Close form" className={SECONDARY} onClick={() => setShowCreate(false)}>Close</button>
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
            <Field label="Title">
              <input required maxLength={150} className={INPUT} value={createForm.title} onChange={(event) => setCreateForm({ ...createForm, title: event.target.value })} placeholder="Summarize your concern" />
            </Field>
            <div className="md:col-span-2">
              <Field label="Description">
                <textarea required minLength={1} maxLength={5000} rows={4} className={INPUT} value={createForm.description} onChange={(event) => setCreateForm({ ...createForm, description: event.target.value })} placeholder="Include relevant dates, what was agreed, and how you would like us to help." />
              </Field>
              <p className="mt-1 text-right text-xs text-[#64748B]">{createForm.description.length}/5000</p>
            </div>
            <div className="flex flex-wrap gap-2 md:col-span-2">
              <button type="submit" className={PRIMARY} disabled={busy || bookingsLoading || !bookingsForForm.length}>
                {busy && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />} Submit dispute
              </button>
              <button type="button" className={SECONDARY} onClick={() => setShowCreate(false)}>Cancel</button>
            </div>
          </form>
        </section>
      )}

      {selected ? (
        detailLoading ? (
          <div className={`${PANEL} flex items-center justify-center gap-2 py-12 text-sm text-[#64748B]`}>
            <LoaderCircle className="h-5 w-5 animate-spin" aria-hidden="true" /> Loading dispute…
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
          <section aria-label="Dispute filters" className={`${PANEL} flex flex-wrap items-end gap-3`}>
            <Field label="Status">
              <select className={`${INPUT} min-w-44`} value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }}>
                <option value="">All statuses</option>
                {STATUSES.map((status) => <option key={status}>{status}</option>)}
              </select>
            </Field>
            {isAdmin && (
              <Field label="Category">
                <select className={`${INPUT} min-w-48`} value={categoryFilter} onChange={(event) => { setCategoryFilter(event.target.value); setPage(1); }}>
                  <option value="">All categories</option>
                  {CATEGORIES.map((category) => <option key={category}>{category}</option>)}
                </select>
              </Field>
            )}
            <button type="button" className={SECONDARY} onClick={fetchList} disabled={loading}>
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" /> Refresh
            </button>
          </section>

          <section className={PANEL} aria-live="polite">
            {loading ? (
              <div className="flex items-center justify-center gap-2 py-12 text-sm text-[#64748B]">
                <LoaderCircle className="h-5 w-5 animate-spin" aria-hidden="true" /> Loading disputes…
              </div>
            ) : disputes.length === 0 ? (
              <div className="py-12 text-center">
                <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-[#FFF7ED] text-[#EA580C]">
                  <ShieldAlert className="h-6 w-6" aria-hidden="true" />
                </div>
                <h2 className="mt-4 font-bold text-[#0F172A]">No disputes found</h2>
                <p className="mt-1 text-sm text-[#64748B]">{isAdmin ? "Cases will appear here when a customer or provider submits one." : "Your submitted disputes and their latest updates will appear here."}</p>
                {!isAdmin && !showCreate && <button type="button" className={`${PRIMARY} mt-4`} onClick={beginCreate}><Plus className="h-4 w-4" aria-hidden="true" /> Raise a dispute</button>}
              </div>
            ) : (
              <>
                <div className="divide-y divide-[#E2E8F0]">
                  {disputes.map((dispute) => (
                    <button
                      type="button"
                      key={dispute._id || dispute.dispute_reference}
                      onClick={() => loadDetail(dispute.dispute_reference)}
                      className="flex w-full flex-wrap items-center justify-between gap-4 py-4 text-left first:pt-0 last:pb-0 hover:bg-[#FFF7ED]/60"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-[#0F172A]">{dispute.title || "Dispute"}</span>
                          <StatusPill status={dispute.status} />
                        </div>
                        <p className="mt-1 text-xs font-semibold text-[#9A3412]">{dispute.dispute_reference} <span className="mx-1 text-[#CBD5E1]">·</span> {dispute.category}</p>
                        <p className="mt-1 text-xs text-[#64748B]">
                          Filed by {isAdmin ? `${displayName(dispute.raised_by)} · ` : ""}
                          {formatRole(dispute.raised_by_role)}
                          {!isAdmin && (
                            <span className="font-semibold text-[#334155]">
                              {" · "}{dispute.raised_by_role === role ? "You raised this" : "Raised against you"}
                            </span>
                          )}
                        </p>
                      </div>
                      <div className="flex items-center gap-3 text-right">
                        <div>
                          <p className="text-xs text-[#64748B]">Updated</p>
                          <p className="mt-1 text-xs font-semibold text-[#334155]">{formatDate(dispute.updated_at || dispute.created_at)}</p>
                        </div>
                        <ChevronRight className="h-4 w-4 text-[#94A3B8]" aria-hidden="true" />
                      </div>
                    </button>
                  ))}
                </div>
                {totalPages > 1 && (
                  <nav aria-label="Dispute pages" className="mt-5 flex items-center justify-center gap-3 border-t border-[#E2E8F0] pt-4">
                    <button type="button" className={SECONDARY} aria-label="Previous page" disabled={loading || currentPage <= 1} onClick={() => setPage(currentPage - 1)}><ChevronLeft className="h-4 w-4" aria-hidden="true" /> Previous</button>
                    <span className="text-sm font-semibold text-[#475569]">{currentPage} / {totalPages}</span>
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
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(320px,0.8fr)]">
      <div className="space-y-5">
        <section className={PANEL}>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-[#9A3412]">{dispute.dispute_reference}</p>
              <h2 className="mt-1 text-xl font-extrabold text-[#0F172A]">{dispute.title}</h2>
              <p className="mt-2 text-sm text-[#64748B]">{dispute.category} <span className="mx-1">·</span> Filed {formatDate(dispute.created_at)}</p>
              {!isAdmin && (
                <p className="mt-2 text-sm font-semibold text-[#9A3412]">
                  {raisedByRole === role ? "You raised this dispute" : "This dispute was raised against you"}
                  <span className="font-normal text-[#64748B]"> · Filed by {formatRole(raisedByRole)}</span>
                </p>
              )}
            </div>
            <StatusPill status={dispute.status} />
          </div>
          <p className="mt-5 whitespace-pre-wrap rounded-xl bg-[#F8FAFC] p-4 text-sm leading-6 text-[#334155]">{dispute.description}</p>
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <div><dt className="text-xs font-semibold text-[#64748B]">Booking</dt><dd className="mt-1 font-semibold text-[#0F172A]">{booking?.booking_reference || displayName(booking)}</dd></div>
            <div><dt className="text-xs font-semibold text-[#64748B]">Service</dt><dd className="mt-1 font-semibold text-[#0F172A]">{displayName(service)}</dd></div>
            <div><dt className="text-xs font-semibold text-[#64748B]">Raised by</dt><dd className="mt-1 font-semibold text-[#0F172A]">{displayName(dispute.raised_by)} ({formatRole(raisedByRole)})</dd></div>
            {isAdmin && <div><dt className="text-xs font-semibold text-[#64748B]">Priority</dt><dd className="mt-1 font-semibold text-[#0F172A]">{dispute.priority || "Medium"}</dd></div>}
          </dl>
          {dispute.resolution?.outcome && (
            <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
              <p className="text-xs font-bold uppercase tracking-wide text-emerald-800">Resolution · {dispute.resolution.outcome}</p>
              <p className="mt-2 whitespace-pre-wrap text-sm text-emerald-950">{dispute.resolution.description}</p>
              {dispute.resolution.corrective_action && <p className="mt-2 text-sm text-emerald-900"><strong>Corrective action:</strong> {dispute.resolution.corrective_action}</p>}
            </div>
          )}
        </section>

        <section className={PANEL}>
          <h3 className="flex items-center gap-2 font-bold text-[#0F172A]"><FileText className="h-4 w-4 text-[#EA580C]" aria-hidden="true" /> Evidence ({dispute.evidence?.length || 0})</h3>
          {dispute.evidence?.length ? (
            <ul className="mt-3 divide-y divide-[#E2E8F0]">
              {dispute.evidence.map((item, index) => (
                <li key={`${item.public_id || item.file_name}-${index}`} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <a href={item.file_url} target="_blank" rel="noreferrer" className="text-sm font-semibold text-[#C2410C] underline decoration-[#FDBA74] underline-offset-2">{item.file_name || `Evidence ${index + 1}`}</a>
                    <p className="mt-1 text-xs text-[#64748B]">{item.description || "No description"} · {displayName(item.uploaded_by_role)} · {formatDate(item.uploaded_at)}</p>
                  </div>
                  <a href={item.file_url} target="_blank" rel="noreferrer" className={SECONDARY}>Open file</a>
                </li>
              ))}
            </ul>
          ) : <p className="mt-3 text-sm text-[#64748B]">No evidence has been added.</p>}
          {!isAdmin && dispute.status !== "Closed" && (
            <form onSubmit={onEvidenceSubmit} className="mt-4 space-y-3 border-t border-[#E2E8F0] pt-4">
              <Field label="Add evidence (up to 5 files)">
                <input required type="file" multiple accept="image/*,.pdf,.doc,.docx,.txt" onChange={(event) => setEvidenceFiles(event.target.files)} className={`${INPUT} file:mr-3 file:rounded-lg file:border-0 file:bg-[#FFF7ED] file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-[#9A3412]`} />
              </Field>
              <Field label="Description (optional)">
                <input maxLength={500} className={INPUT} value={evidenceDescription} onChange={(event) => setEvidenceDescription(event.target.value)} placeholder="Briefly explain what these files show" />
              </Field>
              <button type="submit" className={PRIMARY} disabled={busy}><Upload className="h-4 w-4" aria-hidden="true" /> Upload evidence</button>
            </form>
          )}
        </section>

        <section className={PANEL}>
          <h3 className="font-bold text-[#0F172A]">Case activity</h3>
          {dispute.history?.length ? (
            <ol className="mt-4 space-y-4 border-l-2 border-[#FFEDD5] pl-4">
              {dispute.history.slice().reverse().map((entry, index) => (
                <li key={entry._id || `${entry.action}-${index}`} className="relative">
                  <span className="absolute -left-[22px] top-1 h-2.5 w-2.5 rounded-full bg-[#EA580C] ring-4 ring-white" />
                  <p className="text-sm font-semibold text-[#0F172A]">{entry.description || entry.action}</p>
                  <p className="mt-1 text-xs text-[#64748B]">{formatDate(entry.created_at)}{entry.performed_by_role ? ` · ${entry.performed_by_role}` : ""}</p>
                </li>
              ))}
            </ol>
          ) : <p className="mt-3 text-sm text-[#64748B]">No activity recorded yet.</p>}
        </section>
      </div>

      <div className="space-y-5">
        {isAdmin ? (
          <section className={PANEL}>
            <h3 className="font-bold text-[#0F172A]">Investigation actions</h3>
            {allowedTransitions.length > 0 && (
              <form className="mt-4 space-y-3" onSubmit={(event) => {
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
                <button type="submit" className={PRIMARY} disabled={busy || !adminForms.status}>Update status</button>
              </form>
            )}

            {canResolve && (
              <form className="mt-5 space-y-3 border-t border-[#E2E8F0] pt-4" onSubmit={(event) => {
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
                <h4 className="text-sm font-bold text-[#334155]">Record resolution</h4>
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
                <button type="submit" className={PRIMARY} disabled={busy}>Resolve dispute</button>
              </form>
            )}

            {closeDispute && (
              <button type="button" className={`${PRIMARY} mt-4 w-full`} disabled={busy} onClick={() => onAction(() => disputeService.closeDispute(dispute.dispute_reference), "Dispute closed.")}>
                Close resolved case
              </button>
            )}
          </section>
        ) : null}

        {!isAdmin && dispute.investigation?.information_requests?.length > 0 && (
          <section className={PANEL}>
            <h3 className="font-bold text-[#0F172A]">Information requested</h3>
            <div className="mt-3 space-y-4">
              {dispute.investigation.information_requests.map((request) => {
                const isRecipient = getId(request.requested_from) === userId;
                return (
                  <div key={request._id} className="rounded-xl bg-[#F8FAFC] p-4">
                    <p className="text-sm font-semibold text-[#334155]">{request.message}</p>
                    <p className="mt-1 text-xs text-[#64748B]">Requested {formatDate(request.created_at)}{request.responded_at ? ` · Responded ${formatDate(request.responded_at)}` : ""}</p>
                    {request.response && <p className="mt-3 whitespace-pre-wrap rounded-lg bg-white p-3 text-sm text-[#334155]">{request.response}</p>}
                    {!request.responded_at && isRecipient && (
                      <form className="mt-3 space-y-2" onSubmit={(event) => onInformationResponse(event, request._id)}>
                        <textarea required rows={3} className={INPUT} value={responseDrafts[request._id] || ""} onChange={(event) => setResponseDrafts({ ...responseDrafts, [request._id]: event.target.value })} placeholder="Write your response" />
                        <button type="submit" className={PRIMARY} disabled={busy}>Send response</button>
                      </form>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {isAdmin && dispute.status !== "Closed" && (
          <>
            <section className={PANEL}>
              <h3 className="font-bold text-[#0F172A]">Request more information</h3>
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
                <button type="submit" className={SECONDARY} disabled={busy || !adminForms.requestFrom}>Send request</button>
              </form>
            </section>
            <section className={PANEL}>
              <h3 className="font-bold text-[#0F172A]">Internal investigation</h3>
              <form className="mt-4 space-y-3" onSubmit={(event) => {
                event.preventDefault();
                onAction(() => disputeService.addNote(dispute.dispute_reference, adminForms.note), "Private note added.");
                setAdminForms({ ...adminForms, note: "" });
              }}>
                <Field label="Private note">
                  <textarea required rows={3} className={INPUT} value={adminForms.note} onChange={(event) => setAdminForms({ ...adminForms, note: event.target.value })} placeholder="Visible to administrators only" />
                </Field>
                <button type="submit" className={SECONDARY} disabled={busy}>Add private note</button>
              </form>
              <form className="mt-5 space-y-3 border-t border-[#E2E8F0] pt-4" onSubmit={(event) => {
                event.preventDefault();
                onAction(() => disputeService.recordFindings(dispute.dispute_reference, adminForms.findings), "Investigation findings saved.");
              }}>
                <Field label="Findings">
                  <textarea rows={4} className={INPUT} value={adminForms.findings} onChange={(event) => setAdminForms({ ...adminForms, findings: event.target.value })} placeholder="Record the investigation findings" />
                </Field>
                <button type="submit" className={SECONDARY} disabled={busy || !adminForms.findings.trim()}>Save findings</button>
              </form>
              {dispute.investigation?.internal_notes?.length > 0 && (
                <div className="mt-5 border-t border-[#E2E8F0] pt-4">
                  <h4 className="text-sm font-bold text-[#334155]">Private notes</h4>
                  <ul className="mt-2 space-y-2">
                    {dispute.investigation.internal_notes.map((note) => <li key={note._id} className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950">{note.note}<p className="mt-1 text-xs text-amber-800">{formatDate(note.created_at)}</p></li>)}
                  </ul>
                </div>
              )}
              {dispute.investigation?.findings && (
                <p className="mt-4 rounded-lg bg-violet-50 p-3 text-sm text-violet-950"><strong>Current findings:</strong> {dispute.investigation.findings}</p>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}
