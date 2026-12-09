"use client";

import { useMemo, useState } from "react";

type BookingStatus = "Completed" | "Pending" | "Cancelled";
type TabKey = "Overview" | "Bookings" | "Revenue" | "Customers";

type Booking = {
  id: string;
  customer: string;
  service: string;
  amount: number;
  status: BookingStatus;
};

const bookingStats = [
  { month: "Jan", value: 42 },
  { month: "Feb", value: 58 },
  { month: "Mar", value: 48 },
  { month: "Apr", value: 72 },
  { month: "May", value: 64 },
  { month: "Jun", value: 88 },
  { month: "Jul", value: 76 },
  { month: "Aug", value: 95 },
  { month: "Sep", value: 68 },
  { month: "Oct", value: 82 },
  { month: "Nov", value: 90 },
  { month: "Dec", value: 100 },
];

const recentBookings: Booking[] = [
  { id: "BK-1001", customer: "Kasun Perera", service: "Home Cleaning", amount: 8500, status: "Completed" },
  { id: "BK-1002", customer: "Nimal Silva", service: "AC Repair", amount: 12000, status: "Pending" },
  { id: "BK-1003", customer: "Amaya Fernando", service: "Plumbing", amount: 6500, status: "Completed" },
  { id: "BK-1004", customer: "Tharushi Jay", service: "Electrical", amount: 9500, status: "Cancelled" },
  { id: "BK-1005", customer: "Ravindu Perera", service: "Painting", amount: 18000, status: "Completed" },
];

const initialStats = {
  users: 1284,
  providers: 346,
  bookings: 892,
  revenue: 2456800,
  commission: 245680,
  disputes: 18,
};

const statCards = [
  { label: "Total Users", key: "users", icon: "👥", change: "+12.5%", description: "Registered platform users" },
  { label: "Service Providers", key: "providers", icon: "🛠️", change: "+8.2%", description: "Registered professionals" },
  { label: "Total Bookings", key: "bookings", icon: "📅", change: "+18.4%", description: "Platform booking activity" },
  { label: "Total Revenue", key: "revenue", icon: "💰", change: "+15.8%", description: "Total booking revenue" },
  { label: "Commission", key: "commission", icon: "📊", change: "+10.2%", description: "Platform commission" },
  { label: "Disputes", key: "disputes", icon: "⚠️", change: "Needs review", description: "Disputes requiring attention" },
] as const;

const tabs: TabKey[] = ["Overview", "Bookings", "Revenue", "Customers"];

const statusBadgeStyles: Record<BookingStatus, string> = {
  Completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Pending: "bg-amber-50 text-amber-700 border-amber-200",
  Cancelled: "bg-rose-50 text-rose-700 border-rose-200",
};

const formatLKR = (value: number) =>
  new Intl.NumberFormat("en-LK", {
    style: "currency",
    currency: "LKR",
    maximumFractionDigits: 0,
  }).format(value);

export function AnalyticsDashboard() {
  const [activeTab, setActiveTab] = useState<TabKey>("Overview");
  const [period, setPeriod] = useState("30d");

  const maxChartValue = useMemo(
    () => Math.max(...bookingStats.map((item) => item.value), 1),
    []
  );

  const handleExportCsv = () => {
    const headers = ["Booking ID", "Customer", "Service", "Amount (LKR)", "Status"];
    const rows = recentBookings.map((b) => [b.id, b.customer, b.service, b.amount, b.status]);
    const csv = [headers, ...rows].map((row) => row.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `serviq-analytics-${period}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#F97316]">
            SERVIQ / ADMINISTRATION
          </p>
          <h1 className="text-2xl font-bold text-[#0F172A] mt-1">
            Analytics &amp; Reports
          </h1>
          <p className="text-sm text-[#64748B] mt-1">
            Monitor platform performance and business insights.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
            <span className="w-2 h-2 rounded-full bg-[#F97316]" />
            DEMO MODE
          </span>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            ↓ Export CSV
          </button>
        </div>
      </div>

      {/* Demo Notice */}
      <div className="bg-[#FFF7ED] border border-[#FED7AA] rounded-2xl px-4 py-3 flex items-start gap-3">
        <span className="text-[#F97316] font-bold text-sm mt-0.5">ⓘ</span>
        <div>
          <p className="text-sm font-semibold text-[#0F172A]">Demo Environment</p>
          <p className="text-xs text-[#64748B]">
            All figures shown here are sample data, not live platform records.
          </p>
        </div>
      </div>

      {/* Tabs & Period Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#E2E8F0]">
        <div className="flex items-center gap-6">
          {tabs.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`pb-3 text-sm font-semibold transition-colors cursor-pointer ${
                activeTab === tab
                  ? "text-[#F97316] border-b-2 border-[#F97316]"
                  : "text-[#64748B] hover:text-[#0F172A]"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="pb-2">
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            aria-label="Select reporting period"
            className="px-3 py-1.5 rounded-xl bg-white border border-[#E2E8F0] text-sm text-[#0F172A] focus:outline-none focus:border-[#F97316]"
          >
            <option value="7d">7 days</option>
            <option value="30d">30 days</option>
            <option value="90d">90 days</option>
            <option value="1y">1 year</option>
          </select>
        </div>
      </div>

      {/* KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {statCards.map((card) => {
          const rawValue = initialStats[card.key];
          const displayValue =
            card.key === "revenue" || card.key === "commission"
              ? formatLKR(rawValue)
              : rawValue.toLocaleString();

          return (
            <div
              key={card.key}
              className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-sm flex flex-col justify-between"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-[#64748B]">{card.label}</span>
                <span className="w-9 h-9 rounded-xl bg-[#FFF7ED] flex items-center justify-center text-base">
                  {card.icon}
                </span>
              </div>
              <div className="mt-3">
                <p className="text-2xl font-bold text-[#0F172A]">{displayValue}</p>
                <p className="text-xs text-[#64748B] mt-1">{card.description}</p>
              </div>
              <p className="text-xs font-semibold text-[#F97316] mt-3">{card.change}</p>
            </div>
          );
        })}
      </div>

      {/* Monthly Bookings Chart */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-bold text-[#0F172A]">Monthly Booking Volume</h2>
            <p className="text-xs text-[#64748B]">Platform-wide booking activity trend</p>
          </div>
        </div>

        <div className="h-48 flex items-end gap-2 sm:gap-4 pt-4">
          {bookingStats.map((item) => {
            const heightPercent = Math.round((item.value / maxChartValue) * 100);
            return (
              <div key={item.month} className="flex-1 flex flex-col items-center gap-2">
                <div className="w-full h-36 flex items-end justify-center">
                  <div
                    style={{ height: `${heightPercent}%` }}
                    className="w-full max-w-[28px] rounded-t-lg bg-[#F97316] hover:bg-[#EA580C] transition-colors"
                    title={`${item.month}: ${item.value} bookings`}
                  />
                </div>
                <span className="text-xs text-[#64748B]">{item.month}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Recent Bookings Table */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-sm overflow-x-auto">
        <div className="mb-4">
          <h2 className="text-base font-bold text-[#0F172A]">Recent Bookings</h2>
          <p className="text-xs text-[#64748B]">Latest marketplace service transactions</p>
        </div>

        <table className="w-full text-sm text-left">
          <thead>
            <tr className="text-xs font-semibold uppercase tracking-wider text-[#64748B] border-b border-[#E2E8F0]">
              <th className="py-3 pr-4">Booking ID</th>
              <th className="py-3 pr-4">Customer</th>
              <th className="py-3 pr-4">Service</th>
              <th className="py-3 pr-4">Amount</th>
              <th className="py-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {recentBookings.map((booking) => (
              <tr
                key={booking.id}
                className="border-b border-[#F1F5F9] last:border-0 hover:bg-[#FFF7ED]/50"
              >
                <td className="py-3 pr-4 font-semibold text-[#0F172A]">{booking.id}</td>
                <td className="py-3 pr-4 text-[#0F172A]">{booking.customer}</td>
                <td className="py-3 pr-4 text-[#64748B]">{booking.service}</td>
                <td className="py-3 pr-4 font-medium text-[#0F172A]">
                  {formatLKR(booking.amount)}
                </td>
                <td className="py-3">
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                      statusBadgeStyles[booking.status]
                    }`}
                  >
                    {booking.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default AnalyticsDashboard;
