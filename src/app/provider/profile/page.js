"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { providerService, assetUrl } from "@/services/providerService";
import StatusBadge from "@/components/provider/StatusBadge";

function Row({ label, value }) {
  return (
    <div className="grid grid-cols-3 gap-4 border-b border-[#E2E8F0] py-3 text-sm last:border-0">
      <dt className="text-[#64748B]">{label}</dt>
      <dd className="col-span-2 text-[#0F172A]">{value || "Not provided"}</dd>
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

export default function ProviderProfilePage() {
  const [p, setP] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    providerService.getMyProfile().then(setP).catch((e) => setError(e.message));
  }, []);

  if (error) return <p role="alert" className="rounded-lg bg-[#FEF2F2] px-4 py-3 text-sm text-[#DC2626]">{error}</p>;
  if (!p) return <p className="text-sm text-[#64748B]">Loading your profile...</p>;

  const isBusiness = p.provider_type === "Business";
  const name = isBusiness && p.business_name ? p.business_name : `${p.first_name || ""} ${p.last_name || ""}`.trim();
  const accountIssue = ["Suspended", "Restricted", "Inactive"].includes(p.account_status);

  return (
    <div className="max-w-3xl space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          {p.profile_image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={assetUrl(p.profile_image)} alt="" className="h-16 w-16 rounded-full object-cover" />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#FFEDD5] text-lg font-bold text-[#B45309]">{name[0] || "?"}</div>
          )}
          <div>
            <h1 className="text-2xl font-bold text-[#0F172A]">{name}</h1>
            <p className="text-sm text-[#64748B]">{isBusiness ? "Business provider" : "Individual provider"}{p.city ? ` | ${p.city}` : ""}</p>
          </div>
        </div>
        <Link href="/provider/profile/edit" className="rounded-lg border border-[#F97316] bg-white px-5 py-2 text-sm font-semibold text-[#0F172A] hover:bg-[#FFF7ED]">Edit profile</Link>
      </div>

      <div className="flex flex-wrap items-center gap-3 text-sm">
        <span className="text-[#64748B]">Account</span><StatusBadge value={p.account_status} />
        <span className="ml-2 text-[#64748B]">Verification</span><StatusBadge value={p.verification_status} />
      </div>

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
      {["Pending", "Under Review"].includes(p.verification_status) && (
        <Banner>
          Your documents are being reviewed. You can accept bookings once you are verified.{" "}
          <Link href="/provider/profile/verification" className="font-semibold underline">View submission</Link>
        </Banner>
      )}
      {p.verification_status === "Rejected" && (
        <Banner tone="error">
          Your verification was rejected{p.verification_rejection_reason ? `: ${p.verification_rejection_reason}` : "."}{" "}
          <Link href="/provider/profile/verification" className="font-semibold underline">Upload documents again</Link>
        </Banner>
      )}

      <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 sm:p-6">
        <h2 className="mb-2 text-base font-bold text-[#0F172A]">Profile details</h2>
        <dl>
          <Row label="Contact name" value={`${p.first_name || ""} ${p.last_name || ""}`.trim()} />
          <Row label="Phone" value={p.phone_number} />
          <Row label="Email" value={p.email} />
          {isBusiness && <Row label="Business name" value={p.business_name} />}
          {isBusiness && <Row label="Registration number" value={p.registration_number} />}
          <Row label="Experience" value={`${p.years_of_experience} ${p.years_of_experience === 1 ? "year" : "years"}`} />
                    <Row label="Service categories" value={(p.service_categories || []).map((c) => c.name).join(", ")} />
          <Row label="Service area" value={[p.area, p.district, p.city].filter(Boolean).join(", ")} />
          <Row label="About" value={p.bio} />
        </dl>
      </section>
    </div>
  );
}