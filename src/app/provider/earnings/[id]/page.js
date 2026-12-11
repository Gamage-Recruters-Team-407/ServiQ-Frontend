"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  ChevronRight,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Receipt,
  CalendarCheck,
  Clock,
  User,
  Lock,
  ShieldCheck
} from "lucide-react";
import { earningsService } from "@/services/earningsService";
import { formatCurrency, formatDateTime } from "@/utils/formatters";
import EarningsStatusBadge from "@/components/provider/EarningsStatBadge";

function buildTimeline(item) {
  const status = item.earnings_status;
  const isPaidOut = status === "Paid Out";
  const isAvailable = status === "Available" || isPaidOut;
  const isConfirmed = status === "Confirmed" || isAvailable;
  const isOnHold = status === "On Hold";
  const isAdjusted = status === "Adjusted" || status === "Partially Adjusted";
  const isReversed = status === "Reversed";
  const isPending = status === "Pending";

  const steps = [
    {
      label: isPending ? "Pending Calculation" : "Calculated",
      desc: isPending
        ? "Payment received and queued for earnings calculation."
        : "Marketplace commission was deducted and net provider earnings were calculated.",
      date: item.calculated_at || item.created_at,
      state: isPending ? "hold" : "done"
    }
  ];

  if (isReversed) {
    steps.push({
      label: "Reversed",
      desc: item.adjustment_reason
        ? `Earnings reversed: ${item.adjustment_reason}`
        : "Earnings were reversed following an approved refund or dispute outcome.",
      date: item.updated_at,
      state: "error"
    });
    return steps;
  }

  if (isAdjusted || Number(item.adjustment_amount || 0) !== 0) {
    steps.push({
      label: status === "Partially Adjusted" ? "Partially Adjusted" : "Approved Adjustment",
      desc: item.adjustment_reason
        ? item.adjustment_reason
        : "An authorized adjustment was applied to this earnings record.",
      date: item.updated_at,
      state: isAdjusted ? "hold" : "done"
    });
  }

  steps.push({
    label: isOnHold
      ? "On Hold"
      : isConfirmed && !isAvailable
        ? "Confirmed"
        : "Available for Payout",
    desc: isOnHold
      ? item.active_dispute_reference
        ? `Held while dispute ${item.active_dispute_reference} is under review.`
        : "Earnings are temporarily on hold pending verification or dispute resolution."
      : isConfirmed && !isAvailable
        ? "Booking and payment confirmed; awaiting payout eligibility release."
        : "Released once the service is completed and there are no open disputes.",
    date: isAvailable || isConfirmed || isOnHold ? item.updated_at : null,
    state: isAvailable ? "done" : isOnHold || isConfirmed ? "hold" : "pending"
  });

  steps.push({
    label: "Paid Out",
    desc: item.payout_reference
      ? `Settled under payout reference ${item.payout_reference}.`
      : "Appears here once you request a payout and settlement completes.",
    date: isPaidOut ? item.payout_completed_at || item.updated_at : null,
    state: isPaidOut ? "done" : "pending"
  });

  return steps;
}

function TimelineDot({ state }) {
  if (state === "done") {
    return (
      <span className="w-6 h-6 rounded-full bg-[#15803D] text-[#FFFFFF] flex items-center justify-center">
        <CheckCircle2 className="w-5 h-5" />
      </span>
    );
  }
  if (state === "error") {
    return (
      <span className="w-6 h-6 rounded-full bg-[#DC2626] text-[#FFFFFF] flex items-center justify-center">
        <AlertCircle className="w-5 h-5" />
      </span>
    );
  }
  if (state === "hold") {
    return (
      <span className="w-6 h-6 rounded-full bg-[#F97316] text-[#FFFFFF] flex items-center justify-center">
        <Clock className="w-5 h-5" />
      </span>
    );
  }
  return (
    <span className="w-6 h-6 rounded-full bg-[#E2E8F0] text-[#64748B] flex items-center justify-center">
      <Clock className="w-5 h-5" />
    </span>
  );
}

function InfoRow({ label, children }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5 border-b border-[#E2E8F0]/70 last:border-b-0">
      <span className="text-sm text-[#64748B]">{label}</span>
      <span className="text-sm font-semibold text-[#0F172A] text-right break-all">{children}</span>
    </div>
  );
}

export default function ProviderEarningDetailPage() {
  const params = useParams();
  const earningId = params?.id;

  const [item, setItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!earningId) return;
    let active = true;
    (async () => {
      try {
        const res = await earningsService.getEarningDetail(earningId, "me");
        if (active) {
          setItem(res?.data || res);
          setError("");
        }
      } catch (err) {
        if (active) {
          setError(err.message || "Unable to load earnings transaction details.");
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [earningId]);

  if (loading) {
    return (
      <div className="max-w-[1600px] mx-auto py-16 text-center text-base text-[#64748B]">
        Loading transaction details...
      </div>
    );
  }

  if (error || !item) {
    return (
      <div className="max-w-[1600px] mx-auto space-y-4">
        <Link
          href="/provider/earnings/history"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#64748B] hover:text-[#F97316]"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Earnings History
        </Link>
        <div className="flex items-start gap-3 p-5 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] text-base">
          <AlertCircle className="w-6 h-6 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Transaction not available</p>
            <p className="text-sm mt-1">{error || "Earnings record not found."}</p>
          </div>
        </div>
      </div>
    );
  }

  const currency = item.currency || "LKR";
  const hasAdjustment = Number(item.adjustment_amount || 0) !== 0;
  const timeline = buildTimeline(item);

  return (
    <div className="max-w-[1440px] mx-auto space-y-5">
      {/* Breadcrumb */}
      <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#64748B]">
        <span>Provider Portal</span>
        <ChevronRight className="w-3.5 h-3.5" />
        <Link href="/provider/earnings" className="hover:text-[#F97316]">
          Earnings
        </Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <Link href="/provider/earnings/history" className="hover:text-[#F97316]">
          Earnings History
        </Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-[#0F172A] font-semibold">{item.earnings_reference}</span>
      </div>

      {/* Title row */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F172A]">
              Earnings {item.earnings_reference}
            </h1>
            <EarningsStatusBadge status={item.earnings_status} />
          </div>
          <p className="text-xs text-[#64748B] mt-1">
            Calculated on {formatDateTime(item.calculated_at)}
          </p>
        </div>
        <Link
          href="/provider/earnings/history"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] text-sm font-semibold text-[#0F172A] hover:bg-[#FFF7ED] self-start"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Earnings History
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* LEFT COLUMN */}
        <div className="lg:col-span-2 space-y-6">
          {/* Net earnings hero */}
          <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl p-5 shadow-xs flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-[#0F172A]">{item.service_name}</h2>
              <p className="text-sm text-[#64748B] mt-1">
                Customer: <strong className="text-[#0F172A]">{item.customer_name}</strong>
                {item.category_name ? ` • ${item.category_name}` : ""}
              </p>
            </div>
            <div className="md:text-right bg-[#FFF7ED] border border-[#FDBA74]/60 rounded-xl px-5 py-3 shrink-0">
              <p className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                Net Provider Earnings
              </p>
              <p className="text-2xl sm:text-3xl font-extrabold text-[#F97316] mt-0.5">
                {formatCurrency(item.earnings_amount, currency)}
              </p>
            </div>
          </div>

          {/* Earnings Breakdown */}
          <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3 mb-3">
              <div className="flex items-center gap-2">
                <Receipt className="w-5 h-5 text-[#F97316]" />
                <h3 className="text-lg font-bold text-[#0F172A]">Earnings Breakdown</h3>
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-semibold text-[#64748B]">
                <Lock className="w-3.5 h-3.5 text-[#F97316]" />
                Read-only • System Calculated
              </span>
            </div>

            <div className="flex items-center justify-between py-3 border-b border-[#E2E8F0]/70">
              <div>
                <p className="text-base font-semibold text-[#0F172A]">Gross Amount</p>
                <p className="text-sm text-[#64748B]">Total amount paid by the customer</p>
              </div>
              <span className="text-base font-bold text-[#0F172A]">
                {formatCurrency(item.transaction_amount, currency)}
              </span>
            </div>

            <div className="flex items-center justify-between py-3 border-b border-[#E2E8F0]/70">
              <div>
                <p className="text-base font-semibold text-[#0F172A]">
                  Platform Commission ({item.commission_rate || 0}%)
                </p>
                <p className="text-sm text-[#64748B]">
                  {item.commission_rule_name || "Marketplace fee deducted"}
                  {item.commission_type ? ` • ${item.commission_type}` : ""}
                </p>
              </div>
              <span className="text-base font-bold text-[#DC2626]">
                −{formatCurrency(item.commission_amount, currency)}
              </span>
            </div>

            {hasAdjustment && (
              <div className="flex items-center justify-between py-3 border-b border-[#E2E8F0]/70">
                <div>
                  <p className="text-base font-semibold text-[#B45309]">Approved Adjustment</p>
                  <p className="text-sm text-[#64748B]">
                    {item.adjustment_reason || "Administrative adjustment"}
                  </p>
                </div>
                <span className="text-base font-bold text-[#B45309]">
                  {item.adjustment_amount > 0 ? "+" : ""}
                  {formatCurrency(item.adjustment_amount, currency)}
                </span>
              </div>
            )}

            <div className="rounded-xl bg-[#FFF7ED] border border-[#FDBA74]/70 p-4 flex items-center justify-between mt-4">
              <div>
                <p className="text-sm font-bold text-[#0F172A]">Net Provider Earnings</p>
                <p className="text-xs text-[#64748B]">Credited to your account</p>
              </div>
              <span className="text-xl font-extrabold text-[#F97316]">
                {formatCurrency(item.earnings_amount, currency)}
              </span>
            </div>
          </div>

          {/* Status Timeline */}
          <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 shadow-xs">
            <h3 className="text-lg font-bold text-[#0F172A] mb-4">Status Timeline</h3>
            <ol className="space-y-0">
              {timeline.map((step, idx) => (
                <li key={step.label} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <TimelineDot state={step.state} />
                    {idx < timeline.length - 1 && (
                      <span className="w-px flex-1 bg-[#E2E8F0] my-1 min-h-6" />
                    )}
                  </div>
                  <div className="pb-5 flex-1 flex flex-col sm:flex-row sm:justify-between gap-1">
                    <div>
                      <p className="text-base font-semibold text-[#0F172A]">{step.label}</p>
                      <p className="text-sm text-[#64748B] mt-0.5">{step.desc}</p>
                    </div>
                    <span className="text-sm text-[#64748B] whitespace-nowrap">
                      {step.date
                        ? formatDateTime(step.date)
                        : step.state === "pending"
                          ? "Pending"
                          : ""}
                    </span>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>

        {/* RIGHT COLUMN */}
        <div className="space-y-6">
          {/* Related Booking */}
          <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl p-5 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-bold text-[#0F172A] flex items-center gap-2">
                <CalendarCheck className="w-5 h-5 text-[#F97316]" />
                Related Booking
              </h3>
              <span className="text-sm font-semibold text-[#64748B]">
                {item.booking_reference || ""}
              </span>
            </div>

            <div className="flex items-center gap-3 pb-3 mb-1 border-b border-[#E2E8F0]">
              <span className="w-10 h-10 rounded-xl bg-[#FFEDD5] text-[#F97316] flex items-center justify-center shrink-0">
                <User className="w-6 h-6" />
              </span>
              <div className="min-w-0">
                <p className="text-base font-semibold text-[#0F172A] truncate">{item.service_name}</p>
                <p className="text-sm text-[#64748B] truncate">{item.customer_name}</p>
              </div>
            </div>

            <InfoRow label="Payment reference">{item.payment_reference || "—"}</InfoRow>
            <InfoRow label="Payment method">{item.payment_method || "—"}</InfoRow>
            <InfoRow label="Payment status">
              <span className="text-[#15803D]">{item.payment_status || "—"}</span>
            </InfoRow>
            <InfoRow label="Payout reference">{item.payout_reference || "Not yet paid out"}</InfoRow>

            {item.booking_id && (
              <Link
                href={`/provider/bookings/${item.booking_id}`}
                className="inline-flex items-center gap-1.5 mt-4 text-sm font-bold text-[#F97316] hover:text-[#EA580C]"
              >
                View Booking
                <ExternalLink className="w-4 h-4" />
              </Link>
            )}
          </div>

          {/* Audit & Reference Metadata (SRS §21.6) */}
          <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl p-5 shadow-xs">
            <h3 className="text-lg font-bold text-[#0F172A] flex items-center gap-2 mb-3">
              <ShieldCheck className="w-5 h-5 text-[#F97316]" />
              Audit &amp; Reference Data
            </h3>
            <InfoRow label="Earnings ID">{item.earnings_reference || item.id}</InfoRow>
            <InfoRow label="Provider ID">
              {item.provider_id ? `#PRV-${String(item.provider_id).slice(-4).toUpperCase()}` : "—"}
            </InfoRow>
            <InfoRow label="Commission ID">
              {item.commission_id ? `COM-${String(item.commission_id).slice(-6).toUpperCase()}` : "—"}
            </InfoRow>
            <InfoRow label="Currency">{currency}</InfoRow>
            <InfoRow label="Calculated at">{formatDateTime(item.calculated_at)}</InfoRow>
            <InfoRow label="Created at">{formatDateTime(item.created_at)}</InfoRow>
            <InfoRow label="Last updated">{formatDateTime(item.updated_at)}</InfoRow>
          </div>

          {/* Payout eligibility */}
          <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl p-5 shadow-xs">
            <h3 className="text-lg font-bold text-[#0F172A] mb-3">Payout Eligibility</h3>
            {item.is_payout_eligible ? (
              <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] text-[#15803D] text-sm font-bold">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                Available for payout — ready to request settlement
              </div>
            ) : (
              <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-[#FFF7ED] border border-[#FDBA74] text-[#B45309] text-sm font-semibold">
                <Clock className="w-5 h-5 shrink-0" />
                Status: {item.earnings_status}
                {item.has_active_dispute && item.active_dispute_reference
                  ? ` (Active dispute: ${item.active_dispute_reference})`
                  : ""}
              </div>
            )}
            {item.is_payout_eligible && (
              <Link
                href="/provider/payouts"
                className="mt-3 inline-flex w-full items-center justify-center px-4 py-2.5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-[#FFFFFF] text-sm font-bold transition-colors"
              >
                Request Payout
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
