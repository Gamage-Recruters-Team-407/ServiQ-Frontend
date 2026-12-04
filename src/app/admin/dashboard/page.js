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
import { adminService } from "@/services/adminService";

const EMPTY_DASHBOARD = {
  users: {
    totalCustomers: 0,
    totalProviders: 0,
    suspendedUsers: 0,
    pendingProviderVerifications: 0
  },
  services: {
    activeServices: 0,
    inactiveServices: 0,
    activeCategories: 0
  },
  bookings: {
    totalBookings: 0,
    activeBookings: 0,
    completedBookings: 0
  },
  actionRequired: {
    pendingProviderVerifications: 0,
    failedOrPendingPayments: 0,
    pendingPayouts: 0,
    openDisputes: 0
  },
  weeklyBookings: [
    { day: "Mon", count: 0 },
    { day: "Tue", count: 0 },
    { day: "Wed", count: 0 },
    { day: "Thu", count: 0 },
    { day: "Fri", count: 0 },
    { day: "Sat", count: 0 },
    { day: "Sun", count: 0 }
  ],
  bookingStatusBreakdown: [
    { label: "Completed", count: 0, color: "bg-[#15803D]" },
    { label: "Confirmed", count: 0, color: "bg-[#F97316]" },
    { label: "In Progress", count: 0, color: "bg-[#FDBA74]" },
    { label: "Requested", count: 0, color: "bg-[#B45309]" },
    { label: "Cancelled", count: 0, color: "bg-[#DC2626]" },
    { label: "Disputed", count: 0, color: "bg-[#991B1B]" }
  ],
  recentBookings: [],
  pendingProviders: [],
  recentAuditLogs: []
};

const BOOKING_STATUS_STYLES = {
  Requested: { pill: "bg-[#FFEDD5] text-[#B45309]", dot: "bg-[#B45309]" },
  Confirmed: { pill: "bg-[#DCFCE7] text-[#15803D]", dot: "bg-[#15803D]" },
  "In Progress": { pill: "bg-[#FFF7ED] text-[#EA580C]", dot: "bg-[#F97316]" },
  Completed: { pill: "bg-[#DCFCE7] text-[#15803D]", dot: "bg-[#15803D]" },
  Cancelled: { pill: "bg-[#FEE2E2] text-[#DC2626]", dot: "bg-[#DC2626]" },
  Disputed: { pill: "bg-[#FFEDD5] text-[#B45309]", dot: "bg-[#DC2626]" }
};

function formatTimeAgo(dateString) {
  if (!dateString) return "—";
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export default function AdminDashboardPage() {
  const [period, setPeriod] = useState("7d");
  const [summary, setSummary] = useState(EMPTY_DASHBOARD);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [approvingId, setApprovingId] = useState(null);

  useEffect(() => {
    let active = true;
    async function loadSummary() {
      setLoading(true);
      setError("");
      try {
        const res = await adminService.getDashboardSummary();
        if (!active || !res?.data) return;
        const apiData = res.data;
        setSummary((prev) => ({
          ...prev,
          users: apiData.users || prev.users,
          services: apiData.services || prev.services,
          bookings: apiData.bookings || prev.bookings,
          actionRequired: apiData.actionRequired || prev.actionRequired,
          bookingStatusBreakdown: [
            { label: "Completed", count: apiData.bookings?.completedBookings ?? 0, color: "bg-[#15803D]" },
            { label: "Active", count: apiData.bookings?.activeBookings ?? 0, color: "bg-[#F97316]" }
          ],
          recentAuditLogs: Array.isArray(apiData.recentAuditLogs)
            ? apiData.recentAuditLogs.map((log) => ({
                action: log.description || log.action,
                actor_role: log.actor_role || "Administrator",
                timeLabel: formatTimeAgo(log.logged_at)
              }))
            : []
        }));
      } catch (err) {
        if (active) {
          setError(err.message || "Failed to load dashboard summary.");
          setSummary(EMPTY_DASHBOARD);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadSummary();
    return () => {
      active = false;
    };
  }, [period]);

  const handleExportReport = () => {
    const blob = new Blob(
      [JSON.stringify({ period, generatedAt: new Date().toISOString(), ...summary }, null, 2)],
      { type: "application/json" }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `serviq-admin-dashboard-${period}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleQuickApprove = async (providerId) => {
    setApprovingId(providerId);
    try {
      await adminService.reviewProviderVerification(
        providerId,
        "Verified",
        "Quick approved from Admin Dashboard"
      );
      setSummary((prev) => ({
        ...prev,
        pendingProviders: prev.pendingProviders.filter((p) => p.id !== providerId),
        actionRequired: {
          ...prev.actionRequired,
          pendingProviderVerifications: Math.max(
            0,
            prev.actionRequired.pendingProviderVerifications - 1
          )
        }
      }));
    } catch (err) {
      setError(err.message || "Failed to approve provider.");
    } finally {
      setApprovingId(null);
    }
  };

  const maxWeekly = Math.max(...summary.weeklyBookings.map((d) => d.count), 1);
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
              onChange={(e) => setPeriod(e.target.value)}
              className="appearance-none bg-white border border-[#E2E8F0] text-[#0F172A] text-sm font-medium rounded-xl pl-3.5 pr-9 py-2.5 shadow-sm focus:outline-none focus:border-[#F97316]"
            >
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
              <option value="all">All time</option>
            </select>
            <ChevronDown className="w-4 h-4 text-[#64748B] pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
          </div>

          <button
            type="button"
            onClick={handleExportReport}
            className="inline-flex items-center gap-2 bg-[#F97316] hover:bg-[#EA580C] text-white text-sm font-semibold rounded-xl px-4 py-2.5 shadow-sm transition-colors cursor-pointer"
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

      {/* KPI Grid (8 Cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Total Customers"
          value={loading ? "—" : summary.users.totalCustomers.toLocaleString()}
          change="Registered customer accounts"
          changeTone="neutral"
          icon={Users}
        />
        <StatCard
          title="Active Providers"
          value={loading ? "—" : summary.users.totalProviders.toLocaleString()}
          change={`${summary.users.suspendedUsers} suspended accounts`}
          changeTone="neutral"
          icon={Briefcase}
        />
        <StatCard
          title="Active Services"
          value={loading ? "—" : summary.services.activeServices.toLocaleString()}
          change={`${summary.services.activeCategories} active categories`}
          changeTone="neutral"
          icon={Layers}
        />
        <StatCard
          title="Total Bookings"
          value={loading ? "—" : summary.bookings.totalBookings.toLocaleString()}
          change={`${summary.bookings.activeBookings.toLocaleString()} currently active`}
          icon={CalendarCheck}
        />
        <StatCard
          title="Completed Bookings"
          value={loading ? "—" : summary.bookings.completedBookings.toLocaleString()}
          change="Total completed services"
          icon={CreditCard}
        />
        <StatCard
          title="Inactive Services"
          value={loading ? "—" : summary.services.inactiveServices.toLocaleString()}
          change="Paused or archived"
          changeTone="neutral"
          icon={Percent}
        />
        <StatCard
          title="Open Disputes"
          value={loading ? "—" : summary.actionRequired.openDisputes.toLocaleString()}
          change="Requires admin review"
          changeTone="danger"
          icon={AlertTriangle}
        />
        <StatCard
          title="Pending Payouts"
          value={loading ? "—" : summary.actionRequired.pendingPayouts.toLocaleString()}
          change="Awaiting approval"
          changeTone="warning"
          icon={BadgeDollarSign}
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Bookings this week */}
        <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-sm">
          <div className="flex items-start justify-between mb-6">
            <div>
              <h2 className="text-base font-semibold text-[#0F172A]">Bookings this week</h2>
              <p className="text-xs text-[#64748B] mt-0.5">Total bookings created per day</p>
            </div>
          </div>

          <div className="h-52 flex items-end justify-between gap-3 pt-4">
            {summary.weeklyBookings.map((item) => {
              const heightPct =
                item.count === 0 ? 8 : Math.max(12, Math.round((item.count / maxWeekly) * 100));
              const isPeak = item.count > 0 && item.count === maxWeekly;
              return (
                <div key={item.day} className="flex-1 flex flex-col items-center gap-2 h-full justify-end group">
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
                  <span className="text-xs font-medium text-[#64748B]">{item.day}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Booking status breakdown */}
        <div className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-base font-semibold text-[#0F172A]">Booking status</h2>
            <span className="text-xs font-medium text-[#64748B]">All time</span>
          </div>

          <div className="space-y-3.5">
            {summary.bookingStatusBreakdown.map((row) => {
              const widthPct =
                row.count === 0 ? 0 : Math.max(4, Math.round((row.count / totalStatusCount) * 100));
              return (
                <div key={row.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#0F172A]">{row.label}</span>
                    <span className="font-semibold text-[#64748B]">
                      {row.count.toLocaleString()}
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[#FFF7ED] overflow-hidden">
                    <div
                      style={{ width: `${widthPct}%` }}
                      className={`h-full rounded-full ${row.color}`}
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

          {summary.recentBookings.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#64748B]">
              No recent bookings to display yet.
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
                  {summary.recentBookings.map((b) => {
                    const badge = BOOKING_STATUS_STYLES[b.status] || {
                      pill: "bg-[#FFF7ED] text-[#0F172A]",
                      dot: "bg-[#64748B]"
                    };
                    return (
                      <tr key={b.ref} className="hover:bg-[#FFF7ED]/50 transition-colors">
                        <td className="py-3 pr-3 font-semibold text-[#0F172A] whitespace-nowrap">
                          {b.ref}
                        </td>
                        <td className="py-3 px-3 text-[#0F172A] whitespace-nowrap">{b.customer}</td>
                        <td className="py-3 px-3 text-[#64748B] whitespace-nowrap">{b.service}</td>
                        <td className="py-3 px-3 font-medium text-[#0F172A] whitespace-nowrap">
                          {b.amount}
                        </td>
                        <td className="py-3 pl-3 text-right whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${badge.pill}`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`} />
                            {b.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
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
                  {summary.actionRequired.openDisputes} open disputes
                </p>
                <p className="text-xs text-[#64748B]">Awaiting admin investigation &amp; resolution</p>
              </div>
            </Link>

            <Link
              href="/admin/users"
              className="flex items-start gap-3 p-3.5 rounded-xl bg-[#FFF7ED] border border-[#FFEDD5] hover:border-[#FDBA74] transition-colors"
            >
              <span className="w-8 h-8 rounded-lg bg-white text-[#F97316] flex items-center justify-center shrink-0 border border-[#E2E8F0]">
                <ShieldCheck className="w-4 h-4" />
              </span>
              <div>
                <p className="text-sm font-semibold text-[#0F172A]">
                  {summary.actionRequired.pendingProviderVerifications} provider verifications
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
                  {summary.actionRequired.pendingPayouts} payouts pending approval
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
                  {summary.actionRequired.failedOrPendingPayments} failed or pending payments
                </p>
                <p className="text-xs text-[#64748B]">Needs reconciliation &amp; status check</p>
              </div>
            </Link>
          </div>
        </div>
      </div>

      {/* Bottom Row: Pending Provider Verifications & Recent Admin Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Pending provider verifications */}
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-[#0F172A]">
              Pending provider verifications
            </h2>
            <Link
              href="/admin/users"
              className="px-3 py-1 rounded-lg bg-[#FFF7ED] hover:bg-[#FFEDD5] text-[#EA580C] text-xs font-semibold transition-colors"
            >
              Review
            </Link>
          </div>

          {summary.pendingProviders.length === 0 ? (
            <p className="text-sm text-[#64748B] py-6 text-center">
              No pending provider verifications in the queue.
            </p>
          ) : (
            <div className="divide-y divide-[#E2E8F0]">
              {summary.pendingProviders.map((prov) => (
                <div
                  key={prov.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-9 h-9 rounded-full bg-[#FFEDD5] text-[#EA580C] text-xs font-bold flex items-center justify-center shrink-0">
                      {prov.initials}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#0F172A] truncate">
                        {prov.name}
                      </p>
                      <p className="text-xs text-[#64748B] truncate">{prov.meta}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={approvingId === prov.id}
                    onClick={() => handleQuickApprove(prov.id)}
                    className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] hover:border-[#F97316] hover:bg-[#FFF7ED] text-xs font-semibold text-[#0F172A] hover:text-[#EA580C] transition-colors shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    {approvingId === prov.id ? "Approving..." : "Approve"}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent admin activity */}
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-[#0F172A]">Recent admin activity</h2>
            <Link
              href="/admin/audit-logs"
              className="text-xs font-semibold text-[#64748B] hover:text-[#F97316]"
            >
              Audit trail
            </Link>
          </div>

          {summary.recentAuditLogs.length === 0 ? (
            <p className="text-sm text-[#64748B] py-6 text-center">
              No recent admin activity recorded yet.
            </p>
          ) : (
            <div className="divide-y divide-[#E2E8F0]">
              {summary.recentAuditLogs.map((log, idx) => (
                <div key={`${log.action}-${idx}`} className="py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#0F172A] truncate">{log.action}</p>
                    <p className="text-xs text-[#64748B] mt-0.5">by {log.actor_role}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs text-[#64748B] shrink-0">
                    <Clock className="w-3 h-3" />
                    {log.timeLabel}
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
