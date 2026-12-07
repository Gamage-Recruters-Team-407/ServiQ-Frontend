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
  CalendarCheck
} from "lucide-react";
import { earningsService } from "@/services/earningsService";
import { formatCurrency, formatDateTime } from "@/utils/formatters";
import EarningsStatusBadge from "@/components/provider/EarningsStatBadge";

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
        setLoading(true);
        setError("");
        const res = await earningsService.getEarningDetail(earningId, "me");
        if (active) {
          setItem(res?.data || res);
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
      <div className="max-w-5xl mx-auto py-16 text-center text-sm text-[#64748B]">
        Loading transaction details...
      </div>
    );
  }

  if (error || !item) {
    return (
      <div className="max-w-5xl mx-auto space-y-4">
        <Link
          href="/provider/earnings/history"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] hover:text-[#F97316]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Earnings History
        </Link>
        <div className="flex items-start gap-3 p-5 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] text-sm">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Transaction not available</p>
            <p className="text-xs mt-1">{error || "Earnings record not found."}</p>
          </div>
        </div>
      </div>
    );
  }

  const currency = item.currency || "LKR";

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Breadcrumb & Top Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#64748B] mb-1.5">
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
            <span className="text-[#0F172A] font-semibold">Transaction Details</span>
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#0F172A]">
            Earnings Transaction Details
          </h1>
          <p className="text-xs sm:text-sm text-[#64748B] mt-0.5">
            Review payment calculation, platform commission deduction, and associated booking details.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/provider/earnings/history"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] text-xs font-semibold text-[#0F172A] hover:bg-[#FFF7ED]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Earnings History
          </Link>
          {item.booking_id && (
            <Link
              href={`/bookings/${item.booking_id}`}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-[#FFFFFF] text-xs font-bold transition-colors"
            >
              View Booking Details
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>
      </div>

      {/* Summary Banner Card */}
      <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 shadow-xs flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-[#FFEDD5] text-[#F97316] text-xs font-bold">
              {item.earnings_reference}
            </span>
            <EarningsStatusBadge status={item.earnings_status} />
            {item.payout_reference && (
              <span className="px-2.5 py-0.5 rounded-full bg-[#F0FDF4] border border-[#BBF7D0] text-[#15803D] text-xs font-semibold">
                Payout: {item.payout_reference}
              </span>
            )}
          </div>
          <h2 className="text-xl font-extrabold text-[#0F172A]">{item.service_name}</h2>
          <p className="text-xs text-[#64748B]">
            Customer: <strong className="text-[#0F172A]">{item.customer_name}</strong>
            {item.category_name ? ` • Category: ${item.category_name}` : ""}
          </p>
        </div>

        <div className="md:text-right bg-[#FFF7ED] border border-[#FDBA74]/60 rounded-xl px-5 py-3.5 shrink-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
            Net Provider Earnings
          </p>
          <p className="text-2xl sm:text-3xl font-extrabold text-[#0F172A] mt-0.5">
            {formatCurrency(item.earnings_amount, currency)}
          </p>
        </div>
      </div>

      {/* Two-Column Detail Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Earnings Breakdown */}
        <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
            <div className="flex items-center gap-2">
              <Receipt className="w-4 h-4 text-[#F97316]" />
              <h3 className="text-base font-bold text-[#0F172A]">Earnings Breakdown</h3>
            </div>
            <span className="text-xs font-medium text-[#64748B]">
              SRS §17 &amp; §21
            </span>
          </div>

          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between py-2 border-b border-[#E2E8F0]/70">
              <div>
                <p className="font-semibold text-[#0F172A]">Gross Transaction Amount</p>
                <p className="text-xs text-[#64748B]">Total customer payment</p>
              </div>
              <span className="font-bold text-[#0F172A]">
                {formatCurrency(item.transaction_amount, currency)}
              </span>
            </div>

            <div className="flex items-center justify-between py-2 border-b border-[#E2E8F0]/70">
              <div>
                <p className="font-semibold text-[#DC2626]">
                  Less: Marketplace Commission ({item.commission_rate || 0}%)
                </p>
                <p className="text-xs text-[#64748B]">
                  {item.commission_rule_name || "Platform commission rule"} (
                  {item.commission_type})
                </p>
              </div>
              <span className="font-bold text-[#DC2626]">
                −{formatCurrency(item.commission_amount, currency)}
              </span>
            </div>

            {item.adjustment_amount !== 0 && (
              <div className="flex items-center justify-between py-2 border-b border-[#E2E8F0]/70">
                <div>
                  <p className="font-semibold text-[#B45309]">Approved Adjustment</p>
                  <p className="text-xs text-[#64748B]">
                    {item.adjustment_reason || "Administrative adjustment"}
                  </p>
                </div>
                <span className="font-bold text-[#B45309]">
                  {item.adjustment_amount > 0 ? "+" : ""}
                  {formatCurrency(item.adjustment_amount, currency)}
                </span>
              </div>
            )}

            <div className="rounded-xl bg-[#FFF7ED] border border-[#FDBA74]/70 p-4 flex items-center justify-between mt-2">
              <div>
                <p className="text-sm font-bold text-[#0F172A]">Net Provider Earnings</p>
                <p className="text-xs text-[#64748B]">
                  Gross − Commission
                  {item.adjustment_amount !== 0 ? " + Adjustment" : ""}
                </p>
              </div>
              <span className="text-xl font-extrabold text-[#0F172A]">
                {formatCurrency(item.earnings_amount, currency)}
              </span>
            </div>
          </div>
        </div>

        {/* Right: Booking & Payment Information */}
        <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
            <div className="flex items-center gap-2">
              <CalendarCheck className="w-4 h-4 text-[#F97316]" />
              <h3 className="text-base font-bold text-[#0F172A]">Booking Information</h3>
            </div>
            {item.booking_id && (
              <Link
                href={`/bookings/${item.booking_id}`}
                className="text-xs font-bold text-[#F97316] hover:text-[#EA580C]"
              >
                View Booking →
              </Link>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-3 rounded-xl bg-[#FFF7ED]/50 border border-[#E2E8F0]">
              <p className="text-[#64748B] font-semibold uppercase">Booking ID</p>
              <p className="text-sm font-bold text-[#0F172A] mt-1">
                {item.booking_reference || item.booking_id}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-[#FFF7ED]/50 border border-[#E2E8F0]">
              <p className="text-[#64748B] font-semibold uppercase">Payment Reference</p>
              <p className="text-sm font-bold text-[#0F172A] mt-1">
                {item.payment_reference || item.payment_id}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-[#FFF7ED]/50 border border-[#E2E8F0]">
              <p className="text-[#64748B] font-semibold uppercase">Payment Method</p>
              <p className="text-sm font-bold text-[#0F172A] mt-1">
                {item.payment_method || "—"} ({item.payment_status || "—"})
              </p>
            </div>

            <div className="p-3 rounded-xl bg-[#FFF7ED]/50 border border-[#E2E8F0]">
              <p className="text-[#64748B] font-semibold uppercase">Calculated At</p>
              <p className="text-sm font-bold text-[#0F172A] mt-1">
                {formatDateTime(item.calculated_at)}
              </p>
            </div>
          </div>

          <div className="pt-2">
            <p className="text-xs font-semibold uppercase text-[#64748B] mb-2">
              Payout Eligibility
            </p>
            {item.is_payout_eligible ? (
              <div className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] text-[#15803D] text-xs font-bold">
                <CheckCircle2 className="w-4 h-4" />
                Available for Payout — Ready to request settlement
              </div>
            ) : (
              <div className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[#FFF7ED] border border-[#FDBA74] text-[#B45309] text-xs font-semibold">
                Status: {item.earnings_status}
                {item.has_active_dispute && item.active_dispute_reference
                  ? ` (Active Dispute: ${item.active_dispute_reference})`
                  : ""}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
