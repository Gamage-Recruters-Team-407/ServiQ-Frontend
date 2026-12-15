"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { providerService, ApiError } from "@/services/providerService";
import StatusBadge from "@/components/provider/StatusBadge";

const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "application/pdf"];

function Banner({ tone = "info", children }) {
  const tones = { info: "border-[#FDBA74] bg-[#FFEDD5]", error: "border-[#DC2626] bg-[#FEF2F2]", ok: "border-[#15803D] bg-[#DCFCE7]" };
  return <div className={`rounded-xl border px-4 py-3 text-sm text-[#0F172A] ${tones[tone]}`}>{children}</div>;
}

function DocCard({ slot, file, error, onPick, onClear }) {
  // Accepted in the last review: kept as it is, nothing to upload
  if (slot.state === "accepted") {
    return (
      <div className="rounded-xl border-2 border-[#BBF7D0] bg-[#F0FDF4] p-4 text-center">
        <p className="text-sm font-bold text-[#0F172A]">{slot.label}</p>
        <p className="mb-3 text-xs text-[#64748B]">Checked by our team</p>
        <span className="inline-block rounded-full bg-[#DCFCE7] px-3 py-1 text-xs font-semibold text-[#15803D]">✓ Accepted</span>
        <p className="mt-3 text-xs text-[#64748B]">No need to upload this again.</p>
      </div>
    );
  }
  const redo = slot.state === "redo";
  const state = error ? "border-[#DC2626] bg-[#FEF2F2]" : file ? "border-[#15803D] bg-[#F0FDF4]" : redo ? "border-[#DC2626] bg-[#FEF2F2]" : "border-dashed border-[#FDBA74] bg-[#FFF7ED]";
  const needed = redo || slot.required;
  return (
    <div className={`rounded-xl border-2 p-4 text-center ${state}`}>
      <p className="text-sm font-bold text-[#0F172A]">{slot.label}</p>
      <p className="mb-3 text-xs text-[#64748B]">{slot.hint}</p>
      {file && <p className="mb-2 break-all text-xs font-semibold text-[#15803D]">{file.name}</p>}
      <div className="flex items-center justify-center gap-2">
        <label className="cursor-pointer rounded-lg border border-[#F97316] bg-white px-4 py-1.5 text-sm font-semibold text-[#0F172A] hover:bg-[#FFF7ED]">
          {file ? "Replace" : "Upload file"}
          <input type="file" accept=".jpg,.jpeg,.png,.pdf" className="sr-only" onChange={(e) => { onPick(slot.key, e.target.files?.[0]); e.target.value = ""; }} />
        </label>
        {file && <button type="button" onClick={() => onClear(slot.key)} className="text-sm font-semibold text-[#DC2626] underline">Remove</button>}
      </div>
      <span className={`mt-3 inline-block rounded-full px-3 py-0.5 text-xs font-semibold ${redo ? "bg-[#FEE2E2] text-[#DC2626]" : needed ? "bg-[#FFEDD5] text-[#B45309]" : "bg-[#F1F5F9] text-[#64748B]"}`}>
        {redo ? "Rejected: upload again" : needed ? "Required" : "Optional"}
      </span>
      {error && <p role="alert" className="mt-2 text-xs text-[#DC2626]">{error}</p>}
    </div>
  );
}

// Progress steps: done / current / failed / todo
function Steps({ ver }) {
  const status = ver.verification_status;
  const submitted = ver.documents.length > 0 && status !== "Not Submitted";
  const reviewDone = ["Verified", "Rejected"].includes(status);
  const steps = [
    { label: "Profile completed", hint: "Your business and service details", state: ver.profile_completed ? "done" : "current" },
    { label: "Documents submitted", hint: "ID, address and other documents", state: submitted ? "done" : ver.profile_completed ? "current" : "todo" },
    {
      label: status === "Rejected" ? "Review: changes needed" : "Admin review",
      hint: status === "Rejected" ? "Upload the rejected documents again" : "An admin checks your documents",
      state: status === "Rejected" ? "failed" : reviewDone ? "done" : submitted ? "current" : "todo"
    },
    { label: "Verified", hint: "Customers can find and book you", state: status === "Verified" ? "done" : "todo" }
  ];
  const dot = {
    done: "bg-[#15803D] text-white",
    current: "bg-[#F97316] text-[#0F172A]",
    failed: "bg-[#DC2626] text-white",
    todo: "bg-[#F1F5F9] text-[#64748B]"
  };
  return (
    <ol className="space-y-0">
      {steps.map((st, i) => (
        <li key={st.label} className="relative flex gap-3 pb-5 last:pb-0">
          {i < steps.length - 1 && <span className="absolute left-[13px] top-7 h-[calc(100%-28px)] w-0.5 bg-[#E2E8F0]" aria-hidden="true" />}
          <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${dot[st.state]}`}>
            {st.state === "done" ? "✓" : st.state === "failed" ? "!" : i + 1}
          </span>
          <div>
            <p className={`text-sm font-semibold ${st.state === "todo" ? "text-[#64748B]" : "text-[#0F172A]"}`}>{st.label}</p>
            <p className="text-xs text-[#64748B]">{st.hint}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

const REVIEW_BADGE = {
  Valid: ["bg-[#DCFCE7] text-[#15803D]", "Accepted"],
  Invalid: ["bg-[#FEE2E2] text-[#DC2626]", "Rejected"]
};

export default function ProviderVerificationPage() {
  const [ver, setVer] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [files, setFiles] = useState({});
  const [errors, setErrors] = useState({});
  const [consent, setConsent] = useState(false);
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [openingId, setOpeningId] = useState("");
  const [docError, setDocError] = useState("");

  const load = useCallback(() => {
    providerService.getMyVerification().then(setVer).catch((e) => setLoadError(e.message));
  }, []);
  useEffect(() => { load(); }, [load]);

  if (loadError) return <p role="alert" className="rounded-lg bg-[#FEF2F2] px-4 py-3 text-sm text-[#DC2626]">{loadError}</p>;
  if (!ver) return <p className="text-sm text-[#64748B]">Loading...</p>;

  const pick = (key, file) => {
    if (!file) return;
    if (!TYPES.includes(file.type)) return setErrors((e) => ({ ...e, [key]: "Upload a JPG, PNG or PDF file." }));
    if (file.size > MAX_BYTES) return setErrors((e) => ({ ...e, [key]: "File must be 5MB or smaller." }));
    setErrors((e) => ({ ...e, [key]: "" }));
    setFiles((f) => ({ ...f, [key]: file }));
  };
  const clear = (key) => setFiles((f) => { const n = { ...f }; delete n[key]; return n; });

  const mustUpload = (s) => (s.must_upload !== undefined ? s.must_upload : s.required);
  const requiredMissing = ver.slots.filter((s) => mustUpload(s) && !files[s.key]);
  const redoSlots = ver.slots.filter((s) => s.state === "redo");
  const canSubmit = requiredMissing.length === 0 && consent && !submitting;

  const submit = async (e) => {
    e.preventDefault();
    setFormError("");
    const form = new FormData();
    ver.slots.forEach((s) => { if (files[s.key] && s.state !== "accepted") form.append(s.key, files[s.key]); });
    setSubmitting(true);
    try {
      const updated = await providerService.submitVerification(form);
      setVer(updated);
      setFiles({});
      setConsent(false);
    } catch (err) {
      if (err instanceof ApiError) {
        const fe = {};
        err.fieldErrors.forEach((f) => { if (f.field) fe[f.field] = f.message; });
        setErrors((prev) => ({ ...prev, ...fe }));
        setFormError(err.message);
      } else setFormError("Something went wrong. Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const status = ver.verification_status;

  const viewDoc = async (docId) => {
    setDocError("");
    setOpeningId(docId);
    try {
      await providerService.openMyDocument(docId);
    } catch (err) {
      setDocError(err.message || "Could not open the document.");
    } finally {
      setOpeningId("");
    }
  };

  return (
    <div className="w-full space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Verify your identity</h1>
          <p className="mb-2 text-sm text-[#64748B]">
            <Link href="/provider/profile" className="hover:underline">Profile</Link> &rsaquo; Verification
          </p>
          <p className="text-sm">Status: <StatusBadge value={status} /></p>
        </div>
        <Link href="/provider/profile" className="rounded-lg bg-[#F97316] px-5 py-2 text-sm font-semibold text-[#0F172A] hover:bg-[#EA580C]">
          &larr; Back to profile
        </Link>
      </div>

      {status === "Verified" && <Banner tone="ok">Your account is verified. You can now accept bookings.</Banner>}
      {["Pending", "Under Review"].includes(status) && (
        <Banner>Your documents are being reviewed. You will see the result here and on your profile.</Banner>
      )}
      {status === "Rejected" && (
        <Banner tone="error">
          Your verification was rejected{ver.rejection_reason ? `: ${ver.rejection_reason}.` : "."}{" "}
          {redoSlots.length > 0
            ? `Upload only ${redoSlots.map((s) => s.label).join(", ")} again. Your other documents were accepted.`
            : "Upload your documents again below."}
        </Banner>
      )}
      {!ver.profile_completed && status !== "Verified" && (
        <Banner>Complete your profile before submitting documents. <Link href="/provider/profile/edit" className="font-semibold underline">Complete your profile</Link></Banner>
      )}

      {ver.documents.length > 0 && !ver.can_submit && (
        <div className="grid gap-5 lg:grid-cols-3">
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 sm:p-6 lg:col-span-2">
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-base font-bold text-[#0F172A]">Submitted documents</h2>
            <p className="text-xs text-[#64748B]">Only you and ServiQ administrators can open these files.</p>
          </div>
          {docError && <p role="alert" className="mb-4 rounded-lg border border-[#DC2626] bg-[#FEF2F2] px-4 py-3 text-sm text-[#DC2626]">{docError}</p>}
          <ul className="divide-y divide-[#E2E8F0] text-sm">
            {ver.documents.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span className="flex items-center gap-2 font-medium text-[#0F172A]">
                  {d.label}
                  {REVIEW_BADGE[d.review_status] && (
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${REVIEW_BADGE[d.review_status][0]}`}>{REVIEW_BADGE[d.review_status][1]}</span>
                  )}
                </span>
                <div className="flex items-center gap-4">
                  <span className="text-[#64748B]">{new Date(d.uploaded_at).toLocaleDateString()}</span>
                  <button type="button" onClick={() => viewDoc(d.id)} disabled={openingId === d.id}
                    className="rounded-md border border-[#F97316] bg-white px-3 py-1 text-xs font-semibold text-[#0F172A] hover:bg-[#FFF7ED] disabled:opacity-60">
                    {openingId === d.id ? "Opening..." : "View"}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <aside className="flex">
          <section className="flex-1 rounded-xl border border-[#E2E8F0] bg-white p-5 sm:p-6">
            <h2 className="mb-4 text-base font-bold text-[#0F172A]">Verification progress</h2>
            <Steps ver={ver} />
          </section>
        </aside>
        </div>
      )}

      {ver.can_submit && (
        <form onSubmit={submit} noValidate className="space-y-4 rounded-xl border border-[#E2E8F0] bg-white p-5 sm:p-6">
          <p className="text-sm text-[#64748B]">Upload clear photos or scans. Your documents are private and only reviewed by administrators.</p>
          {formError && <p role="alert" className="rounded-lg border border-[#DC2626] bg-[#FEF2F2] px-4 py-3 text-sm text-[#DC2626]">{formError}</p>}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {ver.slots.map((slot) => (
              <DocCard key={slot.key} slot={slot} file={files[slot.key]} error={errors[slot.key]} onPick={pick} onClear={clear} />
            ))}
          </div>

          <label className="flex items-start gap-2 text-sm text-[#0F172A]">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1" />
            I confirm the documents are genuine and agree to the Provider Terms &amp; Privacy Policy.
          </label>

          <div className="flex items-center justify-between gap-3">
            <Link href="/provider/profile" className="rounded-lg border border-[#F97316] bg-white px-5 py-2 text-sm font-semibold text-[#0F172A] hover:bg-[#FFF7ED]">Back</Link>
            <div className="text-right">
              <button type="submit" disabled={!canSubmit} className="rounded-lg bg-[#F97316] px-6 py-2.5 text-sm font-semibold text-[#0F172A] hover:bg-[#EA580C] disabled:cursor-not-allowed disabled:opacity-50">
                {submitting ? "Submitting..." : "Submit for Review"}
              </button>
              {requiredMissing.length > 0 && <p className="mt-1 text-xs text-[#64748B]">Still needed: {requiredMissing.map((s) => s.label).join(", ")}</p>}
            </div>
          </div>
        </form>
      )}
    </div>
  );
}