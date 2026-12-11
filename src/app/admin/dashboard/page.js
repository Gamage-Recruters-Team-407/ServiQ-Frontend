"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Users,
  Briefcase,
  Layers,
  CalendarCheck,
  CreditCard,
  Percent,
  AlertTriangle,
  BadgeDollarSign,
  Download,
  ChevronDown,
  ShieldCheck,
  Clock
} from "lucide-react";
import StatCard from "@/components/admin/StatCard";
import BookingStatusBadge from "@/components/booking/BookingStatusBadge";
import { formatMoney, getCustomerLabel, getServiceLabel } from "@/components/booking/bookingHelpers";
import { apiClient } from "@/services/api";
import { providerService } from "@/services/providerService";

const PERIOD_LABELS = { "7d": "Last 7 days", "30d": "Last 30 days", all: "All time" };
const VERIFICATION_QUEUE_URL = "/admin/users?tab=providers&view=verification";
const EMPTY_DASHBOARD = {
  users: {},
  services: {},
  bookings: {},
  actionRequired: {},
  bookingTrend: [],
  bookingStatusBreakdown: [],
  recentBookings: [],
  recentAuditLogs: []
};

function normalizeDashboardSummary(data, period) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("The server returned an invalid dashboard summary.");
  }

  const snapshot = {
    ...EMPTY_DASHBOARD,
    users: data.users ?? EMPTY_DASHBOARD.users,
    services: data.services ?? EMPTY_DASHBOARD.services,
    actionRequired: data.actionRequired ?? EMPTY_DASHBOARD.actionRequired
  };

  const hasPeriodReport = data.period?.key === period
    && Array.isArray(data.bookingTrend)
    && Array.isArray(data.bookingStatusBreakdown)
    && Array.isArray(data.recentBookings)
    && Array.isArray(data.recentAuditLogs);
  if (!hasPeriodReport) return snapshot;

  return {
    ...snapshot,
    period: data.period,
    bookings: data.bookings ?? EMPTY_DASHBOARD.bookings,
    bookingTrend: data.bookingTrend,
    bookingStatusBreakdown: data.bookingStatusBreakdown,
    recentBookings: data.recentBookings,
    recentAuditLogs: data.recentAuditLogs
  };
}

function formatTrendDate(date, monthly) {
  const value = new Date(`${monthly ? `${date}-01` : date}T00:00:00Z`);
  return value.toLocaleDateString("en-GB", {
    timeZone: "UTC",
    month: "short",
    ...(monthly ? { year: "2-digit" } : { day: "numeric" })
  });
}

function formatAuditTime(dateString) {
  if (!dateString) return "—";
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-GB", {
    timeZone: "Asia/Colombo",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function ProviderVerificationCard() {
  const [providers, setProviders] = useState(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    providerService.listProviders({ verification: "Under Review", limit: 4 })
      .then(({ items }) => { if (active) setProviders(items); })
      .catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [attempt]);

  return (
    <section aria-labelledby="provider-verification-title" className="min-w-0 rounded-2xl border border-[#E2E8F0] bg-white shadow-sm">
      <div className="flex min-h-16 items-center justify-between gap-3 px-4 sm:px-6">
        <h2 id="provider-verification-title" className="text-base font-semibold text-[#0F172A]">Pending provider verifications</h2>
        <Link href={VERIFICATION_QUEUE_URL} className="shrink-0 rounded-lg bg-[#FFF7ED] px-3 py-2 text-xs font-semibold text-[#9A3412] hover:bg-[#FFEDD5]">
          View queue
        </Link>
      </div>

      {error ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] px-4 py-4 text-sm sm:px-6">
          <p role="alert" className="text-[#B91C1C]">Unable to load providers under review.</p>
          <button type="button" className="font-semibold text-[#9A3412]" onClick={() => { setError(false); setAttempt((current) => current + 1); }}>Retry</button>
        </div>
      ) : !providers ? (
        <p role="status" className="border-t border-[#E2E8F0] px-4 py-4 text-sm text-[#64748B] sm:px-6">Loading providers under review...</p>
      ) : !providers.length ? (
        <p className="border-t border-[#E2E8F0] px-4 py-4 text-sm text-[#64748B] sm:px-6">No providers are currently under review.</p>
      ) : (
        <ul className="divide-y divide-[#E2E8F0] border-t border-[#E2E8F0]">
          {providers.map((provider) => {
            const name = provider.name || "Unnamed provider";
            const initials = name.split(/\s+/).slice(0, 2).map((word) => word[0]).join("").toUpperCase();
            const categories = provider.service_categories?.map((category) => category.name).filter(Boolean).join(", ");
            const summary = [categories, provider.provider_type, provider.city].filter(Boolean).join(" · ");
            return (
              <li key={provider.id} className="flex min-h-16 items-center gap-3 px-4 py-3 sm:px-6">
                <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FFEDD5] text-xs font-bold text-[#9A3412]">{initials}</span>
                <div className="min-w-0 flex-1">
                  <p className="break-words text-sm font-semibold text-[#0F172A]">{name}</p>
                  {summary && <p className="break-words text-xs text-[#64748B]">{summary}</p>}
                </div>
                <Link href={`/admin/providers/${encodeURIComponent(provider.id)}`} aria-label={`Review ${name}'s verification`} className="shrink-0 rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-[#FFF7ED]">
                  Review
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export default function AdminDashboardPage() {
  const [period, setPeriod] = useState("7d");
  const [summary, setSummary] = useState(EMPTY_DASHBOARD);
  const [error, setError] = useState("");

  const loading = !error && summary === EMPTY_DASHBOARD;
  const snapshotReady = !loading && !error;
  const reportReady = snapshotReady && summary.period?.key === period;

  useEffect(() => {
    let active = true;
    const query = new URLSearchParams({ period });
    apiClient(`/admin/dashboard/summary?${query}`)
      .then(({ data }) => {
        if (active) setSummary(normalizeDashboardSummary(data, period));
      })
      .catch((err) => {
        if (active) {
          setError(err.message || "Failed to load dashboard summary.");
          setSummary(EMPTY_DASHBOARD);
        }
      });
    return () => { active = false; };
  }, [period]);

  function formatMetric(value) {
    return snapshotReady ? (value?.toLocaleString() ?? "\u2014") : "\u2014";
  }

  const handleExportReport = () => {
    if (!reportReady) return;
    const blob = new Blob(
      [JSON.stringify({ generatedAt: new Date().toISOString(), ...summary }, null, 2)],
      { type: "application/json" }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `serviq-admin-dashboard-${period}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const maxTrendCount = Math.max(...summary.bookingTrend.map((d) => d.count), 1);
  const totalStatusCount = Math.max(
    summary.bookingStatusBreakdown.reduce((acc, item) => acc + item.count, 0),
    1
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-[#64748B] mb-1">
            <span>Administration</span>
            <span>/</span>
            <span className="text-[#0F172A]">Admin Dashboard</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A]">
            Admin <span className="text-[#F97316]">Dashboard</span>
          </h1>
          <p className="text-sm text-[#64748B] mt-1">
            Marketplace overview — customers, providers, bookings and finances at a glance.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative">
            <select
              aria-label="Select time period"
              value={period}
              onChange={(e) => { setError(""); setSummary(EMPTY_DASHBOARD); setPeriod(e.target.value); }}
              className="appearance-none bg-white border border-[#E2E8F0] text-[#0F172A] text-sm font-medium rounded-xl pl-3.5 pr-9 py-2.5 shadow-sm focus:outline-none focus:border-[#F97316]"
            >
              {Object.entries(PERIOD_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
            <ChevronDown className="w-4 h-4 text-[#64748B] pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
          </div>

          <button
            type="button"
            onClick={handleExportReport}
            disabled={!reportReady}
            className="inline-flex items-center gap-2 bg-[#F97316] hover:bg-[#EA580C] text-white text-sm font-semibold rounded-xl px-4 py-2.5 shadow-sm transition-colors cursor-pointer disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            Export report
          </button>
        </div>
      </div>

      {error && (
        <div className="px-4 py-3 rounded-xl bg-[#FEE2E2] border border-[#FCA5A5] text-sm font-medium text-[#DC2626]">
          {error}
        </div>
      )}

      {snapshotReady && !reportReady && (
        <p role="status" className="rounded-xl border border-[#FDBA74] bg-[#FFF7ED] px-4 py-3 text-sm text-[#9A3412]">
          The connected backend did not return data for this period. Update or restart the backend and reload the dashboard.
        </p>
      )}

      {/* KPI Grid (8 Cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Total Customers"
          value={formatMetric(summary.users.totalCustomers)}
          change="Registered customer accounts"
          changeTone="neutral"
          icon={Users}
        />
        <StatCard
          title="Active Providers"
          value={formatMetric(summary.users.activeProviders)}
          icon={Briefcase}
        />
        <StatCard
          title="Active Services"
          value={formatMetric(summary.services.activeServices)}
          change={snapshotReady && typeof summary.services.activeCategories === "number" ? `${summary.services.activeCategories} active categories` : undefined}
          changeTone="neutral"
          icon={Layers}
        />
        <StatCard
          title="Total Bookings"
          value={formatMetric(summary.bookings.totalBookings)}
          change={reportReady ? `${formatMetric(summary.bookings.activeBookings)} currently active · ${PERIOD_LABELS[period]}` : undefined}
          icon={CalendarCheck}
        />
        <StatCard
          title="Completed Bookings"
          value={formatMetric(summary.bookings.completedBookings)}
          change="Requested in the selected period and now completed"
          icon={CreditCard}
        />
        <StatCard
          title="Inactive Services"
          value={formatMetric(summary.services.inactiveServices)}
          change="Paused or archived"
          changeTone="neutral"
          icon={Percent}
        />
        <StatCard
          title="Open Disputes"
          value={formatMetric(summary.actionRequired.openDisputes)}
          change="Requires admin review"
          changeTone="danger"
          icon={AlertTriangle}
        />
        <StatCard
          title="Pending Payouts"
          value={formatMetric(summary.actionRequired.pendingPayouts)}
          change="Awaiting approval"
          changeTone="warning"
          icon={BadgeDollarSign}
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Booking trend */}
        <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-sm">
          <div className="flex items-start justify-between mb-6">
            <div>
              <h2 className="text-base font-semibold text-[#0F172A]">Booking trend</h2>
              <p className="text-xs text-[#64748B] mt-0.5">{period === "all" ? "Booking requests per month" : "Booking requests per day"} · {PERIOD_LABELS[period]}</p>
            </div>
          </div>

          {loading && <p role="status" className="text-sm text-[#64748B]">Loading booking trend...</p>}
          {reportReady && summary.bookingTrend.length === 0 && <p className="text-sm text-[#64748B]">No bookings in this period.</p>}
          <div className="flex items-end gap-3 overflow-x-auto pt-4">
            {summary.bookingTrend.map((item) => {
              const label = formatTrendDate(item.date, period === "all");
              const heightPct =
                item.count === 0 ? 8 : Math.max(12, Math.round((item.count / maxTrendCount) * 100));
              const isPeak = item.count > 0 && item.count === maxTrendCount;
              return (
                <div key={item.date} title={`${label}: ${item.count} bookings`} className="flex min-w-10 flex-1 flex-col items-center gap-2 h-44 justify-end group">
                  <span className="text-[11px] font-semibold text-[#64748B] opacity-0 group-hover:opacity-100 transition-opacity">
                    {item.count}
                  </span>
                  <div className="w-full max-w-[44px] flex-1 flex items-end">
                    <div
                      style={{ height: `${heightPct}%` }}
                      className={`w-full rounded-t-xl transition-all ${
                        item.count === 0
                          ? "bg-[#FFF7ED]"
                          : isPeak
                          ? "bg-[#F97316]"
                          : "bg-[#FDBA74] group-hover:bg-[#F97316]"
                      }`}
                    />
                  </div>
                  <span className="text-xs font-medium text-[#64748B]">{label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Booking status breakdown */}
        <div className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-base font-semibold text-[#0F172A]">Booking status</h2>
            <span className="text-xs font-medium text-[#64748B]">{PERIOD_LABELS[period]}</span>
          </div>

          <div className="space-y-3.5">
            {summary.bookingStatusBreakdown.map((row) => {
              const widthPct =
                row.count === 0 ? 0 : Math.max(4, Math.round((row.count / totalStatusCount) * 100));
              return (
                <div key={row.status} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#0F172A]">{row.status}</span>
                    <span className="font-semibold text-[#64748B]">
                      {row.count.toLocaleString()}
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[#FFF7ED] overflow-hidden">
                    <div
                      style={{ width: `${widthPct}%` }}
                      className="h-full rounded-full bg-[#F97316]"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Recent Bookings & Needs Attention */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Recent bookings */}
        <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-[#0F172A]">Recent bookings</h2>
            <Link
              href="/admin/bookings"
              className="px-3 py-1 rounded-lg bg-[#FFF7ED] hover:bg-[#FFEDD5] text-[#EA580C] text-xs font-semibold transition-colors"
            >
              View all
            </Link>
          </div>

          {loading ? (
            <p role="status" className="text-sm text-[#64748B]">Loading bookings...</p>
          ) : !reportReady ? null : summary.recentBookings.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#64748B]">
              No recent bookings in this period.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                    <th className="py-2.5 pr-3">Ref</th>
                    <th className="py-2.5 px-3">Customer</th>
                    <th className="py-2.5 px-3">Service</th>
                    <th className="py-2.5 px-3">Amount</th>
                    <th className="py-2.5 pl-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] text-sm">
                  {summary.recentBookings.map((booking) => (
                    <tr key={booking.id || booking.booking_reference} className="hover:bg-[#FFF7ED]/50">
                      <td className="py-3 pr-3 font-semibold whitespace-nowrap">{booking.booking_reference}</td>
                      <td className="py-3 px-3 whitespace-nowrap">{getCustomerLabel(booking)}</td>
                      <td className="py-3 px-3 whitespace-nowrap">{getServiceLabel(booking)}</td>
                      <td className="py-3 px-3 whitespace-nowrap">{formatMoney(booking.total_amount, booking.currency)}</td>
                      <td className="py-3 pl-3 text-right whitespace-nowrap"><BookingStatusBadge status={booking.booking_status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Needs attention */}
        <div className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-[#0F172A]">Needs attention</h2>
            <Link
              href="/admin/analytics"
              className="text-xs font-semibold text-[#F97316] hover:text-[#EA580C]"
            >
              Analytics →
            </Link>
          </div>

          <div className="space-y-3">
            <Link
              href="/admin/disputes"
              className="flex items-start gap-3 p-3.5 rounded-xl bg-[#FFF7ED] border border-[#FFEDD5] hover:border-[#FDBA74] transition-colors"
            >
              <span className="w-8 h-8 rounded-lg bg-white text-[#DC2626] flex items-center justify-center shrink-0 border border-[#E2E8F0]">
                <AlertTriangle className="w-4 h-4" />
              </span>
              <div>
                <p className="text-sm font-semibold text-[#0F172A]">
                  {formatMetric(summary.actionRequired.openDisputes)} open disputes
                </p>
                <p className="text-xs text-[#64748B]">Awaiting admin investigation &amp; resolution</p>
              </div>
            </Link>

            <Link
              href={VERIFICATION_QUEUE_URL}
              className="flex items-start gap-3 p-3.5 rounded-xl bg-[#FFF7ED] border border-[#FFEDD5] hover:border-[#FDBA74] transition-colors"
            >
              <span className="w-8 h-8 rounded-lg bg-white text-[#F97316] flex items-center justify-center shrink-0 border border-[#E2E8F0]">
                <ShieldCheck className="w-4 h-4" />
              </span>
              <div>
                <p className="text-sm font-semibold text-[#0F172A]">
                  {formatMetric(summary.actionRequired.pendingProviderVerifications)} provider verifications
                </p>
                <p className="text-xs text-[#64748B]">Pending document &amp; profile approval</p>
              </div>
            </Link>

            <Link
              href="/admin/payouts"
              className="flex items-start gap-3 p-3.5 rounded-xl bg-[#FFF7ED] border border-[#FFEDD5] hover:border-[#FDBA74] transition-colors"
            >
              <span className="w-8 h-8 rounded-lg bg-white text-[#B45309] flex items-center justify-center shrink-0 border border-[#E2E8F0]">
                <BadgeDollarSign className="w-4 h-4" />
              </span>
              <div>
                <p className="text-sm font-semibold text-[#0F172A]">
                  {formatMetric(summary.actionRequired.pendingPayouts)} payouts pending approval
                </p>
                <p className="text-xs text-[#64748B]">Review eligible provider payout requests</p>
              </div>
            </Link>

            <Link
              href="/admin/payments"
              className="flex items-start gap-3 p-3.5 rounded-xl bg-[#FFF7ED] border border-[#FFEDD5] hover:border-[#FDBA74] transition-colors"
            >
              <span className="w-8 h-8 rounded-lg bg-white text-[#DC2626] flex items-center justify-center shrink-0 border border-[#E2E8F0]">
                <CreditCard className="w-4 h-4" />
              </span>
              <div>
                <p className="text-sm font-semibold text-[#0F172A]">
                  {formatMetric(summary.actionRequired.failedOrPendingPayments)} checkout transactions need attention
                </p>
                <p className="text-xs text-[#64748B]">Pending verification or failed</p>
              </div>
            </Link>
          </div>
        </div>
      </div>

      {/* Bottom Row: Pending Provider Verifications & Recent Admin Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ProviderVerificationCard />

        {/* Recent admin activity */}
        <div className="min-w-0 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm sm:p-6">
          <div className="mb-4 flex min-h-10 items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-[#0F172A]">Recent admin activity</h2>
            <Link
              href="/admin/audit-logs"
              className="text-xs font-semibold text-[#64748B] hover:text-[#F97316]"
            >
              Audit trail
            </Link>
          </div>

          {loading ? (
            <p role="status" className="text-sm text-[#64748B]">Loading activity...</p>
          ) : !reportReady ? null : summary.recentAuditLogs.length === 0 ? (
            <p className="text-sm text-[#64748B] py-6 text-center">
              No administrative activity in this period.
            </p>
          ) : (
            <div className="divide-y divide-[#E2E8F0]">
              {summary.recentAuditLogs.slice(0, 5).map((log, idx) => (
                <div key={`${log.action}-${idx}`} className="py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#0F172A] truncate">{log.description || log.action}</p>
                    <p className="text-xs text-[#64748B] mt-0.5">by {log.actor_role || "Administrator"}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs text-[#64748B] shrink-0">
                    <Clock className="w-3 h-3" />
                    {formatAuditTime(log.logged_at)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
