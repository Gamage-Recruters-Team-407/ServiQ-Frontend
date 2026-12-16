"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  ChevronRight,
  ExternalLink,
  AlertCircle,
  Receipt,
  Wallet,
  Info,
  Clock,
  RefreshCw,
  FileText
} from "lucide-react";
import { earningsService } from "@/services/earningsService";
import { formatCurrency, formatDate, formatDateTime } from "@/utils/formatters";
import EarningsStatusBadge from "@/components/provider/EarningsStatBadge";

function formatTimeOnly(dateVal) {
  if (!dateVal) return "";
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
}

export default function ProviderEarningDetailPage() {
  const params = useParams();
  const earningId = params?.id;

  const [item, setItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [previewState, setPreviewState] = useState("active");
  const [retryCount, setRetryCount] = useState(0);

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
  }, [earningId, retryCount]);

  const bookingRef =
    item?.booking_reference || (item?.booking_id ? String(item.booking_id).slice(-8) : "Record");

  const topBreadcrumbBar = (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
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
        <span className="text-[#0F172A] font-semibold">Transaction Details</span>
      </div>

      {/* Preview State Pill */}
      <div className="inline-flex items-center gap-1.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-2.5 py-1.5 self-start sm:self-auto">
        <span className="text-xs font-semibold text-[#64748B] px-1">Preview State:</span>
        <button
          type="button"
          onClick={() => setPreviewState("active")}
          className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
            previewState === "active"
              ? "bg-[#F97316] text-[#FFFFFF] shadow-xs"
              : "text-[#475569] hover:text-[#0F172A]"
          }`}
        >
          Active ({bookingRef})
        </button>
        <button
          type="button"
          onClick={() => setPreviewState("unavailable")}
          className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
            previewState === "unavailable"
              ? "bg-[#F97316] text-[#FFFFFF] shadow-xs"
              : "text-[#475569] hover:text-[#0F172A]"
          }`}
        >
          Unavailable State
        </button>
      </div>
    </div>
  );

  if (loading) {
    return (
      <div className="max-w-[1440px] mx-auto space-y-5">
        {topBreadcrumbBar}
        <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl p-12 text-center text-sm text-[#64748B] shadow-xs">
          Loading transaction details...
        </div>
      </div>
    );
  }

  if (previewState === "unavailable" || error || !item) {
    return (
      <div className="max-w-[1440px] mx-auto space-y-5">
        {topBreadcrumbBar}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-5 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] text-sm">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Transaction not available</p>
              <p className="mt-0.5 opacity-90">
                {previewState === "unavailable"
                  ? "This earnings transaction record is currently unavailable or could not be found."
                  : error || "Earnings record not found."}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
            <button
              type="button"
              onClick={() => {
                setPreviewState("active");
                setRetryCount((c) => c + 1);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#FFFFFF] border border-[#FECACA] text-[#DC2626] hover:bg-[#FEE2E2] font-bold text-xs transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Retry
            </button>
            <Link
              href="/provider/earnings/history"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#F97316] hover:bg-[#EA580C] text-[#FFFFFF] font-bold text-xs transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to History
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const currency = item.currency || "LKR";
  const hasAdjustment = Number(item.adjustment_amount || 0) !== 0;

  return (
    <div className="max-w-[1440px] mx-auto space-y-5">
      {/* Top Breadcrumb + Preview State Switcher */}
      {topBreadcrumbBar}

      {/* Page Title & Action Buttons */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <Receipt className="w-7 h-7 text-[#F97316] shrink-0" />
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F172A]">
              Earnings Transaction Details
            </h1>
          </div>
          <p className="text-sm text-[#64748B] mt-1">
            Review payment calculation, platform commission breakdown, and associated booking details.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/provider/earnings/history"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] text-sm font-semibold text-[#0F172A] hover:bg-[#FFF7ED] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Earnings History
          </Link>
          {item.booking_id && (
            <Link
              href={`/provider/bookings/${item.booking_id}`}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-[#FFFFFF] text-sm font-bold shadow-xs transition-colors"
            >
              <FileText className="w-4 h-4" />
              View Booking Details
            </Link>
          )}
        </div>
      </div>

      {/* Full-Width Summary Hero Card */}
      <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 shadow-xs flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-block px-2.5 py-1 rounded-md bg-[#F1F5F9] border border-[#E2E8F0] text-xs font-bold text-[#0F172A]">
              {bookingRef}
            </span>
            <EarningsStatusBadge status={item.earnings_status} />
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#64748B]">
              <Clock className="w-3.5 h-3.5" />
              {formatDateTime(item.calculated_at)}
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#0F172A]">
            {item.service_name}
          </h2>
        </div>

        <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-6 py-3.5 md:text-right shrink-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
            Net Provider Earnings
          </p>
          <p className="text-2xl sm:text-3xl font-extrabold text-[#0F172A] mt-0.5">
            {formatCurrency(item.earnings_amount, currency)}
          </p>
        </div>
      </div>

      {/* 2 Equal Columns: Earnings Breakdown & Booking Information */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* LEFT CARD: Earnings Breakdown */}
        <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E2E8F0]/80">
            <div className="flex items-center gap-2">
              <Wallet className="w-5 h-5 text-[#F97316]" />
              <h3 className="text-base font-bold text-[#0F172A]">Earnings Breakdown</h3>
            </div>
            <span className="text-xs font-medium text-[#64748B]">Read-only Ledger</span>
          </div>

          <div className="space-y-3">
            {/* Gross Amount */}
            <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-4 py-3.5 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-bold text-[#0F172A]">Gross Amount</p>
                <p className="text-xs text-[#64748B] mt-0.5">Total customer invoiced amount</p>
              </div>
              <span className="text-base font-extrabold text-[#0F172A] whitespace-nowrap">
                {formatCurrency(item.transaction_amount, currency)}
              </span>
            </div>

            {/* Marketplace Commission */}
            <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-4 py-3.5 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-bold text-[#991B1B]">
                  Marketplace Commission ({item.commission_rate || 0}%)
                </p>
                <p className="text-xs text-[#64748B] mt-0.5">
                  {item.commission_rule_name || "Platform service fee"}
                </p>
              </div>
              <span className="text-base font-extrabold text-[#DC2626] whitespace-nowrap">
                − {formatCurrency(item.commission_amount, currency)}
              </span>
            </div>

            {/* Approved Adjustment (only when non-zero) */}
            {hasAdjustment && (
              <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-xl px-4 py-3.5 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-bold text-[#92400E]">Approved Adjustment</p>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    {item.adjustment_reason || "Authorized administrative adjustment"}
                  </p>
                </div>
                <span className="text-base font-extrabold text-[#B45309] whitespace-nowrap">
                  {item.adjustment_amount > 0 ? "+" : ""}
                  {formatCurrency(item.adjustment_amount, currency)}
                </span>
              </div>
            )}

            {/* Net Provider Earnings */}
            <div className="bg-[#FFF7ED] border border-[#FDBA74] rounded-xl px-4 py-4 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-bold text-[#0F172A]">Net Provider Earnings</p>
                <p className="text-xs text-[#64748B] mt-0.5">Credited to provider account</p>
              </div>
              <span className="text-xl sm:text-2xl font-extrabold text-[#0F172A] whitespace-nowrap">
                {formatCurrency(item.earnings_amount, currency)}
              </span>
            </div>
          </div>
        </div>

        {/* RIGHT CARD: Booking Information */}
        <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E2E8F0]/80">
            <div className="flex items-center gap-2">
              <Info className="w-5 h-5 text-[#F97316]" />
              <h3 className="text-base font-bold text-[#0F172A]">Booking Information</h3>
            </div>
            {item.booking_id && (
              <Link
                href={`/provider/bookings/${item.booking_id}`}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#EA580C] hover:text-[#C2410C]"
              >
                View Booking
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>

          <div className="space-y-3">
            {/* Row 1: Booking ID & Payment Reference */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-4 py-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  Booking ID
                </p>
                <p className="text-sm font-extrabold text-[#0F172A] mt-1">{bookingRef}</p>
              </div>
              <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-4 py-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  Payment Reference
                </p>
                <p className="text-sm font-extrabold text-[#0F172A] mt-1 break-all">
                  {item.payment_reference || "—"}
                </p>
              </div>
            </div>

            {/* Row 2: Service Name */}
            <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-4 py-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                Service Name
              </p>
              <p className="text-sm font-bold text-[#0F172A] mt-1">{item.service_name}</p>
            </div>

            {/* Row 3: Service Date & Earnings Calculation Date */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-4 py-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  Service Date
                </p>
                <p className="text-sm font-bold text-[#0F172A] mt-1">
                  {formatDate(item.booking_date || item.calculated_at)}
                </p>
                {formatTimeOnly(item.booking_date || item.calculated_at) && (
                  <p className="text-xs text-[#64748B] mt-0.5">
                    {formatTimeOnly(item.booking_date || item.calculated_at)}
                  </p>
                )}
              </div>
              <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-4 py-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  Earnings Calculation Date
                </p>
                <p className="text-sm font-bold text-[#0F172A] mt-1">
                  {formatDate(item.calculated_at)}
                </p>
                {formatTimeOnly(item.calculated_at) && (
                  <p className="text-xs text-[#64748B] mt-0.5">
                    {formatTimeOnly(item.calculated_at)}
                  </p>
                )}
              </div>
            </div>

            {/* Row 4: Earnings Reference & Payout Reference (SRS §21.6) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-4 py-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  Earnings ID
                </p>
                <p className="text-sm font-bold text-[#0F172A] mt-1">
                  {item.earnings_reference || item.id}
                </p>
              </div>
              <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-4 py-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  Payout Reference
                </p>
                <p className="text-sm font-bold text-[#0F172A] mt-1">
                  {item.payout_reference || "Not yet paid out"}
                </p>
              </div>
            </div>

            {/* Row 5: Current Status */}
            <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-4 py-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] mb-2">
                Current Status
              </p>
              <EarningsStatusBadge status={item.earnings_status} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
