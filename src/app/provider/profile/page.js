"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { providerService, assetUrl } from "@/services/providerService";
import StatusBadge from "@/components/provider/StatusBadge";

const card = "rounded-xl border border-[#E2E8F0] bg-white p-5 sm:p-6";

function Row({ label, value }) {
  return (
    <div className="grid gap-1 border-b border-[#E2E8F0] py-3 text-sm last:border-0 sm:grid-cols-3 sm:gap-4">
      <dt className="text-[#64748B]">{label}</dt>
      <dd className="break-words text-[#0F172A] sm:col-span-2">{value || "Not provided"}</dd>
    </div>
  );
}

function Banner({ tone = "info", children }) {
  const tones = {
    info: "border-[#FDBA74] bg-[#FFEDD5]",
    error: "border-[#DC2626] bg-[#FEF2F2]"
  };
  return <div className={`rounded-xl border px-4 py-3 text-sm text-[#0F172A] ${tones[tone]}`}>{children}</div>;
}

function CheckItem({ done, children }) {
  return (
    <li className="flex items-center gap-2 py-1.5 text-sm">
      <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-bold ${done ? "bg-[#DCFCE7] text-[#15803D]" : "bg-[#F1F5F9] text-[#64748B]"}`}>
        {done ? "✓" : ""}
      </span>
      <span className={done ? "text-[#0F172A]" : "text-[#64748B]"}>{children}</span>
    </li>
  );
}

function statusTone(value) {
  if (["Active", "Verified"].includes(value)) return { box: "border-[#BBF7D0] bg-[#F0FDF4]", dot: "bg-[#15803D]", text: "text-[#15803D]" };
  if (["Suspended", "Restricted", "Rejected"].includes(value)) return { box: "border-[#FECACA] bg-[#FEF2F2]", dot: "bg-[#DC2626]", text: "text-[#DC2626]" };
  if (value === "Inactive" || value === "Not Submitted") return { box: "border-[#E2E8F0] bg-[#F8FAFC]", dot: "bg-[#64748B]", text: "text-[#64748B]" };
  return { box: "border-[#FDE68A] bg-[#FFFBEB]", dot: "bg-[#B45309]", text: "text-[#B45309]" };
}

function StatusCard({ label, value, hint }) {
  const t = statusTone(value);
  return (
    <div className={`rounded-lg border px-4 py-3 ${t.box}`}>
      <p className="text-xs text-[#64748B]">{label}</p>
      <p className={`mt-1 flex items-center gap-2 text-lg font-bold ${t.text}`}>
        <span className={`h-2.5 w-2.5 rounded-full ${t.dot}`} aria-hidden="true" />
        {value || "Unknown"}
      </p>
      {hint && <p className="mt-1 text-xs text-[#64748B]">{hint}</p>}
    </div>
  );
}

export default function ProviderProfilePage() {
  const [p, setP] = useState(null);
  const [error, setError] = useState("");
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    providerService.getMyProfile().then(setP).catch((e) => setError(e.message));
  }, []);

  if (error) return <p role="alert" className="rounded-lg bg-[#FEF2F2] px-4 py-3 text-sm text-[#DC2626]">{error}</p>;
  if (!p) return <p className="text-sm text-[#64748B]">Loading your profile...</p>;

  const isBusiness = p.provider_type === "Business";
  const contactName = `${p.first_name || ""} ${p.last_name || ""}`.trim();
  const name = isBusiness && p.business_name ? p.business_name : contactName;
  const accountIssue = ["Suspended", "Restricted", "Inactive"].includes(p.account_status);
  const categories = p.service_categories || [];

  const checklist = [
    { done: Boolean(p.bio), label: "Short bio" },
    { done: Boolean(p.city && p.district && p.area), label: "Service area" },
    { done: categories.length > 0, label: "Service category" },
    ...(isBusiness ? [{ done: Boolean(p.business_name && p.registration_number), label: "Business details" }] : []),
    { done: ["Pending", "Under Review", "Verified"].includes(p.verification_status), label: "Verification documents" }
  ];
  const doneCount = checklist.filter((c) => c.done).length;
  const percent = Math.round((doneCount / checklist.length) * 100);

  return (
    <div className="w-full space-y-5 pb-10">
      {/* Header card */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white">
        <div className="p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4">
              {p.profile_image && !imgFailed ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={assetUrl(p.profile_image)} alt="" onError={() => setImgFailed(true)} className="h-24 w-24 rounded-full border-4 border-white bg-white object-cover shadow-sm" />
              ) : (
                <div className="flex h-24 w-24 items-center justify-center rounded-full border-4 border-white bg-[#FFEDD5] text-3xl font-bold text-[#B45309] shadow-sm">{name[0] || "?"}</div>
              )}
              <div>
                <h1 className="text-2xl font-bold text-[#0F172A]">{name}</h1>
                <p className="text-sm text-[#64748B]">{isBusiness ? "Business provider" : "Individual provider"}{p.city ? ` | ${p.city}` : ""}</p>
              </div>
            </div>
            <Link href="/provider/profile/edit" className="mt-3 rounded-lg bg-[#F97316] px-5 py-2 text-sm font-semibold text-[#0F172A] hover:bg-[#EA580C]">Edit profile</Link>
          </div>

          <div className="mt-5 grid gap-3 border-t border-[#E2E8F0] pt-5 sm:grid-cols-2">
            <StatusCard
              label="Account status"
              value={p.account_status}
              hint={p.account_status === "Active" ? "Your account is in good standing." : accountIssue ? "Contact support@serviq.lk" : "Waiting for admin approval."}
            />
            <StatusCard
              label="Verification"
              value={p.verification_status}
              hint={
                p.verification_status === "Verified" ? "Customers can find and book you." :
                p.verification_status === "Rejected" ? "Upload your documents again." :
                p.verification_status === "Not Submitted" ? "Submit your documents to get verified." :
                "Your documents are being reviewed."
              }
            />
          </div>
        </div>
      </section>

      {/* Banners (full width) */}
      {accountIssue && (
        <Banner tone="error">Your account is <strong>{p.account_status}</strong>. Please contact support@serviq.lk.</Banner>
      )}
      {!p.profile_completed && (
        <Banner>
          Your profile is incomplete. <Link href="/provider/profile/edit" className="font-semibold underline">Complete your profile</Link>
        </Banner>
      )}
      {p.profile_completed && p.verification_status === "Not Submitted" && (
        <Banner>
          Submit your verification documents to start receiving bookings.{" "}
          <Link href="/provider/profile/verification" className="font-semibold underline">Submit documents</Link>
        </Banner>
      )}
      {p.verification_status === "Rejected" && (
        <Banner tone="error">
          Your verification was rejected{p.verification_rejection_reason ? `: ${p.verification_rejection_reason}` : "."}{" "}
          <Link href="/provider/profile/verification" className="font-semibold underline">Upload documents again</Link>
        </Banner>
      )}

      {/* Two columns on large screens */}
      <div className="grid gap-5 lg:grid-cols-3 2xl:grid-cols-4">
        <div className="grid gap-5 lg:col-span-2 lg:grid-rows-[auto_auto_1fr] 2xl:col-span-3 2xl:grid-cols-2 2xl:grid-rows-[auto_1fr]">
          <section className={card}>
            <h2 className="mb-2 text-base font-bold text-[#0F172A]">Contact details</h2>
            <dl>
              <Row label="Contact name" value={contactName} />
              <Row label="Phone" value={p.phone_number} />
              <Row label="Email" value={p.email} />
              {isBusiness && <Row label="Business name" value={p.business_name} />}
              {isBusiness && <Row label="Registration number" value={p.registration_number} />}
            </dl>
          </section>

          <section className={card}>
            <h2 className="mb-2 text-base font-bold text-[#0F172A]">Professional details</h2>
            <dl>
              <Row label="Experience" value={`${p.years_of_experience} ${p.years_of_experience === 1 ? "year" : "years"}`} />
              <Row label="Service area" value={[p.area, p.district, p.city].filter(Boolean).join(", ")} />
              <Row label="Provider type" value={isBusiness ? "Business" : "Individual"} />
            </dl>
            <h3 className="mb-2 mt-4 text-sm font-semibold text-[#0F172A]">Service categories</h3>
            {categories.length === 0 ? (
              <p className="text-sm text-[#64748B]">No categories selected. <Link href="/provider/profile/edit" className="font-semibold underline">Add one</Link></p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {categories.map((c) => (
                  <span key={c.id} className="rounded-full bg-[#FFEDD5] px-3 py-1 text-xs font-semibold text-[#B45309]">{c.name}</span>
                ))}
              </div>
            )}
          </section>

          <section className={`${card} 2xl:col-span-2`}>
            <h2 className="mb-2 text-base font-bold text-[#0F172A]">About</h2>
            <p className="whitespace-pre-line break-words text-sm text-[#334155]">{p.bio || "Not provided"}</p>
          </section>
        </div>

        <aside className="flex flex-col gap-5">
          <section className={card}>
            <h2 className="mb-3 text-base font-bold text-[#0F172A]">Verification</h2>
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#64748B]">Status</span>
              <StatusBadge value={p.verification_status} />
            </div>
            <p className="mt-3 text-sm text-[#64748B]">
              {p.verification_status === "Verified" && "You are verified. Customers can find and book you."}
              {["Pending", "Under Review"].includes(p.verification_status) && "Your documents are being reviewed."}
              {p.verification_status === "Not Submitted" && "Submit your documents to get verified."}
              {p.verification_status === "Rejected" && "Fix the issue and upload your documents again."}
            </p>
            <Link href="/provider/profile/verification" className="mt-3 inline-block text-sm font-semibold text-[#EA580C] underline">
              {p.verification_status === "Not Submitted" || p.verification_status === "Rejected" ? "Submit documents" : "View submission"}
            </Link>
          </section>

          <section className={`${card} flex-1`}>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-base font-bold text-[#0F172A]">Profile strength</h2>
              <span className="text-sm font-semibold text-[#B45309]">{percent}%</span>
            </div>
            <div className="mb-3 h-2 rounded-full bg-[#F1F5F9]" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label="Profile strength">
              <div className="h-2 rounded-full bg-[#F97316]" style={{ width: `${percent}%` }} />
            </div>
            <ul>
              {checklist.map((c) => <CheckItem key={c.label} done={c.done}>{c.label}</CheckItem>)}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}