"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Wallet,
  TrendingUp,
  Clock,
  Percent,
  Calendar,
  ArrowRight,
  ChevronRight,
  RefreshCw,
  AlertCircle,
  Info
} from "lucide-react";
import { earningsService } from "@/services/earningsService";
import { formatCurrency, formatDate } from "@/utils/formatters";
import EarningsSummaryCard from "@/components/provider/EarningsSummaryCard";
import EarningsChart from "@/components/provider/EarningsChart";
import EarningsStatusBadge from "@/components/provider/EarningsStatBadge";

const PERIOD_OPTIONS = [
  { key: "7d", label: "Last 7 Days" },
  { key: "30d", label: "Last 30 Days" },
  { key: "month", label: "This Month" },
  { key: "custom", label: "Custom", hasIcon: true }
];

export default function ProviderEarningsDashboardPage() {
  const [period, setPeriod] = useState("30d");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadSummary = useCallback(async (selectedPeriod, fromDate = "", toDate = "") => {
    try {
      setLoading(true);
      setError("");
      const params = { period: selectedPeriod };
      if (selectedPeriod === "custom") {
        if (fromDate) params.from = fromDate;
        if (toDate) params.to = toDate;
      }
      const res = await earningsService.getEarningsSummary("me", params);
      setSummary(res?.data || res);
    } catch (err) {
      setError(err.message || "Unable to load provider earnings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (period !== "custom") {
      loadSummary(period);
    }
  }, [period, loadSummary]);

  const currency = summary?.currency || "LKR";
  const lifetime = summary?.lifetime || {};
  const periodSummary = summary?.period_summary || {};
  const recent = summary?.recent_transactions || [];
  const chartSeries = summary?.chart_series || [];
  const providerBadgeId = summary?.provider_id
    ? `#PRV-${String(summary.provider_id).slice(-4).toUpperCase()}`
    : "#PRV-0000";

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Breadcrumb & Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#64748B] mb-1.5">
            <span>Provider Portal</span>
            <span>/</span>
            <span className="text-[#F97316] font-semibold">Earnings</span>
            <span className="ml-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#F1F5F9] text-[#0F172A] border border-[#E2E8F0]">
              ID: {providerBadgeId}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F172A]">
            Earnings Dashboard
          </h1>
          <p className="text-sm text-[#64748B] mt-1">
            Track your net revenues, platform commissions, and manage available payout balances.
          </p>
        </div>

        {/* Period Tabs & Primary CTA */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <div className="inline-flex items-center bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-1 shadow-xs">
            {PERIOD_OPTIONS.map((opt) => {
              const active = period === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setPeriod(opt.key)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? "bg-[#FFFFFF] text-[#F97316] shadow-xs border border-[#E2E8F0]"
                      : "text-[#64748B] hover:text-[#0F172A]"
                  }`}
                >
                  {opt.hasIcon && <Calendar className="w-3.5 h-3.5" />}
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => loadSummary(period, customFrom, customTo)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] text-xs font-semibold text-[#0F172A] hover:bg-[#FFF7ED] transition-colors cursor-pointer disabled:opacity-50"
              title="Refresh earnings"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>

            <Link
              href="/provider/payouts"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-[#FFFFFF] text-xs sm:text-sm font-bold shadow-xs transition-colors"
            >
              <Wallet className="w-4 h-4" />
              Request Payout
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>

      {/* Custom Date Range Picker (shown when Custom is selected) */}
      {period === "custom" && (
        <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl p-4 flex flex-wrap items-end gap-3 shadow-xs">
          <div>
            <label className="block text-xs font-semibold text-[#64748B] mb-1">From Date</label>
            <input
              type="date"
              value={customFrom}
              onChange={(e) => setCustomFrom(e.target.value)}
              className="px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs sm:text-sm text-[#0F172A] focus:outline-none focus:border-[#F97316]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#64748B] mb-1">To Date</label>
            <input
              type="date"
              value={customTo}
              onChange={(e) => setCustomTo(e.target.value)}
              className="px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs sm:text-sm text-[#0F172A] focus:outline-none focus:border-[#F97316]"
            />
          </div>
          <button
            type="button"
            onClick={() => loadSummary("custom", customFrom, customTo)}
            disabled={loading}
            className="px-4 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-[#FFFFFF] text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
          >
            Apply Range
          </button>
        </div>
      )}

      {/* Error Banner */}
      {error && (
        <div className="flex items-start gap-3 p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] text-sm">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Failed to load earnings data</p>
            <p className="text-xs mt-0.5 opacity-90">{error}</p>
          </div>
        </div>
      )}

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <EarningsSummaryCard
          title="Total Earnings"
          value={
            loading
              ? "Loading..."
              : formatCurrency(lifetime.total_earnings || 0, currency)
          }
          subtitle={`${lifetime.total_transactions || 0} recorded transactions`}
          icon={TrendingUp}
          accent="orange"
          valueColor="#0F172A"
        />
        <EarningsSummaryCard
          title="Available Balance"
          value={
            loading
              ? "Loading..."
              : formatCurrency(lifetime.available_balance || 0, currency)
          }
          subtitle="Instant transfer eligible"
          icon={Wallet}
          accent="green"
          valueColor="#15803D"
          badge="Payable"
        />
        <EarningsSummaryCard
          title="Pending Earnings"
          value={
            loading
              ? "Loading..."
              : formatCurrency(
                  (lifetime.pending_earnings || 0) + (lifetime.on_hold_earnings || 0),
                  currency
                )
          }
          subtitle={
            (lifetime.on_hold_earnings || 0) > 0
              ? `Includes ${formatCurrency(lifetime.on_hold_earnings, currency)} on hold`
              : "Awaiting service completion"
          }
          icon={Clock}
          accent="amber"
          valueColor="#B45309"
        />
        <EarningsSummaryCard
          title="Commission Deducted"
          value={
            loading
              ? "Loading..."
              : formatCurrency(lifetime.total_commission || 0, currency)
          }
          subtitle={`${periodSummary.effective_commission_rate || 0}% marketplace fee • Auto-debited`}
          icon={Percent}
          accent="slate"
          valueColor="#0F172A"
        />
      </div>

      {/* Formula Logic Strip */}
      <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl px-5 py-3.5 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="flex items-center gap-2.5 text-xs sm:text-sm text-[#0F172A]">
          <span className="w-7 h-7 rounded-lg bg-[#FFEDD5] text-[#F97316] flex items-center justify-center shrink-0">
            <Info className="w-4 h-4" />
          </span>
          <span>
            <strong className="font-bold">Formula Logic:</strong>{" "}
            <span className="text-[#64748B]">
              Gross Transaction Amount − Marketplace Commission = Net Provider Earnings
            </span>
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="px-2.5 py-1 rounded-lg bg-[#FFF7ED] border border-[#FDBA74]/50 text-[#0F172A] font-semibold">
            Period Gross: {formatCurrency(periodSummary.gross_amount || 0, currency)}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] font-semibold">
            Commission ({periodSummary.effective_commission_rate || 0}%): −
            {formatCurrency(periodSummary.commission_amount || 0, currency)}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] text-[#15803D] font-bold">
            Period Net: {formatCurrency(periodSummary.net_earnings || 0, currency)}
          </span>
        </div>
      </div>

      {/* Earnings Overview Chart */}
      <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-5">
          <div>
            <h2 className="text-lg font-bold text-[#0F172A]">Earnings Overview</h2>
            <p className="text-xs text-[#64748B]">
              Net provider earnings trend after marketplace commission deductions
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0F172A]">
            <span className="w-2.5 h-2.5 rounded-full bg-[#F97316]" />
            <span>Net Earnings ({currency})</span>
          </div>
        </div>

        {loading ? (
          <div className="h-[240px] flex items-center justify-center text-sm text-[#64748B]">
            Loading chart data...
          </div>
        ) : (
          <EarningsChart data={chartSeries} currency={currency} />
        )}
      </div>

      {/* Recent Earnings Breakdown Table */}
      <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-xs overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h2 className="text-lg font-bold text-[#0F172A]">
              Recent Earnings Breakdown
            </h2>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#FFEDD5] text-[#F97316]">
              Live Records
            </span>
          </div>
          <Link
            href="/provider/earnings/history"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#F97316] hover:text-[#EA580C] transition-colors"
          >
            View All Earnings History
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#FFF7ED] border-b border-[#E2E8F0] text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                <th className="py-3 px-5">Date</th>
                <th className="py-3 px-4">Booking ID</th>
                <th className="py-3 px-4">Service</th>
                <th className="py-3 px-4 text-right">Net Earnings</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] text-sm">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#64748B]">
                    Loading recent earnings...
                  </td>
                </tr>
              ) : recent.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#64748B]">
                    No earnings transactions found yet. Completed bookings with successful
                    payments will appear here.
                  </td>
                </tr>
              ) : (
                recent.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-[#FFF7ED]/50 transition-colors"
                  >
                    <td className="py-3.5 px-5 text-xs text-[#64748B] whitespace-nowrap">
                      {formatDate(item.calculated_at)}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="inline-block px-2 py-0.5 rounded-md bg-[#FFF7ED] border border-[#FDBA74]/60 text-xs font-semibold text-[#F97316]">
                        {item.booking_reference || item.booking_id?.slice(-8)}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-[#0F172A] leading-snug">
                        {item.service_name}
                      </div>
                      <div className="text-xs text-[#64748B]">
                        Gross {formatCurrency(item.transaction_amount, item.currency)} •
                        Commission −{formatCurrency(item.commission_amount, item.currency)}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-bold text-[#0F172A] whitespace-nowrap">
                      {formatCurrency(item.earnings_amount, item.currency)}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <EarningsStatusBadge status={item.earnings_status} />
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <Link
                        href={`/provider/earnings/${item.id}`}
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#F97316] hover:text-[#EA580C]"
                      >
                        Details
                        <ChevronRight className="w-3.5 h-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="px-5 sm:px-6 py-3.5 bg-[#FFF7ED]/60 border-t border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-[#64748B]">
          <span>
            Earnings become <strong className="text-[#15803D]">Available</strong> for payout
            once the service is completed and has no open disputes.
          </span>
          <span className="font-bold text-[#0F172A]">
            Payable Balance:{" "}
            <span className="text-[#15803D]">
              {formatCurrency(lifetime.available_balance || 0, currency)}
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}