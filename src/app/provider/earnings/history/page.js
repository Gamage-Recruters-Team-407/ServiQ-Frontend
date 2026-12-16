"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ChevronRight,
  Download,
  Filter,
  RotateCcw,
  Search,
  AlertCircle,
  BadgeCheck,
  SlidersHorizontal,
  RefreshCw
} from "lucide-react";
import { earningsService } from "@/services/earningsService";
import { EARNINGS_STATUSES } from "@/utils/constants";
import { formatCurrency, formatDate } from "@/utils/formatters";
import EarningsStatusBadge from "@/components/provider/EarningsStatBadge";

const INTERACTIVE_STATES = [
  { key: "normal", label: "Normal View" },
  { key: "filtered-empty", label: "Filtered Empty State" },
  { key: "global-empty", label: "Global Empty State" },
  { key: "error", label: "Error State" }
];

function formatTimeOnly(dateVal) {
  if (!dateVal) return "";
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
}

export default function ProviderEarningsHistoryPage() {
  const [searchInput, setSearchInput] = useState("");
  const [fromInput, setFromInput] = useState("");
  const [toInput, setToInput] = useState("");
  const [statusInput, setStatusInput] = useState("");

  const [appliedFilters, setAppliedFilters] = useState({
    search: "",
    from: "",
    to: "",
    status: ""
  });

  const [page, setPage] = useState(1);
  const limit = 10;

  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 10, total: 0, total_pages: 1 });
  const [totals, setTotals] = useState({
    gross_amount: 0,
    commission_amount: 0,
    adjustment_amount: 0,
    net_earnings: 0,
    count: 0,
    currency: "LKR"
  });

  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const [filterError, setFilterError] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const [previewState, setPreviewState] = useState("normal");

  // loading is derived: true until the current filters+page have been fetched
  const requestKey = JSON.stringify([appliedFilters, page, retryCount]);
  const [loadedKey, setLoadedKey] = useState(null);
  const loading = loadedKey !== requestKey;

  useEffect(() => {
    let active = true;
    earningsService
      .getProviderEarnings("me", { ...appliedFilters, page, limit })
      .then((res) => {
        if (!active) return;
        setItems(res?.data || []);
        const resMeta = res?.meta || {};
        setMeta({
          page: resMeta.page || page,
          limit: resMeta.limit || limit,
          total: resMeta.total ?? 0,
          total_pages: resMeta.total_pages || 1
        });
        if (resMeta.totals) setTotals(resMeta.totals);
        setError("");
      })
      .catch((err) => {
        if (active) setError(err.message || "Unable to load earnings history.");
      })
      .finally(() => {
        if (active) setLoadedKey(requestKey);
      });
    return () => {
      active = false;
    };
  }, [appliedFilters, page, requestKey]);

  const handleApplyFilters = (e) => {
    e.preventDefault();
    if (fromInput && toInput && fromInput > toInput) {
      setFilterError("From date cannot be later than To date.");
      return;
    }
    setFilterError("");
    setPage(1);
    setAppliedFilters({
      search: searchInput.trim(),
      from: fromInput,
      to: toInput,
      status: statusInput
    });
  };

  const handleReset = () => {
    setSearchInput("");
    setFromInput("");
    setToInput("");
    setStatusInput("");
    setFilterError("");
    setPreviewState("normal");
    setPage(1);
    setAppliedFilters({ search: "", from: "", to: "", status: "" });
  };

  const hasActiveFilters = Boolean(
    appliedFilters.search || appliedFilters.from || appliedFilters.to || appliedFilters.status
  );

  const isPreviewFilteredEmpty = previewState === "filtered-empty";
  const isPreviewGlobalEmpty = previewState === "global-empty";
  const isPreviewError = previewState === "error";
  const displayedItems =
    previewState === "normal" ? items : [];
  const effectiveError = isPreviewError
    ? "Unable to reach the earnings service. Please check your connection and try again."
    : error;

  const handleExportCsv = async () => {
    try {
      setExporting(true);
      const csvText = await earningsService.exportCsv("me", appliedFilters);
      const blob = new Blob([csvText], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `serviq-earnings-history-${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message || "Failed to export CSV.");
    } finally {
      setExporting(false);
    }
  };

  const currency = totals.currency || "LKR";
  const startIdx = meta.total === 0 ? 0 : (meta.page - 1) * meta.limit + 1;
  const endIdx = Math.min(meta.page * meta.limit, meta.total);
  const providerBadgeId = items[0]?.provider_id
    ? `#PRV-${String(items[0].provider_id).slice(-4).toUpperCase()}`
    : "#PRV-0000";

  return (
    <div className="max-w-[1440px] mx-auto space-y-5">
      {/* Breadcrumb & Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#64748B] mb-1">
            <span>Provider Portal</span>
            <ChevronRight className="w-3.5 h-3.5" />
            <Link href="/provider/earnings" className="hover:text-[#F97316]">
              Earnings
            </Link>
            <ChevronRight className="w-3.5 h-3.5" />
            <span className="text-[#0F172A] font-semibold">Earnings History</span>
            <span className="ml-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-[#F1F5F9] text-[#0F172A] border border-[#E2E8F0]">
              <BadgeCheck className="w-3.5 h-3.5 text-[#F97316]" />
              ID: {providerBadgeId}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F172A]">
            Earnings History
          </h1>
          <p className="text-sm text-[#64748B] mt-1">
            Review, filter, and audit completed transaction payouts and marketplace deductions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/provider/earnings"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] text-sm font-semibold text-[#0F172A] hover:bg-[#FFF7ED] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Dashboard
          </Link>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={exporting || meta.total === 0}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-[#FFFFFF] text-sm font-bold shadow-xs transition-colors cursor-pointer disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            {exporting ? "Exporting..." : "Export CSV"}
          </button>
        </div>
      </div>

      {/* Preview Interactive States Bar */}
      <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl px-4 py-3 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-bold text-[#0F172A]">
          <SlidersHorizontal className="w-4 h-4 text-[#F97316]" />
          <span>Preview Interactive States:</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {INTERACTIVE_STATES.map((opt) => {
            const active = previewState === opt.key;
            const label =
              opt.key === "normal"
                ? `${opt.label} (${items.length} Records)`
                : opt.label;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => setPreviewState(opt.key)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? "bg-[#F97316] text-[#FFFFFF] shadow-xs"
                    : "bg-[#FFFFFF] text-[#475569] border border-[#E2E8F0] hover:bg-[#FFF7ED] hover:text-[#EA580C] hover:border-[#FDBA74]"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {effectiveError && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] text-sm">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Unable to load earnings history</p>
              <p className="opacity-90 mt-0.5">{effectiveError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setPreviewState("normal");
              setRetryCount((c) => c + 1);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#FFFFFF] border border-[#FECACA] text-[#DC2626] hover:bg-[#FEE2E2] font-bold text-xs transition-colors cursor-pointer self-start sm:self-center shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </button>
        </div>
      )}

      {/* Transactions Card (Header + Filter Bar + Table + Pagination) */}
      <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-xs overflow-hidden">
        {/* Card Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-lg font-bold text-[#0F172A]">
              All Earnings Transactions
            </h2>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#F1F5F9] text-[#64748B]">
              Showing {items.length} of {meta.total} records
            </span>
          </div>
          <div className="text-xs sm:text-sm font-semibold text-[#475569]">
            Standard Fee:{" "}
            {totals.gross_amount > 0
              ? `${Number(((totals.commission_amount / totals.gross_amount) * 100).toFixed(1))}%`
              : `${items[0]?.commission_rate ?? 10}%`}{" "}
            ServiQ Guarantee
          </div>
        </div>

        {/* Filter Bar inside Card */}
        <form
          onSubmit={handleApplyFilters}
          className="px-5 sm:px-6 py-4 bg-[#FFF7ED]/30 border-b border-[#E2E8F0]"
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-4">
              <label className="block text-xs font-semibold text-[#64748B] mb-1">
                Search by Booking ID
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search by Booking ID or Service..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] text-sm text-[#0F172A] focus:outline-none focus:border-[#F97316]"
                />
              </div>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-[#64748B] mb-1">
                From
              </label>
              <input
                type="date"
                value={fromInput}
                onChange={(e) => {
                  setFromInput(e.target.value);
                  setFilterError("");
                }}
                className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] text-sm text-[#0F172A] focus:outline-none focus:border-[#F97316]"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-[#64748B] mb-1">
                To
              </label>
              <input
                type="date"
                value={toInput}
                onChange={(e) => {
                  setToInput(e.target.value);
                  setFilterError("");
                }}
                className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] text-sm text-[#0F172A] focus:outline-none focus:border-[#F97316]"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-[#64748B] mb-1">
                Status
              </label>
              <select
                value={statusInput}
                onChange={(e) => setStatusInput(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm text-[#0F172A] bg-[#FFFFFF] focus:outline-none focus:border-[#F97316]"
              >
                <option value="">All Statuses</option>
                {Object.values(EARNINGS_STATUSES).map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2 flex items-center gap-2">
              <button
                type="submit"
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-[#FFFFFF] text-sm font-bold transition-colors cursor-pointer"
              >
                <Filter className="w-4 h-4" />
                Apply Filters
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="px-3 py-2 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] text-[#64748B] hover:text-[#0F172A] hover:bg-[#FFF7ED] text-sm font-semibold transition-colors cursor-pointer"
                title="Reset filters"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>
          {filterError && (
            <div className="mt-3 flex items-center gap-2 text-sm font-medium text-[#DC2626]">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{filterError}</span>
            </div>
          )}
        </form>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#FFF7ED] border-b border-[#E2E8F0] text-xs font-bold uppercase tracking-wider text-[#64748B]">
                <th className="py-3.5 px-5">Date</th>
                <th className="py-3.5 px-4">Booking ID</th>
                <th className="py-3.5 px-4">Service</th>
                <th className="py-3.5 px-4 text-right">Gross Amount</th>
                <th className="py-3.5 px-4 text-right">Commission</th>
                <th className="py-3.5 px-4 text-right">Net Earnings</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] text-sm">
              {loading && previewState === "normal" ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[#64748B]">
                    Loading earnings history...
                  </td>
                </tr>
              ) : isPreviewError ? (
                <tr>
                  <td colSpan={8} className="py-12 px-6 text-center">
                    <div className="max-w-md mx-auto space-y-2.5">
                      <AlertCircle className="w-8 h-8 text-[#DC2626] mx-auto" />
                      <p className="text-base font-bold text-[#0F172A]">
                        Failed to fetch earnings transactions
                      </p>
                      <p className="text-sm text-[#64748B]">
                        We encountered a temporary error while loading your earnings ledger.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setPreviewState("normal");
                          setRetryCount((c) => c + 1);
                        }}
                        className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-[#FFFFFF] text-xs font-bold transition-colors cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Try Again
                      </button>
                    </div>
                  </td>
                </tr>
              ) : displayedItems.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 px-6 text-center">
                    <div className="max-w-md mx-auto space-y-2.5">
                      <p className="text-base font-bold text-[#0F172A]">
                        {isPreviewFilteredEmpty || (!isPreviewGlobalEmpty && hasActiveFilters)
                          ? "No earnings records match your filters"
                          : "No earnings recorded yet"}
                      </p>
                      <p className="text-sm text-[#64748B]">
                        {isPreviewFilteredEmpty || (!isPreviewGlobalEmpty && hasActiveFilters)
                          ? "Try adjusting your search query, date range, or status filter to see more results."
                          : "Completed bookings with successful payments will automatically appear in your earnings history."}
                      </p>
                      {(isPreviewFilteredEmpty || (!isPreviewGlobalEmpty && hasActiveFilters)) && (
                        <button
                          type="button"
                          onClick={handleReset}
                          className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-[#FFFFFF] text-xs font-bold transition-colors cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Clear All Filters
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                displayedItems.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-[#FFF7ED]/50 transition-colors"
                  >
                    <td className="py-3.5 px-5 whitespace-nowrap">
                      <div className="text-sm font-medium text-[#0F172A]">
                        {formatDate(item.calculated_at)}
                      </div>
                      {formatTimeOnly(item.calculated_at) && (
                        <div className="text-xs text-[#64748B] mt-0.5">
                          {formatTimeOnly(item.calculated_at)}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="inline-block px-2.5 py-1 rounded-md bg-[#FFF7ED] border border-[#FDBA74]/60 text-xs font-bold text-[#EA580C]">
                        {item.booking_reference || item.booking_id?.slice(-8)}
                      </span>
                      {item.earnings_reference && (
                        <div className="text-xs text-[#64748B] mt-0.5">
                          {item.earnings_reference}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-[#0F172A]">
                        {item.service_name}
                      </div>
                      <div className="text-xs text-[#64748B] mt-0.5">
                        Client: {item.customer_name}
                        {item.service_location?.city
                          ? ` • ${item.service_location.city}`
                          : item.category_name
                            ? ` • ${item.category_name}`
                            : ""}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-medium text-[#0F172A] whitespace-nowrap">
                      {formatCurrency(item.transaction_amount, item.currency)}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="font-semibold text-[#DC2626]">
                        −{formatCurrency(item.commission_amount, item.currency)}
                      </div>
                      {item.commission_rate != null && (
                        <div className="text-xs text-[#64748B]">
                          {item.commission_rate}% fee
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="font-bold text-[#0F172A]">
                        {formatCurrency(item.earnings_amount, item.currency)}
                      </div>
                      {Number(item.adjustment_amount || 0) !== 0 && (
                        <div className="text-xs font-semibold text-[#B45309]">
                          Adj: {item.adjustment_amount > 0 ? "+" : ""}
                          {formatCurrency(item.adjustment_amount, item.currency)}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <EarningsStatusBadge status={item.earnings_status} />
                      {item.payout_reference && (
                        <div className="text-xs text-[#64748B] mt-1">
                          {item.payout_reference}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <Link
                        href={`/provider/earnings/${item.id}`}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#F1F5F9] hover:bg-[#FFF7ED] border border-[#E2E8F0] hover:border-[#FDBA74] text-xs font-bold text-[#0F172A] hover:text-[#EA580C] transition-colors"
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

        {/* Pagination Footer */}
        <div className="px-5 py-3.5 bg-[#FFFFFF] border-t border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-sm text-[#64748B]">
          <div>
            <span>
              Showing <strong className="text-[#0F172A]">{startIdx}</strong>–
              <strong className="text-[#0F172A]">{endIdx}</strong> of{" "}
              <strong className="text-[#0F172A]">{meta.total}</strong> entries
            </span>
            <span className="hidden md:inline text-xs text-[#94A3B8] ml-3">
              • Read-only audit ledger (calculated earnings cannot be modified)
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] font-semibold text-[#0F172A] hover:bg-[#FFF7ED] disabled:opacity-40 cursor-pointer"
            >
              Prev
            </button>
            {Array.from({ length: Math.min(meta.total_pages, 5) }, (_, i) => i + 1).map(
              (pNum) => (
                <button
                  key={pNum}
                  type="button"
                  onClick={() => setPage(pNum)}
                  className={`w-8 h-8 rounded-lg font-bold transition-colors cursor-pointer ${
                    page === pNum
                      ? "bg-[#F97316] text-[#FFFFFF]"
                      : "border border-[#E2E8F0] text-[#0F172A] hover:bg-[#FFF7ED]"
                  }`}
                >
                  {pNum}
                </button>
              )
            )}
            <button
              type="button"
              disabled={page >= meta.total_pages || loading}
              onClick={() => setPage((p) => Math.min(meta.total_pages, p + 1))}
              className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] font-semibold text-[#0F172A] hover:bg-[#FFF7ED] disabled:opacity-40 cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}