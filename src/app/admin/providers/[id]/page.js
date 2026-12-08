"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { providerService, ApiError } from "@/services/providerService";
import StatusBadge from "@/components/provider/StatusBadge";
import ChangeStatusModal from "@/components/provider/ChangeStatusModal";

function Row({ label, value }) {
  return (
    <div className="grid grid-cols-3 gap-4 border-b border-[#E2E8F0] py-2.5 text-sm last:border-0">
      <dt className="text-[#64748B]">{label}</dt>
      <dd className="col-span-2 break-words text-[#0F172A]">{value || "Not provided"}</dd>
    </div>
  );
}

const card = "rounded-xl border border-[#E2E8F0] bg-white p-5";

export default function AdminProviderDetailPage() {
  const { id } = useParams();
  const [p, setP] = useState(null);
  const [error, setError] = useState("");
  const [docError, setDocError] = useState("");
  const [openingDoc, setOpeningDoc] = useState("");
  const [reason, setReason] = useState("");
  const [reviewError, setReviewError] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const [showStatus, setShowStatus] = useState(false);

  useEffect(() => {
    providerService.getProviderDetail(id).then(setP).catch((e) => setError(e.message));
  }, [id]);

  if (error) return <p role="alert" className="rounded-lg bg-[#FEF2F2] px-4 py-3 text-sm text-[#DC2626]">{error}</p>;
  if (!p) return <p className="text-sm text-[#64748B]">Loading provider...</p>;

  const isBusiness = p.provider_type === "Business";
  const name = isBusiness && p.business_name ? p.business_name : `${p.first_name || ""} ${p.last_name || ""}`.trim();
  const reviewable = ["Pending", "Under Review"].includes(p.verification_status) && p.documents.length > 0;

  const openDoc = async (docId) => {
    setDocError("");
    setOpeningDoc(docId);
    try {
      await providerService.openDocument(p.id, docId);
    } catch (err) {
      setDocError(err.message);
    } finally {
      setOpeningDoc("");
    }
  };

  const review = async (action) => {
    setReviewError("");
    if (action === "reject" && reason.trim().length < 3) return setReviewError("Enter a reason (at least 3 characters) so the provider knows what to fix.");
    setReviewing(true);
    try {
      const updated = await providerService.reviewVerification(p.id, { action, reason: reason.trim() || undefined });
      setP(updated);
      setReason("");
    } catch (err) {
      setReviewError(err instanceof ApiError ? err.fieldErrors[0]?.message || err.message : "Something went wrong. Try again.");
    } finally {
      setReviewing(false);
    }
  };

  return (
    <div className="max-w-5xl space-y-5">
      <p className="text-sm text-[#64748B]">
        <Link href="/admin/providers" className="hover:underline">Manage Providers</Link> &rsaquo; {name}
      </p>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">{name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
            <span className="text-[#64748B]">Account</span><StatusBadge value={p.account_status} />
            <span className="ml-2 text-[#64748B]">Verification</span><StatusBadge value={p.verification_status} />
          </div>
        </div>
        <button onClick={() => setShowStatus(true)} className="rounded-lg border border-[#F97316] bg-white px-5 py-2 text-sm font-semibold text-[#0F172A] hover:bg-[#FFF7ED]">Change status</button>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className={card}>
          <h2 className="mb-2 text-base font-bold text-[#0F172A]">Profile</h2>
          <dl>
            <Row label="Type" value={p.provider_type} />
            <Row label="Contact name" value={`${p.first_name || ""} ${p.last_name || ""}`.trim()} />
            <Row label="Email" value={p.email} />
            <Row label="Phone" value={p.phone_number} />
            {isBusiness && <Row label="Business name" value={p.business_name} />}
            {isBusiness && <Row label="Registration no." value={p.registration_number} />}
            <Row label="Experience" value={`${p.years_of_experience} ${p.years_of_experience === 1 ? "year" : "years"}`} />
            <Row label="Service area" value={[p.area, p.district, p.city].filter(Boolean).join(", ")} />
            <Row label="About" value={p.bio} />
          </dl>
        </section>

        <section className={card}>
          <h2 className="mb-2 text-base font-bold text-[#0F172A]">Verification documents</h2>
          {p.verification_rejection_reason && p.verification_status === "Rejected" && (
            <p className="mb-3 rounded-lg bg-[#FEF2F2] px-3 py-2 text-sm text-[#DC2626]">Rejected: {p.verification_rejection_reason}</p>
          )}
          {docError && <p role="alert" className="mb-3 rounded-lg bg-[#FEF2F2] px-3 py-2 text-sm text-[#DC2626]">{docError}</p>}
          {p.documents.length === 0 ? (
            <p className="text-sm text-[#64748B]">No documents submitted yet.</p>
          ) : (
            <ul className="divide-y divide-[#E2E8F0] text-sm">
              {p.documents.map((d) => (
                <li key={d.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-semibold text-[#0F172A]">{d.label}</p>
                    <p className="text-xs text-[#64748B]">Uploaded {new Date(d.uploaded_at).toLocaleDateString()}</p>
                  </div>
                  <button onClick={() => openDoc(d.id)} disabled={openingDoc === d.id} className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-[#FFF7ED] disabled:opacity-60">
                    {openingDoc === d.id ? "Opening..." : "View"}
                  </button>
                </li>
              ))}
            </ul>
          )}

          {reviewable && (
            <div className="mt-4 border-t border-[#E2E8F0] pt-4">
              {reviewError && <p role="alert" className="mb-3 rounded-lg bg-[#FEF2F2] px-3 py-2 text-sm text-[#DC2626]">{reviewError}</p>}
              <label htmlFor="reject-reason" className="mb-1.5 block text-xs font-semibold text-[#0F172A]">Reason (required to reject)</label>
              <input id="reject-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Tell the provider what to fix"
                className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#F97316]" />
              <div className="mt-3 flex gap-3">
                <button onClick={() => review("approve")} disabled={reviewing} className="rounded-lg bg-[#F97316] px-5 py-2 text-sm font-semibold text-[#0F172A] hover:bg-[#EA580C] disabled:opacity-60">Approve</button>
                <button onClick={() => review("reject")} disabled={reviewing} className="rounded-lg border border-[#DC2626] bg-white px-5 py-2 text-sm font-semibold text-[#DC2626] hover:bg-[#FEF2F2] disabled:opacity-60">Reject</button>
              </div>
            </div>
          )}
        </section>
      </div>

      <section className={card}>
        <h2 className="mb-2 text-base font-bold text-[#0F172A]">Status history</h2>
        {p.status_history.length === 0 ? (
          <p className="text-sm text-[#64748B]">No changes recorded yet.</p>
        ) : (
          <ul className="divide-y divide-[#E2E8F0] text-sm">
            {p.status_history.map((h, i) => (
              <li key={i} className="py-2.5">
                <p className="text-[#0F172A]">
                  <span className="font-semibold">{h.type === "account" ? "Account" : "Verification"}:</span> {h.from || "-"} &rarr; {h.to}
                  {h.reason ? <span className="text-[#64748B]"> | {h.reason}</span> : null}
                </p>
                <p className="text-xs text-[#64748B]">{h.by_name || "System"} | {new Date(h.at).toLocaleString()}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {showStatus && (
        <ChangeStatusModal
          provider={{ id: p.id, name, account_status: p.account_status, verification_status: p.verification_status }}
          onClose={() => setShowStatus(false)}
          onDone={(updated) => { setP(updated); setShowStatus(false); }}
        />
      )}
    </div>
  );
}