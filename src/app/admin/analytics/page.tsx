"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Users,
  Wrench,
  Calendar,
  Wallet,
  Percent,
  AlertTriangle,
  ShieldCheck,
  RefreshCw,
  Download,
  ChevronDown,
  FileSpreadsheet,
  FileText
} from "lucide-react";
import { adminService } from "@/services/adminService";

type TabKey = "Overview" | "Bookings" | "Revenue" | "Operations";

type OverviewData = {
  kpis: {
    totalUsers: number;
    totalProviders: number;
    totalBookings: number;
    totalRevenue: number;
    totalCommission: number;
    openDisputes: number;
  };
  monthlyTrend: { month: string; value: number }[];
  recentBookings: {
    _id: string;
    booking_reference: string;
    booking_status: string;
    service_location?: { city?: string } | null;
    created_at: string;
  }[];
};

type BookingReportData = {
  statusBreakdown: { status: string; count: number }[];
  categoryBreakdown: { category: string; count: number }[];
  bookings: {
    _id: string;
    booking_reference: string;
    booking_status: string;
    service_location?: { city?: string };
    created_at: string;
  }[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
};

type FinancialReportData = {
  payments: { status: string; count: number; totalAmount: number }[];
  commissions: { status: string; count: number; grossAmount: number; commissionAmount: number }[];
  earnings: { status: string; count: number; netAmount: number }[];
  payouts: { status: string; count: number; totalAmount: number }[];
};

type OperationalReportData = {
  userStatuses: { status: string; count: number }[];
  providerVerifications: { status: string; count: number }[];
  reviews: { totalReviews: number; averageRating: number };
  disputes: { status: string; category: string; count: number }[];
};

const tabs: TabKey[] = ["Overview", "Bookings", "Revenue", "Operations"];

const BOOKING_STATUS_OPTIONS = [
  "",
  "Requested",
  "Accepted",
  "Confirmed",
  "In Progress",
  "Completed",
  "Cancelled",
  "Disputed",
];

const PAYMENT_STATUS_OPTIONS = [
  "",
  "Pending",
  "Processing",
  "Successful",
  "Failed",
  "Cancelled",
  "Refunded",
];

const formatLKR = (value: number) =>
  new Intl.NumberFormat("en-LK", {
    style: "currency",
    currency: "LKR",
    maximumFractionDigits: 0,
  }).format(value || 0);

const getStatusBadgeStyle = (status: string) => {
  switch (status) {
    case "Completed":
    case "Successful":
    case "Verified":
    case "Active":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "Pending":
    case "Requested":
    case "In Progress":
    case "Under Review":
      return "bg-amber-50 text-amber-700 border-amber-200";
    case "Cancelled":
    case "Failed":
    case "Disputed":
    case "Rejected":
    case "Suspended":
      return "bg-rose-50 text-rose-700 border-rose-200";
    default:
      return "bg-slate-50 text-slate-700 border-slate-200";
  }
};

export function AnalyticsDashboard() {
  const [activeTab, setActiveTab] = useState<TabKey>("Overview");
  const [period, setPeriod] = useState("30d");
  const [isCustomRange, setIsCustomRange] = useState(false);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [bookingStatus, setBookingStatus] = useState("");
  const [recentPage, setRecentPage] = useState(1);
  const [recentDate, setRecentDate] = useState("");
  const [recentSearch, setRecentSearch] = useState("");
  const RECENT_PAGE_SIZE = 5;
  const [bookingPage, setBookingPage] = useState(1);
  const [bookingDate, setBookingDate] = useState("");
  const [bookingSearch, setBookingSearch] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("");

  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setExportMenuOpen(false);
  }, [activeTab]);

  useEffect(() => {
    if (!exportMenuOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(event.target as Node)) {
        setExportMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setExportMenuOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [exportMenuOpen]);

  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [bookingReport, setBookingReport] = useState<BookingReportData | null>(null);
  const [financialReport, setFinancialReport] = useState<FinancialReportData | null>(null);
  const [operationalReport, setOperationalReport] = useState<OperationalReportData | null>(null);
  const requestIdRef = useRef(0);
  const prefetchedKeyRef = useRef<string>("");

  const CACHE_STORAGE_KEY = "serviq_analytics_cache_v1";

  const readCache = useCallback((cacheKey: string) => {
    if (typeof window === "undefined") return null;
    try {
      const raw = window.sessionStorage.getItem(CACHE_STORAGE_KEY);
      if (!raw) return null;
      const store = JSON.parse(raw) as Record<string, { ts: number; data: unknown }>;
      const entry = store[cacheKey];
      // Serve instant stale-while-revalidate snapshot up to 5 minutes old
      if (entry && Date.now() - entry.ts < 5 * 60 * 1000) {
        return entry.data;
      }
    } catch {
      return null;
    }
    return null;
  }, []);

  const writeCache = useCallback((cacheKey: string, data: unknown) => {
    if (typeof window === "undefined") return;
    try {
      const raw = window.sessionStorage.getItem(CACHE_STORAGE_KEY);
      const store: Record<string, { ts: number; data: unknown }> = raw ? JSON.parse(raw) : {};
      store[cacheKey] = { ts: Date.now(), data };
      const keys = Object.keys(store);
      if (keys.length > 24) {
        keys.sort((a, b) => store[a].ts - store[b].ts).slice(0, keys.length - 24).forEach((k) => delete store[k]);
      }
      window.sessionStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(store));
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const buildFilterParams = useCallback(() => {
    const params: Record<string, string> = { period };
    if (startDate) params.startDate = startDate;
    if (endDate) params.endDate = endDate;
    if (bookingStatus) params.bookingStatus = bookingStatus;
    if (paymentStatus) params.paymentStatus = paymentStatus;
    return params;
  }, [period, startDate, endDate, bookingStatus, paymentStatus]);

  const prefetchOtherTabs = useCallback(
    async (params: Record<string, string>, filterSig: string) => {
      if (prefetchedKeyRef.current === filterSig) return;
      prefetchedKeyRef.current = filterSig;

      const tasks: Promise<void>[] = [];
      if (activeTab !== "Bookings") {
        tasks.push(
          adminService
            .getBookingReport({ ...params, page: 1, limit: RECENT_PAGE_SIZE })
            .then((res) => {
              setBookingReport(res.data);
              writeCache(`Bookings:${filterSig}:p1`, res.data);
            })
            .catch(() => {})
        );
      }
      if (activeTab !== "Revenue") {
        tasks.push(
          adminService
            .getFinancialReport(params)
            .then((res) => {
              setFinancialReport(res.data);
              writeCache(`Revenue:${filterSig}`, res.data);
            })
            .catch(() => {})
        );
      }
      if (activeTab !== "Operations") {
        tasks.push(
          adminService
            .getOperationalReport(params)
            .then((res) => {
              setOperationalReport(res.data);
              writeCache(`Operations:${filterSig}`, res.data);
            })
            .catch(() => {})
        );
      }
      if (activeTab !== "Overview") {
        tasks.push(
          adminService
            .getAnalyticsOverview(params)
            .then((res) => {
              setOverview(res.data);
              writeCache(`Overview:${filterSig}`, res.data);
            })
            .catch(() => {})
        );
      }
      await Promise.allSettled(tasks);
    },
    [activeTab, writeCache]
  );

  const fetchTabData = useCallback(
    async (silent = false, forceRefresh = false) => {
      const reqId = ++requestIdRef.current;
      const params = buildFilterParams();
      const filterSig = JSON.stringify(params);
      const cacheKey =
        activeTab === "Bookings" ? `Bookings:${filterSig}:p${bookingPage}` : `${activeTab}:${filterSig}`;

      let hydratedFromCache = false;
      if (!forceRefresh) {
        const cached = readCache(cacheKey);
        if (cached) {
          hydratedFromCache = true;
          if (activeTab === "Overview") setOverview(cached as OverviewData);
          else if (activeTab === "Bookings") setBookingReport(cached as BookingReportData);
          else if (activeTab === "Revenue") setFinancialReport(cached as FinancialReportData);
          else if (activeTab === "Operations") setOperationalReport(cached as OperationalReportData);
          setLoading(false);
        }
      }

      if (!silent && !hydratedFromCache) setLoading(true);
      setError(null);
      const requestParams = forceRefresh ? { ...params, refresh: "true" } : params;

      try {
        if (activeTab === "Overview") {
          const res = await adminService.getAnalyticsOverview(requestParams);
          if (reqId !== requestIdRef.current) return;
          setOverview(res.data);
          writeCache(cacheKey, res.data);
        } else if (activeTab === "Bookings") {
          const res = await adminService.getBookingReport({
            ...requestParams,
            page: bookingPage,
            limit: RECENT_PAGE_SIZE,
          });
          if (reqId !== requestIdRef.current) return;
          setBookingReport(res.data);
          writeCache(cacheKey, res.data);
        } else if (activeTab === "Revenue") {
          const res = await adminService.getFinancialReport(requestParams);
          if (reqId !== requestIdRef.current) return;
          setFinancialReport(res.data);
          writeCache(cacheKey, res.data);
        } else if (activeTab === "Operations") {
          const res = await adminService.getOperationalReport(requestParams);
          if (reqId !== requestIdRef.current) return;
          setOperationalReport(res.data);
          writeCache(cacheKey, res.data);
        }
        // Warm sibling tabs in background once active tab is visible
        prefetchOtherTabs(params, filterSig);
      } catch (err) {
        if (reqId !== requestIdRef.current) return;
        if (!silent && !hydratedFromCache) {
          setError(err instanceof Error ? err.message : "Failed to load analytics data");
        }
      } finally {
        if (reqId === requestIdRef.current && (!silent || !hydratedFromCache)) {
          setLoading(false);
        }
      }
    },
    [activeTab, buildFilterParams, bookingPage, readCache, writeCache, prefetchOtherTabs]
  );

  useEffect(() => {
    const hasExistingData =
      (activeTab === "Overview" && overview !== null) ||
      (activeTab === "Bookings" && bookingReport !== null) ||
      (activeTab === "Revenue" && financialReport !== null) ||
      (activeTab === "Operations" && operationalReport !== null);

    fetchTabData(hasExistingData, false);
    const intervalId = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      fetchTabData(true, false);
    }, 30000);
    return () => clearInterval(intervalId);
  }, [fetchTabData]);

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const reportTypeMap: Record<TabKey, string> = {
        Overview: "overview",
        Bookings: "bookings",
        Revenue: "financials",
        Operations: "operations",
      };
      const csv = await adminService.exportAnalyticsCsv({
        ...buildFilterParams(),
        reportType: reportTypeMap[activeTab],
      });
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `serviq-${reportTypeMap[activeTab]}-${period}.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to export CSV");
    } finally {
      setExporting(false);
    }
  };

  const buildPdfBaseStyles = () => `
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0F172A; margin: 24px; font-size: 12px; line-height: 1.4; }
    .header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #F97316; padding-bottom: 12px; margin-bottom: 18px; }
    .brand { font-size: 20px; font-weight: 800; color: #0F172A; }
    .brand span { color: #F97316; }
    .sub { color: #64748B; font-size: 11px; margin-top: 2px; }
    .meta { color: #64748B; font-size: 11px; text-align: right; }
    .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 18px; }
    .kpis-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 18px; }
    .kpi { border: 1px solid #E2E8F0; border-radius: 10px; padding: 10px 12px; background: #F8FAFC; break-inside: avoid; }
    .kpi-label { font-size: 10px; text-transform: uppercase; color: #64748B; font-weight: 700; letter-spacing: 0.03em; }
    .kpi-val { font-size: 16px; font-weight: 800; margin-top: 4px; color: #0F172A; }
    .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 18px; }
    .card { border: 1px solid #E2E8F0; border-radius: 12px; padding: 12px 14px; background: #FFFFFF; break-inside: avoid; margin-bottom: 16px; }
    .grid2 .card { margin-bottom: 0; }
    h3 { font-size: 13px; font-weight: 700; margin: 0 0 8px 0; color: #0F172A; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 8px; }
    th, td { border-bottom: 1px solid #E2E8F0; padding: 6px 8px; text-align: left; }
    th { background: #F8FAFC; font-size: 10px; text-transform: uppercase; color: #64748B; font-weight: 700; }
    tr:last-child td { border-bottom: none; }
    .donut-wrap { display: flex; align-items: center; gap: 16px; margin-bottom: 10px; }
    .legend { flex: 1; }
    .legend-row { display: flex; justify-content: space-between; align-items: center; font-size: 11px; padding: 2px 0; }
    .dot { display: inline-block; width: 8px; height: 8px; border-radius: 999px; margin-right: 6px; vertical-align: middle; }
    .footer { margin-top: 20px; padding-top: 10px; border-top: 1px solid #E2E8F0; display: flex; justify-content: space-between; color: #94A3B8; font-size: 10px; }
    @media print { body { margin: 10mm; } }
  `;

  const buildPdfLineChartSvg = (
    items: Array<{ label: string; value: number }>,
    color = "#F97316",
    formatVal: (v: number) => string = (v) => v.toLocaleString()
  ) => {
    if (!items || items.length === 0) {
      return `<p style="color:#64748B;font-size:11px;text-align:center;padding:16px 0;">No trend data for this period.</p>`;
    }
    const w = 720, h = 165, px = 42, pt = 22, pb = 26, pw = w - px * 2, ph = h - pt - pb;
    const maxV = Math.max(...items.map((t) => Number(t.value || 0)), 1);
    const pts = items.map((t, i) => ({
      label: t.label,
      value: Number(t.value || 0),
      x: items.length === 1 ? px + pw / 2 : px + (i / (items.length - 1)) * pw,
      y: pt + ph - (Number(t.value || 0) / maxV) * ph,
    }));
    const line = pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
    const area =
      pts.length > 1
        ? `${line} L ${pts[pts.length - 1].x.toFixed(1)} ${pt + ph} L ${pts[0].x.toFixed(1)} ${pt + ph} Z`
        : "";
    return `<svg viewBox="0 0 ${w} ${h}" style="width:100%;height:155px;display:block;">
      ${[0, 0.25, 0.5, 0.75, 1]
        .map(
          (r) =>
            `<line x1="${px}" y1="${(pt + ph * (1 - r)).toFixed(1)}" x2="${w - px}" y2="${(
              pt + ph * (1 - r)
            ).toFixed(1)}" stroke="#E2E8F0" stroke-dasharray="4 4" stroke-width="1"/>`
        )
        .join("")}
      ${area ? `<path d="${area}" fill="${color}" fill-opacity="0.14"/>` : ""}
      ${
        pts.length > 1
          ? `<path d="${line}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`
          : ""
      }
      ${pts
        .map(
          (p) =>
            `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4" fill="#FFFFFF" stroke="${color}" stroke-width="2.2"/>` +
            `<text x="${p.x.toFixed(1)}" y="${(p.y - 9).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#0F172A">${formatVal(
              p.value
            )}</text>` +
            `<text x="${p.x.toFixed(1)}" y="${h - 6}" text-anchor="middle" font-size="9.5" fill="#64748B">${p.label}</text>`
        )
        .join("")}
    </svg>`;
  };

  const buildPdfDonutSvg = (
    items: Array<{ label: string; value: number; color: string }>,
    centerVal: string | number,
    centerSub: string
  ) => {
    const total = Math.max(
      items.reduce((s, i) => s + Number(i.value || 0), 0),
      1
    );
    const r = 34;
    const circ = 2 * Math.PI * r;
    let offset = 0;
    const circles = items
      .map((item) => {
        const frac = Number(item.value || 0) / total;
        const dash = frac * circ;
        const el = `<circle cx="48" cy="48" r="${r}" fill="none" stroke="${item.color}" stroke-width="14" stroke-dasharray="${dash.toFixed(
          2
        )} ${(circ - dash).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 48 48)"/>`;
        offset += dash;
        return el;
      })
      .join("");
    const legend = items
      .map((item) => {
        const pct = Math.round((Number(item.value || 0) / total) * 1000) / 10;
        return `<div class="legend-row">
          <span><span class="dot" style="background:${item.color}"></span>${item.label}</span>
          <strong>${item.value.toLocaleString()} <span style="color:#64748B;font-weight:400">(${pct}%)</span></strong>
        </div>`;
      })
      .join("");
    return `<div class="donut-wrap">
      <svg width="96" height="96" viewBox="0 0 96 96" style="flex-shrink:0;">
        <circle cx="48" cy="48" r="${r}" fill="none" stroke="#F1F5F9" stroke-width="14"/>
        ${circles}
        <text x="48" y="46" text-anchor="middle" font-size="14" font-weight="800" fill="#0F172A">${centerVal}</text>
        <text x="48" y="58" text-anchor="middle" font-size="8.5" fill="#64748B">${centerSub}</text>
      </svg>
      <div class="legend">${legend || `<span style="color:#64748B">No data</span>`}</div>
    </div>`;
  };

  const handleDownloadBookingPdf = async () => {
    try {
      const firstRes = await adminService.getBookingReport({
        ...buildFilterParams(),
        page: 1,
        limit: 100,
      });
      const report = firstRes.data;
      let rows = [...(report.bookings || [])];
      const totalPagesToFetch = report.pagination?.totalPages || 1;
      for (let p = 2; p <= totalPagesToFetch; p++) {
        const nextRes = await adminService.getBookingReport({
          ...buildFilterParams(),
          page: p,
          limit: 100,
        });
        rows = rows.concat(nextRes.data.bookings || []);
      }

      let trendSource = overview?.monthlyTrend;
      if (!trendSource) {
        try {
          const ovRes = await adminService.getAnalyticsOverview(buildFilterParams());
          trendSource = ovRes.data?.monthlyTrend || [];
        } catch {
          trendSource = [];
        }
      }

      const total = report.pagination?.total ?? rows.length;
      const denom = Math.max(total, 1);
      const totalAmount = rows.reduce((sum, b) => sum + Number(b.total_amount || 0), 0);
      const avgAmount = rows.length ? Math.round(totalAmount / rows.length) : 0;
      const completedCount = (report.statusBreakdown || []).find((s) => s.status === "Completed")?.count || 0;
      const completionRate = total ? `${Math.round((completedCount / denom) * 1000) / 10}%` : "0%";

      const statusColor = (status: string) =>
        status === "Completed"
          ? "#10B981"
          : status === "Cancelled" || status === "Rejected"
          ? "#F43F5E"
          : status === "Confirmed" || status === "Accepted"
          ? "#0EA5E9"
          : "#F97316";
      const catPalette = ["#F97316", "#0EA5E9", "#10B981", "#8B5CF6", "#F59E0B"];

      const statusDonut = buildPdfDonutSvg(
        (report.statusBreakdown || []).map((s) => ({ label: s.status, value: s.count, color: statusColor(s.status) })),
        total,
        "bookings"
      );
      const categoryDonut = buildPdfDonutSvg(
        (report.categoryBreakdown || []).map((c, idx) => ({
          label: c.category,
          value: c.count,
          color: catPalette[idx % catPalette.length],
        })),
        total,
        "bookings"
      );

      const cityCounts: Record<string, number> = {};
      for (const b of rows) {
        const city = b.service_location?.city || "Unknown";
        cityCounts[city] = (cityCounts[city] || 0) + 1;
      }
      const cityRowsHtml =
        Object.entries(cityCounts)
          .sort((a, b) => b[1] - a[1])
          .map(([city, count]) => {
            const pct = Math.round((count / Math.max(rows.length, 1)) * 1000) / 10;
            return `<tr><td>${city}</td><td style="text-align:right;font-weight:600">${count}</td><td style="text-align:right;color:#64748B">${pct}%</td></tr>`;
          })
          .join("") || `<tr><td colspan="3" style="color:#64748B">No data</td></tr>`;

      const trendPoints = (trendSource || []).map((t) => ({ label: t.month, value: t.value }));
      const trendSvg = buildPdfLineChartSvg(trendPoints, "#F97316");

      const bookingRowsHtml =
        rows
          .map(
            (b) => `<tr>
              <td style="font-weight:600">${b.booking_reference || "-"}</td>
              <td>${b.service_location?.city || "-"}</td>
              <td>${b.service_location?.address || "-"}</td>
              <td style="text-align:right">${Number(b.total_amount || 0).toLocaleString()}</td>
              <td>${b.booking_status || "-"}</td>
              <td>${b.created_at ? new Date(b.created_at).toLocaleDateString("en-CA", { timeZone: "Asia/Colombo" }) : "-"}</td>
            </tr>`
          )
          .join("") || `<tr><td colspan="6" style="color:#64748B">No booking records</td></tr>`;

      const printWin = window.open("", "_blank", "width=1000,height=800");
      if (!printWin) return;
      const generatedAt = new Date().toLocaleString("en-GB", { timeZone: "Asia/Colombo" });

      printWin.document.write(`<!DOCTYPE html>
<html>
<head>
  <title>ServiQ — Booking Analytics Report</title>
  <style>${buildPdfBaseStyles()}</style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">Servi<span>Q</span> Booking Analytics Report</div>
      <div class="sub">Platform-wide booking performance, category &amp; city breakdown, and complete records</div>
    </div>
    <div class="meta">Generated: ${generatedAt} (Asia/Colombo)<br/>Status Filter: ${bookingStatus || "All Statuses"} | Trend: ${period}</div>
  </div>
  <div class="kpis">
    <div class="kpi"><div class="kpi-label">Total Bookings</div><div class="kpi-val">${total.toLocaleString()}</div></div>
    <div class="kpi"><div class="kpi-label">Total Amount</div><div class="kpi-val">LKR ${totalAmount.toLocaleString()}</div></div>
    <div class="kpi"><div class="kpi-label">Avg Booking</div><div class="kpi-val">LKR ${avgAmount.toLocaleString()}</div></div>
    <div class="kpi"><div class="kpi-label">Completion Rate</div><div class="kpi-val">${completionRate}</div></div>
  </div>
  <div class="grid2">
    <div class="card"><h3>Booking Status Breakdown</h3>${statusDonut}</div>
    <div class="card"><h3>Bookings by Category</h3>${categoryDonut}</div>
  </div>
  <div class="card">
    <h3>Booking Volume Trend (${period})</h3>
    ${trendSvg}
  </div>
  <div class="card">
    <h3>Bookings by City</h3>
    <table><thead><tr><th>City</th><th style="text-align:right">Bookings</th><th style="text-align:right">Share</th></tr></thead><tbody>${cityRowsHtml}</tbody></table>
  </div>
  <div class="card" style="break-inside:auto;">
    <h3>Complete Booking Records (${rows.length} of ${total})</h3>
    <table>
      <thead><tr><th>Reference</th><th>City</th><th>Address</th><th style="text-align:right">Amount (LKR)</th><th>Status</th><th>Date</th></tr></thead>
      <tbody>${bookingRowsHtml}</tbody>
    </table>
  </div>
  <div class="footer"><span>ServiQ Admin Console • Booking Analytics Report</span><span>Total Records: ${rows.length} / ${total} (${denom ? "100%" : "0%"})</span></div>
</body>
</html>`);
      printWin.document.close();
      printWin.focus();
      setTimeout(() => printWin.print(), 250);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate PDF report");
    }
  };

  const handleDownloadFinancialPdf = () => {
    if (!financialReport) return;
    const printWin = window.open("", "_blank", "width=1000,height=800");
    if (!printWin) return;

    const totalPayments = financialReport.payments.reduce((s, p) => s + Number(p.totalAmount || 0), 0);
    const totalComm = financialReport.commissions.reduce((s, c) => s + Number(c.commissionAmount || 0), 0);
    const totalEarn = financialReport.earnings.reduce((s, e) => s + Number(e.netAmount || 0), 0);
    const totalPayout = financialReport.payouts.reduce((s, po) => s + Number(po.totalAmount || 0), 0);

    const makeRows = (items: { status: string; count: number; amount: number }[], totalAmt: number) => {
      const denom = Math.max(totalAmt, 1);
      return (
        items
          .map((i) => {
            const pct = Math.round((Number(i.amount || 0) / denom) * 1000) / 10;
            return `<tr><td>${i.status}</td><td style="text-align:right">${i.count}</td><td style="text-align:right;font-weight:600">LKR ${Number(
              i.amount || 0
            ).toLocaleString()}</td><td style="text-align:right;color:#64748B">${pct}%</td></tr>`;
          })
          .join("") || `<tr><td colspan="4" style="color:#64748B">No records</td></tr>`
      );
    };

    const revTrend: Array<{ label: string; value: number }> =
      (financialReport as unknown as { revenueTrend?: Array<{ label: string; value: number }> }).revenueTrend || [];
    const revSvg = buildPdfLineChartSvg(revTrend, "#10B981", (v) => v.toLocaleString());
    const generatedAt = new Date().toLocaleString("en-GB", { timeZone: "Asia/Colombo" });

    printWin.document.write(`<!DOCTYPE html>
<html>
<head>
  <title>ServiQ — Financial &amp; Revenue Report</title>
  <style>${buildPdfBaseStyles()}</style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">Servi<span>Q</span> Financial &amp; Revenue Report</div>
      <div class="sub">Payments, Commissions, Provider Earnings, Payouts &amp; Revenue Trend</div>
    </div>
    <div class="meta">Generated: ${generatedAt} (Asia/Colombo)<br/>Payment Filter: ${paymentStatus || "All Statuses"} | Trend: ${period}</div>
  </div>
  <div class="kpis">
    <div class="kpi"><div class="kpi-label">Total Payments</div><div class="kpi-val">LKR ${totalPayments.toLocaleString()}</div></div>
    <div class="kpi"><div class="kpi-label">Total Commissions</div><div class="kpi-val">LKR ${totalComm.toLocaleString()}</div></div>
    <div class="kpi"><div class="kpi-label">Provider Earnings</div><div class="kpi-val">LKR ${totalEarn.toLocaleString()}</div></div>
    <div class="kpi"><div class="kpi-label">Provider Payouts</div><div class="kpi-val">LKR ${totalPayout.toLocaleString()}</div></div>
  </div>
  <div class="card">
    <h3>Revenue Trend — Successful Payments (${period})</h3>
    ${revSvg}
  </div>
  <div class="grid2">
    <div class="card"><h3>Payments Summary</h3><table><thead><tr><th>Status</th><th style="text-align:right">Count</th><th style="text-align:right">Amount</th><th style="text-align:right">Share</th></tr></thead><tbody>${makeRows(financialReport.payments.map((p) => ({ status: p.status, count: p.count, amount: p.totalAmount })), totalPayments)}</tbody></table></div>
    <div class="card"><h3>Commissions Summary</h3><table><thead><tr><th>Status</th><th style="text-align:right">Count</th><th style="text-align:right">Amount</th><th style="text-align:right">Share</th></tr></thead><tbody>${makeRows(financialReport.commissions.map((c) => ({ status: c.status, count: c.count, amount: c.commissionAmount })), totalComm)}</tbody></table></div>
    <div class="card"><h3>Provider Earnings</h3><table><thead><tr><th>Status</th><th style="text-align:right">Count</th><th style="text-align:right">Amount</th><th style="text-align:right">Share</th></tr></thead><tbody>${makeRows(financialReport.earnings.map((e) => ({ status: e.status, count: e.count, amount: e.netAmount })), totalEarn)}</tbody></table></div>
    <div class="card"><h3>Provider Payouts</h3><table><thead><tr><th>Status</th><th style="text-align:right">Count</th><th style="text-align:right">Amount</th><th style="text-align:right">Share</th></tr></thead><tbody>${makeRows(financialReport.payouts.map((po) => ({ status: po.status, count: po.count, amount: po.totalAmount })), totalPayout)}</tbody></table></div>
  </div>
  <div class="footer"><span>ServiQ Admin Console • Financial &amp; Revenue Report</span><span>Currency: LKR</span></div>
</body>
</html>`);
    printWin.document.close();
    printWin.focus();
    setTimeout(() => printWin.print(), 250);
  };

  const handleDownloadOverviewPdf = async () => {
    if (!overview) return;
    const printWin = window.open("", "_blank", "width=1000,height=800");
    if (!printWin) return;

    try {
      const params = buildFilterParams();
      const [finData, opData] = await Promise.all([
        financialReport
          ? Promise.resolve(financialReport)
          : adminService.getFinancialReport(params).then((r) => r.data).catch(() => null),
        operationalReport
          ? Promise.resolve(operationalReport)
          : adminService.getOperationalReport(params).then((r) => r.data).catch(() => null),
      ]);

      const trend = overview.monthlyTrend || [];
      const trendTotal = trend.reduce((s, t) => s + Number(t.value || 0), 0);
      const trendAvg = trend.length ? Math.round((trendTotal / trend.length) * 10) / 10 : 0;
      const trendPeak = trend.reduce((best, t) => (t.value > best.value ? t : best), { month: "-", value: 0 });
      const svgChart = buildPdfLineChartSvg(
        trend.map((t) => ({ label: t.month, value: t.value })),
        "#F97316"
      );

      const totalPayments = (finData?.payments || []).reduce((s, p) => s + Number(p.totalAmount || 0), 0);
      const successfulPayments = (finData?.payments || [])
        .filter((p) => p.status === "Successful")
        .reduce((s, p) => s + Number(p.totalAmount || 0), 0);
      const totalComm = (finData?.commissions || []).reduce((s, c) => s + Number(c.commissionAmount || 0), 0);
      const totalEarn = (finData?.earnings || []).reduce((s, e) => s + Number(e.netAmount || 0), 0);
      const totalPayout = (finData?.payouts || []).reduce((s, po) => s + Number(po.totalAmount || 0), 0);
      const revTrend: Array<{ label: string; value: number }> =
        (finData as unknown as { revenueTrend?: Array<{ label: string; value: number }> } | null)?.revenueTrend || [];
      const revTrendSvg = buildPdfLineChartSvg(revTrend, "#10B981", (v) => v.toLocaleString());

      const totalOpUsers = (opData?.userStatuses || []).reduce((s, u) => s + Number(u.count || 0), 0);
      const totalOpProv = (opData?.providerVerifications || []).reduce((s, p) => s + Number(p.count || 0), 0);
      const totalOpDisp = (opData?.disputes || []).reduce((s, d) => s + Number(d.count || 0), 0);
      const activeUsersCount =
        (opData?.userStatuses || []).find((u) => u.status === "Active")?.count ?? totalOpUsers;
      const rolePalette = ["#F97316", "#0EA5E9", "#10B981", "#8B5CF6"];
      const roles: Array<{ role: string; count: number }> =
        (opData as unknown as { userRoles?: Array<{ role: string; count: number }> } | null)?.userRoles || [];
      const roleDonut = buildPdfDonutSvg(
        roles.map((r, idx) => ({ label: r.role, value: r.count, color: rolePalette[idx % rolePalette.length] })),
        totalOpUsers,
        "users"
      );
      const provColor = (status: string) =>
        status === "Verified"
          ? "#10B981"
          : status === "Under Review"
          ? "#0EA5E9"
          : status === "Rejected"
          ? "#F43F5E"
          : "#F59E0B";
      const provDonut = buildPdfDonutSvg(
        (opData?.providerVerifications || []).map((p) => ({
          label: p.status,
          value: p.count,
          color: provColor(p.status),
        })),
        totalOpProv,
        "providers"
      );

      const recentRows =
        (overview.recentBookings || [])
          .map(
            (b) => `<tr>
              <td style="font-weight:600">${b.booking_reference || "-"}</td>
              <td>${typeof b.service_location === "object" && b.service_location ? b.service_location.city || "-" : "-"}</td>
              <td>${b.created_at ? new Date(b.created_at).toLocaleDateString("en-CA", { timeZone: "Asia/Colombo" }) : "-"}</td>
              <td>${b.booking_status || "-"}</td>
            </tr>`
          )
          .join("") || `<tr><td colspan="4" style="color:#64748B">No recent bookings</td></tr>`;
      const generatedAt = new Date().toLocaleString("en-GB", { timeZone: "Asia/Colombo" });

      printWin.document.write(`<!DOCTYPE html>
<html>
<head>
  <title>ServiQ — Platform Overview Report</title>
  <style>${buildPdfBaseStyles()}</style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">Servi<span>Q</span> Platform Overview Report</div>
      <div class="sub">Executive KPIs, Bookings, Financial &amp; Operational Snapshot</div>
    </div>
    <div class="meta">Generated: ${generatedAt} (Asia/Colombo)<br/>Trend Window: ${period} | Status Filter: ${bookingStatus || "All Statuses"}</div>
  </div>
  <div class="kpis-3">
    <div class="kpi"><div class="kpi-label">Total Customers</div><div class="kpi-val">${overview.kpis.totalUsers.toLocaleString()}</div></div>
    <div class="kpi"><div class="kpi-label">Service Providers</div><div class="kpi-val">${overview.kpis.totalProviders.toLocaleString()}</div></div>
    <div class="kpi"><div class="kpi-label">Total Bookings</div><div class="kpi-val">${overview.kpis.totalBookings.toLocaleString()}</div></div>
    <div class="kpi"><div class="kpi-label">Total Revenue</div><div class="kpi-val">LKR ${overview.kpis.totalRevenue.toLocaleString()}</div></div>
    <div class="kpi"><div class="kpi-label">Commission</div><div class="kpi-val">LKR ${overview.kpis.totalCommission.toLocaleString()}</div></div>
    <div class="kpi"><div class="kpi-label">Open Disputes</div><div class="kpi-val">${overview.kpis.openDisputes.toLocaleString()}</div></div>
  </div>
  <div class="card">
    <h3>Booking Volume Trend (${period})</h3>
    ${svgChart}
    <div style="display:flex;justify-content:space-between;font-size:11px;color:#64748B;padding-top:8px;border-top:1px solid #F1F5F9;">
      <span>Total in Window: <strong style="color:#0F172A">${trendTotal.toLocaleString()}</strong></span>
      <span>Average / Point: <strong style="color:#0F172A">${trendAvg}</strong></span>
      <span>Peak: <strong style="color:#0F172A">${trendPeak.month} (${trendPeak.value})</strong></span>
    </div>
  </div>
  <div class="card">
    <h3>Revenue Trend — Successful Payments (${period})</h3>
    ${revTrendSvg}
    <table style="margin-top:8px;">
      <thead><tr><th>Financial Metric</th><th style="text-align:right">Amount (LKR)</th></tr></thead>
      <tbody>
        <tr><td>Total Payments</td><td style="text-align:right;font-weight:600">LKR ${totalPayments.toLocaleString()}</td></tr>
        <tr><td>Successful Payments</td><td style="text-align:right;font-weight:600">LKR ${successfulPayments.toLocaleString()}</td></tr>
        <tr><td>Total Commissions</td><td style="text-align:right;font-weight:600">LKR ${totalComm.toLocaleString()}</td></tr>
        <tr><td>Provider Earnings</td><td style="text-align:right;font-weight:600">LKR ${totalEarn.toLocaleString()}</td></tr>
        <tr><td>Provider Payouts</td><td style="text-align:right;font-weight:600">LKR ${totalPayout.toLocaleString()}</td></tr>
      </tbody>
    </table>
  </div>
  <div class="grid2">
    <div class="card"><h3>Operations — User Types</h3>${roleDonut}</div>
    <div class="card"><h3>Operations — Provider Verifications</h3>${provDonut}</div>
  </div>
  <div class="card">
    <div style="display:flex;justify-content:space-between;font-size:11px;color:#64748B;">
      <span>Active Users: <strong style="color:#0F172A">${activeUsersCount.toLocaleString()} / ${totalOpUsers.toLocaleString()}</strong></span>
      <span>Average Rating: <strong style="color:#F97316">${opData?.reviews?.averageRating ?? 0} / 5</strong></span>
      <span>Total Reviews: <strong style="color:#0F172A">${(opData?.reviews?.totalReviews ?? 0).toLocaleString()}</strong></span>
      <span>Total Disputes: <strong style="color:#0F172A">${totalOpDisp.toLocaleString()}</strong></span>
    </div>
  </div>
  <div class="card">
    <h3>Recent Bookings (Latest ${(overview.recentBookings || []).length})</h3>
    <table><thead><tr><th>Reference</th><th>City</th><th>Date</th><th>Status</th></tr></thead><tbody>${recentRows}</tbody></table>
  </div>
  <div class="footer"><span>ServiQ Admin Console • Platform Overview Report</span><span>Confidential</span></div>
</body>
</html>`);
      printWin.document.close();
      printWin.focus();
      setTimeout(() => printWin.print(), 250);
    } catch (err) {
      printWin.close();
      setError(err instanceof Error ? err.message : "Failed to generate Overview PDF report");
    }
  };

  const handleDownloadOperationalPdf = () => {
    if (!operationalReport) return;
    const printWin = window.open("", "_blank", "width=1000,height=800");
    if (!printWin) return;

    const totalUsers = operationalReport.userStatuses.reduce((s, u) => s + Number(u.count || 0), 0);
    const totalProviders = operationalReport.providerVerifications.reduce((s, p) => s + Number(p.count || 0), 0);
    const totalDisputes = operationalReport.disputes.reduce((s, d) => s + Number(d.count || 0), 0);

    const rolePalette = ["#F97316", "#0EA5E9", "#10B981", "#8B5CF6"];
    const roles: Array<{ role: string; count: number }> =
      (operationalReport as unknown as { userRoles?: Array<{ role: string; count: number }> }).userRoles || [];
    const roleDonut = buildPdfDonutSvg(
      roles.map((r, idx) => ({ label: r.role, value: r.count, color: rolePalette[idx % rolePalette.length] })),
      totalUsers,
      "users"
    );

    const provColor = (status: string) =>
      status === "Verified"
        ? "#10B981"
        : status === "Under Review"
        ? "#0EA5E9"
        : status === "Rejected"
        ? "#F43F5E"
        : "#F59E0B";
    const provDonut = buildPdfDonutSvg(
      operationalReport.providerVerifications.map((p) => ({
        label: p.status,
        value: p.count,
        color: provColor(p.status),
      })),
      totalProviders,
      "providers"
    );

    const userRows =
      operationalReport.userStatuses
        .map((u) => {
          const pct = Math.round((u.count / Math.max(totalUsers, 1)) * 1000) / 10;
          return `<tr><td>${u.status}</td><td style="text-align:right;font-weight:600">${u.count}</td><td style="text-align:right;color:#64748B">${pct}%</td></tr>`;
        })
        .join("") || `<tr><td colspan="3" style="color:#64748B">No records</td></tr>`;
    const dispRows =
      operationalReport.disputes
        .map((d) => {
          const pct = Math.round((d.count / Math.max(totalDisputes, 1)) * 1000) / 10;
          return `<tr><td>${d.category} — ${d.status}</td><td style="text-align:right;font-weight:600">${d.count}</td><td style="text-align:right;color:#64748B">${pct}%</td></tr>`;
        })
        .join("") || `<tr><td colspan="3" style="color:#64748B">No disputes</td></tr>`;
    const generatedAt = new Date().toLocaleString("en-GB", { timeZone: "Asia/Colombo" });

    printWin.document.write(`<!DOCTYPE html>
<html>
<head>
  <title>ServiQ — Operational Report</title>
  <style>${buildPdfBaseStyles()}</style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">Servi<span>Q</span> Operational Report</div>
      <div class="sub">User Roles, Account Statuses, Provider Verifications, Ratings &amp; Disputes</div>
    </div>
    <div class="meta">Generated: ${generatedAt} (Asia/Colombo)<br/>Scope: All-Time Platform Operations</div>
  </div>
  <div class="kpis">
    <div class="kpi"><div class="kpi-label">Total Users</div><div class="kpi-val">${totalUsers.toLocaleString()}</div></div>
    <div class="kpi"><div class="kpi-label">Providers</div><div class="kpi-val">${totalProviders.toLocaleString()}</div></div>
    <div class="kpi"><div class="kpi-label">Avg Rating</div><div class="kpi-val">${operationalReport.reviews.averageRating} / 5 (${operationalReport.reviews.totalReviews})</div></div>
    <div class="kpi"><div class="kpi-label">Disputes</div><div class="kpi-val">${totalDisputes.toLocaleString()}</div></div>
  </div>
  <div class="grid2">
    <div class="card"><h3>User Types</h3>${roleDonut}</div>
    <div class="card"><h3>Provider Verifications</h3>${provDonut}</div>
    <div class="card"><h3>User Account Statuses</h3><table><thead><tr><th>Status</th><th style="text-align:right">Count</th><th style="text-align:right">Share</th></tr></thead><tbody>${userRows}</tbody></table></div>
    <div class="card"><h3>Ratings &amp; Reviews</h3><table><thead><tr><th>Metric</th><th style="text-align:right">Value</th></tr></thead><tbody><tr><td>Total Reviews</td><td style="text-align:right;font-weight:600">${operationalReport.reviews.totalReviews}</td></tr><tr><td>Average Rating</td><td style="text-align:right;font-weight:600;color:#F97316">${operationalReport.reviews.averageRating} / 5</td></tr></tbody></table></div>
  </div>
  <div class="card">
    <h3>Disputes Breakdown</h3>
    <table><thead><tr><th>Category &amp; Status</th><th style="text-align:right">Count</th><th style="text-align:right">Share</th></tr></thead><tbody>${dispRows}</tbody></table>
  </div>
  <div class="footer"><span>ServiQ Admin Console • Operational Report</span><span>Confidential</span></div>
</body>
</html>`);
    printWin.document.close();
    printWin.focus();
    setTimeout(() => printWin.print(), 250);
  };

  const canExportPdf =
    (activeTab === "Overview" && Boolean(overview)) ||
    (activeTab === "Bookings" && Boolean(bookingReport)) ||
    (activeTab === "Revenue" && Boolean(financialReport)) ||
    (activeTab === "Operations" && Boolean(operationalReport));

  const handleExportPdf = () => {
    setExportMenuOpen(false);
    if (activeTab === "Overview") {
      handleDownloadOverviewPdf();
    } else if (activeTab === "Bookings") {
      handleDownloadBookingPdf();
    } else if (activeTab === "Revenue") {
      handleDownloadFinancialPdf();
    } else if (activeTab === "Operations") {
      handleDownloadOperationalPdf();
    }
  };

  const maxChartValue = useMemo(() => {
    const trend = overview?.monthlyTrend || [];
    return Math.max(...trend.map((item) => item.value), 1);
  }, [overview]);

  const hasActiveFilters = Boolean(startDate || endDate || bookingStatus || paymentStatus);

  const handleResetFilters = () => {
    setPeriod("30d");
    setIsCustomRange(false);
    setStartDate("");
    setEndDate("");
    setBookingStatus("");
    setPaymentStatus("");
  };

  const statCards = [
    { label: "Total Customers", value: overview?.kpis.totalUsers ?? 0, Icon: Users, description: "Registered customers", accent: "bg-indigo-50 text-indigo-600 border-indigo-100" },
    { label: "Service Providers", value: overview?.kpis.totalProviders ?? 0, Icon: Wrench, description: "Registered professionals", accent: "bg-sky-50 text-sky-600 border-sky-100" },
    { label: "Total Bookings", value: overview?.kpis.totalBookings ?? 0, Icon: Calendar, description: "Platform-wide bookings", accent: "bg-[#FFF7ED] text-[#F97316] border-[#FED7AA]" },
    { label: "Total Revenue", value: formatLKR(overview?.kpis.totalRevenue ?? 0), Icon: Wallet, description: "Successful payments", accent: "bg-emerald-50 text-emerald-600 border-emerald-100" },
    { label: "Commission", value: formatLKR(overview?.kpis.totalCommission ?? 0), Icon: Percent, description: "Platform commission", accent: "bg-amber-50 text-amber-600 border-amber-100" },
    { label: "Open Disputes", value: overview?.kpis.openDisputes ?? 0, Icon: AlertTriangle, description: "Disputes requiring attention", accent: "bg-rose-50 text-rose-600 border-rose-100" },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-[#64748B] mb-1">
            <span>Administration</span>
            <span>/</span>
            <span className="text-[#0F172A]">Analytics &amp; Reports</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A]">
            Analytics <span className="text-[#F97316]">&amp; Reports</span>
          </h1>
          <p className="text-sm text-[#64748B] mt-1">
            Live marketplace performance, booking, financial, and operational reporting.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fetchTabData(false, true)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-[#FFF7ED] border border-[#E2E8F0] text-sm font-semibold text-[#0F172A] transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <div className="relative" ref={exportMenuRef}>
            <button
              type="button"
              onClick={() => setExportMenuOpen((prev) => !prev)}
              disabled={exporting}
              aria-haspopup="menu"
              aria-expanded={exportMenuOpen}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer shadow-sm"
            >
              <Download className="w-4 h-4" />
              {exporting ? "Exporting..." : "Export As"}
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-150 ${
                  exportMenuOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {exportMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-56 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_12px_32px_-6px_rgba(15,23,42,0.16)] py-1.5 z-50"
              >
                <div className="px-3.5 py-2 border-b border-[#F1F5F9]">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                    {activeTab} Report
                  </p>
                </div>
                <button
                  type="button"
                  role="menuitem"
                  disabled={exporting}
                  onClick={() => {
                    setExportMenuOpen(false);
                    handleExportCsv();
                  }}
                  className="w-full flex items-center gap-3 px-3.5 py-2.5 text-left hover:bg-[#FFF7ED] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <span className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center shrink-0">
                    <FileSpreadsheet className="w-4 h-4" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-[#0F172A]">Export as CSV</p>
                    <p className="text-[11px] text-[#64748B]">Spreadsheet data (.csv)</p>
                  </div>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  disabled={!canExportPdf}
                  onClick={handleExportPdf}
                  className="w-full flex items-center gap-3 px-3.5 py-2.5 text-left hover:bg-[#FFF7ED] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  <span className="w-8 h-8 rounded-lg bg-[#FFF7ED] text-[#F97316] border border-[#FED7AA] flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-[#0F172A]">Export as PDF</p>
                    <p className="text-[11px] text-[#64748B]">Formatted executive report</p>
                  </div>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Tabs & SRS Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-[#E2E8F0] pb-3">
        <div className="flex items-center gap-6">
          {tabs.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`pb-2 text-sm font-semibold transition-colors cursor-pointer ${
                activeTab === tab
                  ? "text-[#F97316] border-b-2 border-[#F97316]"
                  : "text-[#64748B] hover:text-[#0F172A]"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="px-2.5 py-1.5 rounded-xl text-xs font-semibold text-[#F97316] hover:bg-[#FFF7ED] border border-[#FED7AA] transition-colors cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl px-4 py-3 flex items-center justify-between">
          <p className="text-sm text-rose-700 font-medium">{error}</p>
          <button
            type="button"
            onClick={() => fetchTabData(false, true)}
            className="text-xs font-semibold text-rose-700 underline cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Loading State */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-32 bg-white border border-[#E2E8F0] rounded-2xl p-5 animate-pulse" />
          ))}
        </div>
      ) : (
        <>
          {/* OVERVIEW TAB */}
          {activeTab === "Overview" && overview && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {statCards.map((card) => {
                  const IconComponent = card.Icon;
                  return (
                    <div
                      key={card.label}
                      className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-[#64748B]">{card.label}</span>
                        <span className={`w-9 h-9 rounded-xl border flex items-center justify-center ${card.accent}`}>
                          <IconComponent className="w-4 h-4" />
                        </span>
                      </div>
                      <div className="mt-3">
                        <p className="text-2xl font-bold text-[#0F172A] tabular-nums">
                          {typeof card.value === "number" ? card.value.toLocaleString() : card.value}
                        </p>
                        <p className="text-xs text-[#64748B] mt-1">{card.description}</p>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-sm">
                <div className="flex items-center justify-between gap-3 mb-4">
                  <div>
                    <h2 className="text-base font-bold text-[#0F172A]">Booking Volume Trend</h2>
                    <p className="text-xs text-[#64748B]">Platform-wide booking activity trend</p>
                  </div>
                  <select
                    value={period}
                    onChange={(e) => setPeriod(e.target.value)}
                    aria-label="Select booking volume period"
                    className="px-3 py-1.5 rounded-xl bg-white border border-[#E2E8F0] text-sm text-[#0F172A] focus:outline-none focus:border-[#F97316]"
                  >
                    <option value="7d">7 days</option>
                    <option value="30d">30 days</option>
                    <option value="90d">90 days</option>
                    <option value="1y">1 year</option>
                  </select>
                </div>
                {overview.monthlyTrend.length === 0 ? (
                  <p className="text-sm text-[#64748B] py-8 text-center">No booking trend data for this period.</p>
                ) : (
                  (() => {
                    const trend = overview.monthlyTrend;
                    const width = 800;
                    const height = 200;
                    const padX = 36;
                    const padTop = 24;
                    const padBottom = 30;
                    const plotW = width - padX * 2;
                    const plotH = height - padTop - padBottom;

                    const points = trend.map((item, idx) => {
                      const x =
                        trend.length === 1
                          ? padX + plotW / 2
                          : padX + (idx / (trend.length - 1)) * plotW;
                      const y = padTop + plotH - (item.value / maxChartValue) * plotH;
                      return { ...item, x, y };
                    });

                    const linePath = points
                      .map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x} ${p.y}`)
                      .join(" ");

                    const areaPath =
                      points.length > 1
                        ? `${linePath} L ${points[points.length - 1].x} ${padTop + plotH} L ${points[0].x} ${padTop + plotH} Z`
                        : "";

                    return (
                      <div className="w-full overflow-x-auto">
                        <svg
                          viewBox={`0 0 ${width} ${height}`}
                          className="w-full h-56 min-w-[520px]"
                          role="img"
                          aria-label="Monthly Booking Volume Line Chart"
                        >
                          <defs>
                            <linearGradient id="bookingAreaGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#F97316" stopOpacity="0.22" />
                              <stop offset="100%" stopColor="#F97316" stopOpacity="0.0" />
                            </linearGradient>
                          </defs>

                          {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                            const y = padTop + plotH * (1 - ratio);
                            return (
                              <line
                                key={ratio}
                                x1={padX}
                                y1={y}
                                x2={width - padX}
                                y2={y}
                                stroke="#E2E8F0"
                                strokeDasharray="4 4"
                                strokeWidth="1"
                              />
                            );
                          })}

                          {areaPath && <path d={areaPath} fill="url(#bookingAreaGrad)" />}

                          {points.length > 1 && (
                            <path
                              d={linePath}
                              fill="none"
                              stroke="#F97316"
                              strokeWidth="3"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          )}

                          {points.map((p) => (
                            <g key={p.month}>
                              <circle
                                cx={p.x}
                                cy={p.y}
                                r="5"
                                fill="#FFFFFF"
                                stroke="#F97316"
                                strokeWidth="2.5"
                              />
                              <text
                                x={p.x}
                                y={p.y - 11}
                                textAnchor="middle"
                                className="fill-[#0F172A] text-[11px] font-semibold"
                              >
                                {p.value}
                              </text>
                              <text
                                x={p.x}
                                y={height - 8}
                                textAnchor="middle"
                                className="fill-[#64748B] text-[11px]"
                              >
                                {p.month}
                              </text>
                            </g>
                          ))}
                        </svg>
                      </div>
                    );
                  })()
                )}
              </div>

              <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-sm overflow-x-auto">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
                  <div>
                    <h2 className="text-base font-bold text-[#0F172A]">Recent Bookings</h2>
                    <p className="text-xs text-[#64748B]">Latest marketplace service bookings</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="search"
                      value={recentSearch}
                      onChange={(e) => {
                        setRecentSearch(e.target.value);
                        setRecentPage(1);
                      }}
                      placeholder="Search reference or city..."
                      aria-label="Search recent bookings"
                      className="px-3 py-1.5 rounded-xl bg-white border border-[#E2E8F0] text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#F97316] w-56"
                    />
                    <input
                      type="date"
                      value={recentDate}
                      onChange={(e) => {
                        setRecentDate(e.target.value);
                        setRecentPage(1);
                      }}
                      aria-label="Filter recent bookings by created date"
                      className="px-3 py-1.5 rounded-xl bg-white border border-[#E2E8F0] text-sm text-[#0F172A] focus:outline-none focus:border-[#F97316]"
                    />
                    {recentDate && (
                      <button
                        type="button"
                        onClick={() => {
                          setRecentDate("");
                          setRecentPage(1);
                        }}
                        className="px-2.5 py-1.5 rounded-xl border border-[#E2E8F0] text-xs font-medium text-[#64748B] hover:text-[#0F172A]"
                      >
                        Clear
                      </button>
                    )}
                    <select
                      value={bookingStatus}
                      onChange={(e) => {
                        setBookingStatus(e.target.value);
                        setRecentPage(1);
                      }}
                      aria-label="Filter recent bookings by status"
                      className="px-3 py-1.5 rounded-xl bg-white border border-[#E2E8F0] text-sm text-[#0F172A] focus:outline-none focus:border-[#F97316]"
                    >
                      <option value="">All Statuses</option>
                      {BOOKING_STATUS_OPTIONS.filter(Boolean).map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                {overview.recentBookings.length === 0 ? (
                  <p className="text-sm text-[#64748B] py-6 text-center">No bookings found.</p>
                ) : (
                  (() => {
                    const query = recentSearch.trim().toLowerCase();
                    const filteredRecent = overview.recentBookings.filter((b) => {
                      if (recentDate) {
                        if (!b.created_at) return false;
                        const d = new Date(b.created_at).toLocaleDateString("en-CA", {
                          timeZone: "Asia/Colombo",
                        });
                        if (d !== recentDate) return false;
                      }
                      if (query) {
                        const refMatch = (b.booking_reference || "").toLowerCase().includes(query);
                        const cityName =
                          typeof b.service_location === "object" && b.service_location !== null
                            ? b.service_location.city || ""
                            : "";
                        const cityMatch = cityName.toLowerCase().includes(query);
                        const statusMatch = (b.booking_status || "").toLowerCase().includes(query);
                        if (!refMatch && !cityMatch && !statusMatch) return false;
                      }
                      return true;
                    });
                    const totalRecent = filteredRecent.length;
                    if (totalRecent === 0) {
                      return <p className="text-sm text-[#64748B] py-6 text-center">No bookings found.</p>;
                    }
                    const totalRecentPages = Math.max(1, Math.ceil(totalRecent / RECENT_PAGE_SIZE));
                    const safePage = Math.min(recentPage, totalRecentPages);
                    const startIdx = (safePage - 1) * RECENT_PAGE_SIZE;
                    const pagedBookings = filteredRecent.slice(startIdx, startIdx + RECENT_PAGE_SIZE);

                    return (
                      <>
                        <table className="w-full text-sm text-left">
                          <thead>
                            <tr className="text-xs font-semibold uppercase tracking-wider text-[#64748B] border-b border-[#E2E8F0]">
                              <th className="py-3 pr-4">Booking Reference</th>
                              <th className="py-3 pr-4">City</th>
                              <th className="py-3 pr-4">Date</th>
                              <th className="py-3">Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {pagedBookings.map((b) => (
                              <tr key={b._id} className="border-b border-[#F1F5F9] last:border-0 hover:bg-[#FFF7ED]/50">
                                <td className="py-3 pr-4 font-semibold text-[#0F172A]">{b.booking_reference}</td>
                                <td className="py-3 pr-4 text-[#0F172A]">
                                  {typeof b.service_location === "object" && b.service_location !== null
                                    ? b.service_location.city || "-"
                                    : "-"}
                                </td>
                                <td className="py-3 pr-4 text-[#64748B]">
                                  {b.created_at ? new Date(b.created_at).toLocaleDateString() : "-"}
                                </td>
                                <td className="py-3">
                                  <span
                                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${getStatusBadgeStyle(
                                      b.booking_status
                                    )}`}
                                  >
                                    {b.booking_status}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>

                        {totalRecent > RECENT_PAGE_SIZE && (
                          <div className="flex items-center justify-between pt-4 mt-2 border-t border-[#E2E8F0] text-xs text-[#64748B]">
                            <span>
                              Showing {startIdx + 1}–{Math.min(startIdx + RECENT_PAGE_SIZE, totalRecent)} of {totalRecent}
                            </span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setRecentPage((p) => Math.max(1, p - 1))}
                                disabled={safePage <= 1}
                                className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-[#0F172A] font-medium disabled:opacity-40 hover:bg-[#FFF7ED]"
                              >
                                Prev
                              </button>
                              <span className="font-medium text-[#0F172A]">
                                Page {safePage} of {totalRecentPages}
                              </span>
                              <button
                                type="button"
                                onClick={() => setRecentPage((p) => Math.min(totalRecentPages, p + 1))}
                                disabled={safePage >= totalRecentPages}
                                className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-[#0F172A] font-medium disabled:opacity-40 hover:bg-[#FFF7ED]"
                              >
                                Next
                              </button>
                            </div>
                          </div>
                        )}
                      </>
                    );
                  })()
                )}
                <div className="mt-4 pt-3 border-t border-[#F1F5F9] flex items-center justify-between text-xs">
                  <span className="text-[#64748B]">Need full history, category breakdown, or more records?</span>
                  <button
                    type="button"
                    onClick={() => setActiveTab("Bookings")}
                    className="px-4 py-2 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] text-xs font-semibold text-[#F97316] hover:bg-[#F97316] hover:text-white transition-colors"
                  >
                    View all booking records →
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="bg-gradient-to-b from-white to-[#F8FAFC]/80 border border-[#E2E8F0] rounded-2xl p-5 shadow-[0_6px_20px_-4px_rgba(15,23,42,0.08)] flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <span className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center shrink-0">
                      <Wallet className="w-5 h-5" />
                    </span>
                    <div>
                      <h3 className="text-sm font-bold text-[#0F172A]">Financials &amp; Revenue</h3>
                      <p className="text-xs text-[#64748B]">Payments, commissions, provider earnings &amp; payouts</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab("Revenue")}
                    className="px-4 py-2 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] text-xs font-semibold text-[#F97316] hover:bg-[#F97316] hover:text-white transition-colors"
                  >
                    View full revenue reports →
                  </button>
                </div>

                <div className="bg-gradient-to-b from-white to-[#F8FAFC]/80 border border-[#E2E8F0] rounded-2xl p-5 shadow-[0_6px_20px_-4px_rgba(15,23,42,0.08)] flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <span className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100 flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-5 h-5" />
                    </span>
                    <div>
                      <h3 className="text-sm font-bold text-[#0F172A]">Platform Operations</h3>
                      <p className="text-xs text-[#64748B]">User roles, provider verifications, ratings &amp; disputes</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab("Operations")}
                    className="px-4 py-2 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] text-xs font-semibold text-[#F97316] hover:bg-[#F97316] hover:text-white transition-colors"
                  >
                    View operational reports →
                  </button>
                </div>
              </div>
            </>
          )}

          {/* BOOKINGS TAB */}
          {activeTab === "Bookings" && bookingReport && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="bg-gradient-to-b from-white to-[#F8FAFC]/80 border border-[#E2E8F0] rounded-2xl p-5 shadow-[0_6px_20px_-4px_rgba(15,23,42,0.08)] hover:shadow-[0_10px_28px_-4px_rgba(15,23,42,0.12)] transition-shadow">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h2 className="text-base font-bold text-[#0F172A]">Booking Status Breakdown</h2>
                      <p className="text-xs text-[#64748B]">Distribution across all statuses</p>
                    </div>
                    <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[#F8FAFC] text-[#64748B] border border-[#E2E8F0]">
                      {bookingReport.pagination.total} total
                    </span>
                  </div>
                  {bookingReport.statusBreakdown.length === 0 ? (
                    <p className="text-sm text-[#64748B] py-4 text-center">No data available.</p>
                  ) : (
                    (() => {
                      const total = Math.max(bookingReport.pagination.total, 1);
                      const getColor = (status: string) =>
                        status === "Completed"
                          ? "#10B981"
                          : status === "Cancelled" || status === "Rejected"
                          ? "#F43F5E"
                          : status === "Confirmed" || status === "Accepted"
                          ? "#0EA5E9"
                          : "#F97316";
                      let acc = 0;
                      const stops = bookingReport.statusBreakdown.map((item) => {
                        const start = acc;
                        const pct = (item.count / total) * 100;
                        acc += pct;
                        return `${getColor(item.status)} ${start}% ${acc}%`;
                      });
                      return (
                        <div className="pt-2 flex flex-wrap items-center gap-5">
                          <div
                            className="relative w-24 h-24 rounded-full shrink-0 shadow-sm flex items-center justify-center"
                            style={{ background: `conic-gradient(${stops.join(", ")})` }}
                            role="img"
                            aria-label="Booking Status Breakdown Pie Chart"
                          >
                            <div className="w-14 h-14 rounded-full bg-white flex flex-col items-center justify-center shadow-inner">
                              <span className="text-sm font-bold text-[#0F172A] leading-none">
                                {bookingReport.pagination.total}
                              </span>
                              <span className="text-[9px] text-[#64748B] mt-0.5">bookings</span>
                            </div>
                          </div>
                          <div className="flex-1 min-w-[160px] space-y-1.5">
                            {bookingReport.statusBreakdown.map((item) => {
                              const pct = Math.round((item.count / total) * 1000) / 10;
                              return (
                                <div key={item.status} className="flex items-center justify-between text-xs">
                                  <span className="inline-flex items-center gap-2 text-[#0F172A] font-medium">
                                    <span
                                      className="w-2.5 h-2.5 rounded-full shrink-0"
                                      style={{ backgroundColor: getColor(item.status) }}
                                    />
                                    {item.status}
                                  </span>
                                  <span className="font-bold text-[#0F172A] tabular-nums">
                                    {item.count} <span className="font-normal text-[#64748B]">({pct}%)</span>
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })()
                  )}
                </div>

                <div className="bg-gradient-to-b from-white to-[#F8FAFC]/80 border border-[#E2E8F0] rounded-2xl p-5 shadow-[0_6px_20px_-4px_rgba(15,23,42,0.08)] hover:shadow-[0_10px_28px_-4px_rgba(15,23,42,0.12)] transition-shadow">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h2 className="text-base font-bold text-[#0F172A]">Bookings by Category</h2>
                      <p className="text-xs text-[#64748B]">Distribution across service categories</p>
                    </div>
                    <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[#F8FAFC] text-[#64748B] border border-[#E2E8F0]">
                      {bookingReport.pagination.total} total
                    </span>
                  </div>
                  {bookingReport.categoryBreakdown.length === 0 ? (
                    <p className="text-sm text-[#64748B] py-4 text-center">No data available.</p>
                  ) : (
                    (() => {
                      const total = Math.max(bookingReport.pagination.total, 1);
                      const palette = ["#F97316", "#0EA5E9", "#10B981", "#8B5CF6", "#F59E0B"];
                      let acc = 0;
                      const stops = bookingReport.categoryBreakdown.map((item, idx) => {
                        const start = acc;
                        const pct = (item.count / total) * 100;
                        acc += pct;
                        return `${palette[idx % palette.length]} ${start}% ${acc}%`;
                      });
                      return (
                        <div className="pt-2 flex flex-wrap items-center gap-5">
                          <div
                            className="relative w-24 h-24 rounded-full shrink-0 shadow-sm flex items-center justify-center"
                            style={{ background: `conic-gradient(${stops.join(", ")})` }}
                            role="img"
                            aria-label="Bookings by Category Pie Chart"
                          >
                            <div className="w-14 h-14 rounded-full bg-white flex flex-col items-center justify-center shadow-inner">
                              <span className="text-sm font-bold text-[#0F172A] leading-none">
                                {bookingReport.pagination.total}
                              </span>
                              <span className="text-[9px] text-[#64748B] mt-0.5">bookings</span>
                            </div>
                          </div>
                          <div className="flex-1 min-w-[160px] space-y-1.5">
                            {bookingReport.categoryBreakdown.map((item, idx) => {
                              const pct = Math.round((item.count / total) * 1000) / 10;
                              return (
                                <div key={item.category} className="flex items-center justify-between text-xs">
                                  <span className="inline-flex items-center gap-2 text-[#0F172A] font-medium">
                                    <span
                                      className="w-2.5 h-2.5 rounded-full shrink-0"
                                      style={{ backgroundColor: palette[idx % palette.length] }}
                                    />
                                    {item.category}
                                  </span>
                                  <span className="font-bold text-[#0F172A] tabular-nums">
                                    {item.count} <span className="font-normal text-[#64748B]">({pct}%)</span>
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })()
                  )}
                </div>
              </div>

              {overview && (
                <div className="bg-gradient-to-b from-white to-[#F8FAFC]/80 border border-[#E2E8F0] rounded-2xl p-5 shadow-[0_6px_20px_-4px_rgba(15,23,42,0.08)] hover:shadow-[0_10px_28px_-4px_rgba(15,23,42,0.12)] transition-shadow">
                  <div className="flex items-center justify-between gap-3 mb-4">
                    <div>
                      <h2 className="text-base font-bold text-[#0F172A]">Booking Volume Trend</h2>
                      <p className="text-xs text-[#64748B]">Platform-wide booking activity trend</p>
                    </div>
                    <select
                      value={period}
                      onChange={(e) => setPeriod(e.target.value)}
                      aria-label="Select booking volume period"
                      className="px-3 py-1.5 rounded-xl bg-white border border-[#E2E8F0] text-sm text-[#0F172A] focus:outline-none focus:border-[#F97316]"
                    >
                      <option value="7d">7 days</option>
                      <option value="30d">30 days</option>
                      <option value="90d">90 days</option>
                      <option value="1y">1 year</option>
                    </select>
                  </div>
                  {overview.monthlyTrend.length === 0 ? (
                    <p className="text-sm text-[#64748B] py-8 text-center">No booking trend data for this period.</p>
                  ) : (
                    (() => {
                      const trend = overview.monthlyTrend;
                      const width = 800;
                      const height = 200;
                      const padX = 36;
                      const padTop = 24;
                      const padBottom = 30;
                      const plotW = width - padX * 2;
                      const plotH = height - padTop - padBottom;

                      const points = trend.map((item, idx) => {
                        const x =
                          trend.length === 1
                            ? padX + plotW / 2
                            : padX + (idx / (trend.length - 1)) * plotW;
                        const y = padTop + plotH - (item.value / maxChartValue) * plotH;
                        return { ...item, x, y };
                      });

                      const linePath = points
                        .map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x} ${p.y}`)
                        .join(" ");

                      const areaPath =
                        points.length > 1
                          ? `${linePath} L ${points[points.length - 1].x} ${padTop + plotH} L ${points[0].x} ${padTop + plotH} Z`
                          : "";

                      return (
                        <div className="w-full overflow-x-auto">
                          <svg
                            viewBox={`0 0 ${width} ${height}`}
                            className="w-full h-56 min-w-[520px]"
                            role="img"
                            aria-label="Monthly Booking Volume Line Chart"
                          >
                            <defs>
                              <linearGradient id="bookingAreaGradBookings" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#F97316" stopOpacity="0.22" />
                                <stop offset="100%" stopColor="#F97316" stopOpacity="0.0" />
                              </linearGradient>
                            </defs>

                            {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                              const y = padTop + plotH * (1 - ratio);
                              return (
                                <line
                                  key={ratio}
                                  x1={padX}
                                  y1={y}
                                  x2={width - padX}
                                  y2={y}
                                  stroke="#E2E8F0"
                                  strokeDasharray="4 4"
                                  strokeWidth="1"
                                />
                              );
                            })}

                            {areaPath && <path d={areaPath} fill="url(#bookingAreaGradBookings)" />}

                            {points.length > 1 && (
                              <path
                                d={linePath}
                                fill="none"
                                stroke="#F97316"
                                strokeWidth="3"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            )}

                            {points.map((p) => (
                              <g key={p.month}>
                                <circle
                                  cx={p.x}
                                  cy={p.y}
                                  r="5"
                                  fill="#FFFFFF"
                                  stroke="#F97316"
                                  strokeWidth="2.5"
                                />
                                <text
                                  x={p.x}
                                  y={p.y - 11}
                                  textAnchor="middle"
                                  className="fill-[#0F172A] text-[11px] font-semibold"
                                >
                                  {p.value}
                                </text>
                                <text
                                  x={p.x}
                                  y={height - 8}
                                  textAnchor="middle"
                                  className="fill-[#64748B] text-[11px]"
                                >
                                  {p.month}
                                </text>
                              </g>
                            ))}
                          </svg>
                        </div>
                      );
                    })()
                  )}
                </div>
              )}

              <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-sm overflow-x-auto">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
                  <h2 className="text-base font-bold text-[#0F172A]">
                    Booking Records ({bookingReport.pagination.total})
                  </h2>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="search"
                      value={bookingSearch}
                      onChange={(e) => {
                        setBookingSearch(e.target.value);
                        setBookingPage(1);
                      }}
                      placeholder="Search reference or city..."
                      aria-label="Search booking records"
                      className="px-3 py-1.5 rounded-xl bg-white border border-[#E2E8F0] text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#F97316] w-56"
                    />
                    <input
                      type="date"
                      value={bookingDate}
                      onChange={(e) => {
                        setBookingDate(e.target.value);
                        setBookingPage(1);
                      }}
                      aria-label="Filter booking records by date"
                      className="px-3 py-1.5 rounded-xl bg-white border border-[#E2E8F0] text-sm text-[#0F172A] focus:outline-none focus:border-[#F97316]"
                    />
                    {bookingDate && (
                      <button
                        type="button"
                        onClick={() => {
                          setBookingDate("");
                          setBookingPage(1);
                        }}
                        className="px-2.5 py-1.5 rounded-xl border border-[#E2E8F0] text-xs font-medium text-[#64748B] hover:text-[#0F172A]"
                      >
                        Clear
                      </button>
                    )}
                    <select
                      value={bookingStatus}
                      onChange={(e) => {
                        setBookingStatus(e.target.value);
                        setBookingPage(1);
                      }}
                      aria-label="Filter by booking status"
                      className="px-3 py-1.5 rounded-xl bg-white border border-[#E2E8F0] text-sm text-[#0F172A] focus:outline-none focus:border-[#F97316]"
                    >
                      <option value="">All Booking Statuses</option>
                      {BOOKING_STATUS_OPTIONS.filter(Boolean).map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                {bookingReport.bookings.length === 0 ? (
                  <p className="text-sm text-[#64748B] py-6 text-center">No bookings match the selected filters.</p>
                ) : (
                  (() => {
                    const query = bookingSearch.trim().toLowerCase();
                    const filteredBookings = bookingReport.bookings.filter((b) => {
                      if (bookingDate) {
                        if (!b.created_at) return false;
                        const d = new Date(b.created_at).toLocaleDateString("en-CA", {
                          timeZone: "Asia/Colombo",
                        });
                        if (d !== bookingDate) return false;
                      }
                      if (query) {
                        const refMatch = (b.booking_reference || "").toLowerCase().includes(query);
                        const cityMatch = (b.service_location?.city || "").toLowerCase().includes(query);
                        const statusMatch = (b.booking_status || "").toLowerCase().includes(query);
                        if (!refMatch && !cityMatch && !statusMatch) return false;
                      }
                      return true;
                    });
                    const totalFiltered = filteredBookings.length;
                    if (totalFiltered === 0) {
                      return <p className="text-sm text-[#64748B] py-6 text-center">No bookings match the selected filters.</p>;
                    }
                    const totalRecords = bookingReport.pagination.total;
                    const totalPages = Math.max(1, bookingReport.pagination.totalPages);
                    const safePage = Math.min(bookingPage, totalPages);
                    const startIdx = (safePage - 1) * RECENT_PAGE_SIZE;
                    const pagedRows = filteredBookings;

                    return (
                      <>
                        <table className="w-full text-sm text-left">
                          <thead>
                            <tr className="text-xs font-semibold uppercase tracking-wider text-[#64748B] border-b border-[#E2E8F0]">
                              <th className="py-3 pr-4">Reference</th>
                              <th className="py-3 pr-4">City</th>
                              <th className="py-3 pr-4">Date</th>
                              <th className="py-3">Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {pagedRows.map((b) => (
                              <tr key={b._id} className="border-b border-[#F1F5F9] last:border-0 hover:bg-[#FFF7ED]/50">
                                <td className="py-3 pr-4 font-semibold text-[#0F172A]">{b.booking_reference}</td>
                                <td className="py-3 pr-4 text-[#64748B]">{b.service_location?.city || "-"}</td>
                                <td className="py-3 pr-4 text-[#64748B]">
                                  {b.created_at ? new Date(b.created_at).toLocaleDateString() : "-"}
                                </td>
                                <td className="py-3">
                                  <span
                                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${getStatusBadgeStyle(
                                      b.booking_status
                                    )}`}
                                  >
                                    {b.booking_status}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>

                        {totalRecords > RECENT_PAGE_SIZE && (
                          <div className="flex items-center justify-between pt-4 mt-2 border-t border-[#E2E8F0] text-xs text-[#64748B]">
                            <span>
                              Showing {startIdx + 1}–{Math.min(startIdx + pagedRows.length, totalRecords)} of {totalRecords}
                            </span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setBookingPage((p) => Math.max(1, p - 1))}
                                disabled={safePage <= 1}
                                className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-[#0F172A] font-medium disabled:opacity-40 hover:bg-[#FFF7ED]"
                              >
                                Prev
                              </button>
                              <span className="font-medium text-[#0F172A]">
                                Page {safePage} of {totalPages}
                              </span>
                              <button
                                type="button"
                                onClick={() => setBookingPage((p) => Math.min(totalPages, p + 1))}
                                disabled={safePage >= totalPages}
                                className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-[#0F172A] font-medium disabled:opacity-40 hover:bg-[#FFF7ED]"
                              >
                                Next
                              </button>
                            </div>
                          </div>
                        )}
                      </>
                    );
                  })()
                )}
                <div className="mt-4 pt-3 border-t border-[#F1F5F9] flex flex-wrap items-center justify-between gap-3 text-xs">
                  <span className="text-[#64748B]">Export booking report ({bookingReport.pagination.total} records)</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleExportCsv}
                      disabled={exporting}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E2E8F0] bg-white text-[#0F172A] font-semibold hover:bg-[#FFF7ED] disabled:opacity-50 transition-colors"
                    >
                      <Download className="w-3.5 h-3.5 text-[#F97316]" />
                      {exporting ? "Exporting..." : "Download CSV"}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadBookingPdf}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F97316] text-white font-semibold hover:bg-[#EA580C] transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download PDF
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* REVENUE / FINANCIALS TAB */}
          {activeTab === "Revenue" && financialReport && (
            <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {(() => {
                const totalPayments = financialReport.payments.reduce((s, p) => s + Number(p.totalAmount || 0), 0);
                return (
                  <div className="bg-gradient-to-b from-white to-[#F8FAFC]/80 border border-[#E2E8F0] rounded-2xl p-5 shadow-[0_6px_20px_-4px_rgba(15,23,42,0.08)] hover:shadow-[0_10px_28px_-4px_rgba(15,23,42,0.12)] transition-shadow">
                    <div className="flex items-center justify-between gap-3 mb-4">
                      <div>
                        <h2 className="text-base font-bold text-[#0F172A]">Payments Summary</h2>
                        <p className="text-xs text-[#64748B]">Total: {formatLKR(totalPayments)}</p>
                      </div>
                      <select
                        value={paymentStatus}
                        onChange={(e) => setPaymentStatus(e.target.value)}
                        aria-label="Filter by payment status"
                        className="px-2.5 py-1 rounded-xl bg-white border border-[#E2E8F0] text-xs text-[#0F172A] focus:outline-none focus:border-[#F97316]"
                      >
                        <option value="">All Statuses</option>
                        {PAYMENT_STATUS_OPTIONS.filter(Boolean).map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    </div>
                    {financialReport.payments.length === 0 ? (
                      <p className="text-sm text-[#64748B] py-4 text-center">No payment records in this period.</p>
                    ) : (
                      <div className="space-y-3.5">
                        {financialReport.payments.map((p) => {
                          const denom = Math.max(totalPayments, 1);
                          const pct = Math.round((Number(p.totalAmount || 0) / denom) * 1000) / 10;
                          const barClass =
                            p.status === "Successful"
                              ? "from-emerald-400 to-emerald-600 shadow-[0_2px_6px_rgba(16,185,129,0.35)]"
                              : p.status === "Pending"
                              ? "from-amber-400 to-amber-600 shadow-[0_2px_6px_rgba(245,158,11,0.35)]"
                              : p.status === "Failed" || p.status === "Refunded"
                              ? "from-rose-400 to-rose-600 shadow-[0_2px_6px_rgba(244,63,94,0.35)]"
                              : "from-[#FB923C] to-[#EA580C] shadow-[0_2px_6px_rgba(249,115,22,0.35)]";
                          return (
                            <div key={p.status} className="space-y-1.5">
                              <div className="flex items-center justify-between text-sm">
                                <span className="font-medium text-[#0F172A]">
                                  {p.status} <span className="text-xs text-[#64748B]">({p.count})</span>
                                </span>
                                <span className="font-bold text-[#0F172A] tabular-nums">
                                  {formatLKR(p.totalAmount)}{" "}
                                  <span className="text-xs font-normal text-[#64748B]">({pct}%)</span>
                                </span>
                              </div>
                              <div className="w-full h-2.5 rounded-full bg-[#E2E8F0]/70 shadow-inner overflow-hidden">
                                <div
                                  className={`h-full rounded-full bg-gradient-to-r ${barClass} transition-all duration-300`}
                                  style={{ width: `${Math.min(pct, 100)}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })()}

              {(() => {
                const totalComm = financialReport.commissions.reduce((s, c) => s + Number(c.commissionAmount || 0), 0);
                return (
                  <div className="bg-gradient-to-b from-white to-[#F8FAFC]/80 border border-[#E2E8F0] rounded-2xl p-5 shadow-[0_6px_20px_-4px_rgba(15,23,42,0.08)] hover:shadow-[0_10px_28px_-4px_rgba(15,23,42,0.12)] transition-shadow">
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h2 className="text-base font-bold text-[#0F172A]">Commissions Summary</h2>
                        <p className="text-xs text-[#64748B]">Platform commission breakdown</p>
                      </div>
                      <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[#F8FAFC] text-[#64748B] border border-[#E2E8F0]">
                        {formatLKR(totalComm)}
                      </span>
                    </div>
                    {financialReport.commissions.length === 0 ? (
                      <p className="text-sm text-[#64748B] py-4 text-center">No commission records in this period.</p>
                    ) : (
                      <div className="space-y-3.5">
                        {financialReport.commissions.map((c) => {
                          const denom = Math.max(totalComm, 1);
                          const pct = Math.round((Number(c.commissionAmount || 0) / denom) * 1000) / 10;
                          return (
                            <div key={c.status} className="space-y-1.5">
                              <div className="flex items-center justify-between text-sm">
                                <span className="font-medium text-[#0F172A]">
                                  {c.status} <span className="text-xs text-[#64748B]">({c.count})</span>
                                </span>
                                <span className="font-bold text-[#0F172A] tabular-nums">
                                  {formatLKR(c.commissionAmount)}{" "}
                                  <span className="text-xs font-normal text-[#64748B]">({pct}%)</span>
                                </span>
                              </div>
                              <div className="w-full h-2.5 rounded-full bg-[#E2E8F0]/70 shadow-inner overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-gradient-to-r from-[#FB923C] to-[#EA580C] shadow-[0_2px_6px_rgba(249,115,22,0.35)] transition-all duration-300"
                                  style={{ width: `${Math.min(pct, 100)}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })()}

              {(() => {
                const totalEarn = financialReport.earnings.reduce((s, e) => s + Number(e.netAmount || 0), 0);
                return (
                  <div className="bg-gradient-to-b from-white to-[#F8FAFC]/80 border border-[#E2E8F0] rounded-2xl p-5 shadow-[0_6px_20px_-4px_rgba(15,23,42,0.08)] hover:shadow-[0_10px_28px_-4px_rgba(15,23,42,0.12)] transition-shadow">
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h2 className="text-base font-bold text-[#0F172A]">Provider Earnings</h2>
                        <p className="text-xs text-[#64748B]">Net earnings by status</p>
                      </div>
                      <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[#F8FAFC] text-[#64748B] border border-[#E2E8F0]">
                        {formatLKR(totalEarn)}
                      </span>
                    </div>
                    {financialReport.earnings.length === 0 ? (
                      <p className="text-sm text-[#64748B] py-4 text-center">No earnings records in this period.</p>
                    ) : (
                      <div className="space-y-3.5">
                        {financialReport.earnings.map((e) => {
                          const denom = Math.max(totalEarn, 1);
                          const pct = Math.round((Number(e.netAmount || 0) / denom) * 1000) / 10;
                          return (
                            <div key={e.status} className="space-y-1.5">
                              <div className="flex items-center justify-between text-sm">
                                <span className="font-medium text-[#0F172A]">
                                  {e.status} <span className="text-xs text-[#64748B]">({e.count})</span>
                                </span>
                                <span className="font-bold text-[#0F172A] tabular-nums">
                                  {formatLKR(e.netAmount)}{" "}
                                  <span className="text-xs font-normal text-[#64748B]">({pct}%)</span>
                                </span>
                              </div>
                              <div className="w-full h-2.5 rounded-full bg-[#E2E8F0]/70 shadow-inner overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-gradient-to-r from-sky-400 to-sky-600 shadow-[0_2px_6px_rgba(14,165,233,0.35)] transition-all duration-300"
                                  style={{ width: `${Math.min(pct, 100)}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })()}

              {(() => {
                const totalPayout = financialReport.payouts.reduce((s, po) => s + Number(po.totalAmount || 0), 0);
                return (
                  <div className="bg-gradient-to-b from-white to-[#F8FAFC]/80 border border-[#E2E8F0] rounded-2xl p-5 shadow-[0_6px_20px_-4px_rgba(15,23,42,0.08)] hover:shadow-[0_10px_28px_-4px_rgba(15,23,42,0.12)] transition-shadow">
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h2 className="text-base font-bold text-[#0F172A]">Provider Payouts</h2>
                        <p className="text-xs text-[#64748B]">Disbursement summary</p>
                      </div>
                      <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[#F8FAFC] text-[#64748B] border border-[#E2E8F0]">
                        {formatLKR(totalPayout)}
                      </span>
                    </div>
                    {financialReport.payouts.length === 0 ? (
                      <p className="text-sm text-[#64748B] py-4 text-center">No payout records in this period.</p>
                    ) : (
                      <div className="space-y-3.5">
                        {financialReport.payouts.map((po) => {
                          const denom = Math.max(totalPayout, 1);
                          const pct = Math.round((Number(po.totalAmount || 0) / denom) * 1000) / 10;
                          return (
                            <div key={po.status} className="space-y-1.5">
                              <div className="flex items-center justify-between text-sm">
                                <span className="font-medium text-[#0F172A]">
                                  {po.status} <span className="text-xs text-[#64748B]">({po.count})</span>
                                </span>
                                <span className="font-bold text-[#0F172A] tabular-nums">
                                  {formatLKR(po.totalAmount)}{" "}
                                  <span className="text-xs font-normal text-[#64748B]">({pct}%)</span>
                                </span>
                              </div>
                              <div className="w-full h-2.5 rounded-full bg-[#E2E8F0]/70 shadow-inner overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-emerald-600 shadow-[0_2px_6px_rgba(16,185,129,0.35)] transition-all duration-300"
                                  style={{ width: `${Math.min(pct, 100)}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>

            <div className="mt-5 bg-gradient-to-b from-white to-[#F8FAFC]/80 border border-[#E2E8F0] rounded-2xl p-5 shadow-[0_6px_20px_-4px_rgba(15,23,42,0.08)]">
              <div className="flex items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-base font-bold text-[#0F172A]">Revenue Trend</h2>
                  <p className="text-xs text-[#64748B]">Successful payment revenue (LKR)</p>
                </div>
                <select
                  value={period}
                  onChange={(e) => setPeriod(e.target.value)}
                  aria-label="Select revenue trend period"
                  className="px-3 py-1.5 rounded-xl bg-white border border-[#E2E8F0] text-sm text-[#0F172A] focus:outline-none focus:border-[#F97316]"
                >
                  <option value="7d">7 days</option>
                  <option value="30d">30 days</option>
                  <option value="90d">90 days</option>
                  <option value="1y">1 year</option>
                </select>
              </div>
              {(() => {
                const revTrend: Array<{ label: string; value: number }> =
                  (financialReport as unknown as { revenueTrend?: Array<{ label: string; value: number }> })
                    .revenueTrend || [];
                if (revTrend.length === 0) {
                  return <p className="text-sm text-[#64748B] py-8 text-center">No revenue trend data for this period.</p>;
                }
                const width = 800;
                const height = 200;
                const padX = 48;
                const padTop = 24;
                const padBottom = 30;
                const plotW = width - padX * 2;
                const plotH = height - padTop - padBottom;
                const maxVal = Math.max(...revTrend.map((i) => i.value), 1);

                const points = revTrend.map((item, idx) => {
                  const x =
                    revTrend.length === 1
                      ? padX + plotW / 2
                      : padX + (idx / (revTrend.length - 1)) * plotW;
                  const y = padTop + plotH - (item.value / maxVal) * plotH;
                  return { ...item, x, y };
                });

                const linePath = points
                  .map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x} ${p.y}`)
                  .join(" ");
                const areaPath =
                  points.length > 1
                    ? `${linePath} L ${points[points.length - 1].x} ${padTop + plotH} L ${points[0].x} ${padTop + plotH} Z`
                    : "";

                return (
                  <div className="w-full overflow-x-auto">
                    <svg
                      viewBox={`0 0 ${width} ${height}`}
                      className="w-full h-56 min-w-[520px]"
                      role="img"
                      aria-label="Revenue Trend Line Chart"
                    >
                      <defs>
                        <linearGradient id="revenueAreaGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#10B981" stopOpacity="0.22" />
                          <stop offset="100%" stopColor="#10B981" stopOpacity="0.0" />
                        </linearGradient>
                      </defs>

                      {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                        const y = padTop + plotH * (1 - ratio);
                        return (
                          <line
                            key={ratio}
                            x1={padX}
                            y1={y}
                            x2={width - padX}
                            y2={y}
                            stroke="#E2E8F0"
                            strokeDasharray="4 4"
                            strokeWidth="1"
                          />
                        );
                      })}

                      {areaPath && <path d={areaPath} fill="url(#revenueAreaGrad)" />}

                      {points.length > 1 && (
                        <path
                          d={linePath}
                          fill="none"
                          stroke="#10B981"
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      )}

                      {points.map((p) => (
                        <g key={p.label}>
                          <circle
                            cx={p.x}
                            cy={p.y}
                            r="5"
                            fill="#FFFFFF"
                            stroke="#10B981"
                            strokeWidth="2.5"
                          />
                          <text
                            x={p.x}
                            y={p.y - 11}
                            textAnchor="middle"
                            className="fill-[#0F172A] text-[10px] font-semibold"
                          >
                            {p.value.toLocaleString()}
                          </text>
                          <text
                            x={p.x}
                            y={height - 8}
                            textAnchor="middle"
                            className="fill-[#64748B] text-[11px]"
                          >
                            {p.label}
                          </text>
                        </g>
                      ))}
                    </svg>
                  </div>
                );
              })()}
            </div>

            <div className="mt-5 bg-white border border-[#E2E8F0] rounded-2xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-3 text-xs">
              <span className="text-[#64748B]">Export financial &amp; revenue report (Payments, Commissions, Earnings, Payouts)</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={exporting}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E2E8F0] bg-white text-[#0F172A] font-semibold hover:bg-[#FFF7ED] disabled:opacity-50 transition-colors"
                >
                  <Download className="w-3.5 h-3.5 text-[#F97316]" />
                  {exporting ? "Exporting..." : "Download CSV"}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadFinancialPdf}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F97316] text-white font-semibold hover:bg-[#EA580C] transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download PDF
                </button>
              </div>
            </div>
            </>
          )}

          {/* OPERATIONS TAB */}
          {activeTab === "Operations" && operationalReport && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {(() => {
                  const totalUsers = operationalReport.userStatuses.reduce((s, u) => s + Number(u.count || 0), 0);
                  return (
                    <div className="bg-gradient-to-b from-white to-[#F8FAFC]/80 border border-[#E2E8F0] rounded-2xl p-5 shadow-[0_6px_20px_-4px_rgba(15,23,42,0.08)] hover:shadow-[0_10px_28px_-4px_rgba(15,23,42,0.12)] transition-shadow">
                      <div className="flex items-center justify-between mb-4">
                        <div>
                          <h2 className="text-base font-bold text-[#0F172A]">User Types</h2>
                          <p className="text-xs text-[#64748B]">User role distribution</p>
                        </div>
                        <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[#F8FAFC] text-[#64748B] border border-[#E2E8F0]">
                          {totalUsers} total
                        </span>
                      </div>
                      {(() => {
                        const roles: Array<{ role: string; count: number }> =
                          (operationalReport as unknown as { userRoles?: Array<{ role: string; count: number }> })
                            .userRoles || [];
                        if (roles.length === 0) {
                          return <p className="text-sm text-[#64748B] py-4 text-center">No user records in this period.</p>;
                        }
                        const roleTotal = Math.max(
                          roles.reduce((s, r) => s + Number(r.count || 0), 0),
                          1
                        );
                        const palette = ["#F97316", "#0EA5E9", "#10B981", "#8B5CF6"];
                        let acc = 0;
                        const stops = roles.map((r, idx) => {
                          const start = acc;
                          const pct = (Number(r.count || 0) / roleTotal) * 100;
                          acc += pct;
                          return `${palette[idx % palette.length]} ${start}% ${acc}%`;
                        });
                        return (
                          <div className="pt-2 flex flex-wrap items-center gap-5">
                            <div
                              className="relative w-24 h-24 rounded-full shrink-0 shadow-sm flex items-center justify-center"
                              style={{ background: `conic-gradient(${stops.join(", ")})` }}
                              role="img"
                              aria-label="User Types Pie Chart"
                            >
                              <div className="w-14 h-14 rounded-full bg-white flex flex-col items-center justify-center shadow-inner">
                                <span className="text-sm font-bold text-[#0F172A] leading-none">{roleTotal}</span>
                                <span className="text-[9px] text-[#64748B] mt-0.5">users</span>
                              </div>
                            </div>
                            <div className="flex-1 min-w-[160px] space-y-1.5">
                              <p className="text-xs font-semibold text-[#64748B] mb-1">User Types</p>
                              {roles.map((r, idx) => {
                                const pct = Math.round((Number(r.count || 0) / roleTotal) * 1000) / 10;
                                return (
                                  <div key={r.role} className="flex items-center justify-between text-xs">
                                    <span className="inline-flex items-center gap-2 text-[#0F172A] font-medium">
                                      <span
                                        className="w-2.5 h-2.5 rounded-full shrink-0"
                                        style={{ backgroundColor: palette[idx % palette.length] }}
                                      />
                                      {r.role}
                                    </span>
                                    <span className="font-bold text-[#0F172A] tabular-nums">
                                      {r.count} <span className="font-normal text-[#64748B]">({pct}%)</span>
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  );
                })()}

                {(() => {
                  const totalProv = operationalReport.providerVerifications.reduce((s, p) => s + Number(p.count || 0), 0);
                  return (
                    <div className="bg-gradient-to-b from-white to-[#F8FAFC]/80 border border-[#E2E8F0] rounded-2xl p-5 shadow-[0_6px_20px_-4px_rgba(15,23,42,0.08)] hover:shadow-[0_10px_28px_-4px_rgba(15,23,42,0.12)] transition-shadow">
                      <div className="flex items-center justify-between mb-4">
                        <div>
                          <h2 className="text-base font-bold text-[#0F172A]">Provider Verifications</h2>
                          <p className="text-xs text-[#64748B]">Verification pipeline status</p>
                        </div>
                        <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[#F8FAFC] text-[#64748B] border border-[#E2E8F0]">
                          {totalProv} total
                        </span>
                      </div>
                      {operationalReport.providerVerifications.length === 0 ? (
                        <p className="text-sm text-[#64748B] py-4 text-center">No provider verification records.</p>
                      ) : (
                        (() => {
                          const denom = Math.max(totalProv, 1);
                          const getColor = (status: string) =>
                            status === "Verified"
                              ? "#10B981"
                              : status === "Under Review"
                              ? "#0EA5E9"
                              : status === "Rejected"
                              ? "#F43F5E"
                              : "#F59E0B";
                          let acc = 0;
                          const stops = operationalReport.providerVerifications.map((p) => {
                            const start = acc;
                            const pct = (Number(p.count || 0) / denom) * 100;
                            acc += pct;
                            return `${getColor(p.status)} ${start}% ${acc}%`;
                          });
                          return (
                            <div className="pt-2 flex flex-wrap items-center gap-5">
                              <div
                                className="relative w-24 h-24 rounded-full shrink-0 shadow-sm flex items-center justify-center"
                                style={{ background: `conic-gradient(${stops.join(", ")})` }}
                                role="img"
                                aria-label="Provider Verifications Pie Chart"
                              >
                                <div className="w-14 h-14 rounded-full bg-white flex flex-col items-center justify-center shadow-inner">
                                  <span className="text-sm font-bold text-[#0F172A] leading-none">{totalProv}</span>
                                  <span className="text-[9px] text-[#64748B] mt-0.5">providers</span>
                                </div>
                              </div>
                              <div className="flex-1 min-w-[160px] space-y-1.5">
                                <p className="text-xs font-semibold text-[#64748B] mb-1">Verification Status</p>
                                {operationalReport.providerVerifications.map((p) => {
                                  const pct = Math.round((Number(p.count || 0) / denom) * 1000) / 10;
                                  return (
                                    <div key={p.status} className="flex items-center justify-between text-xs">
                                      <span className="inline-flex items-center gap-2 text-[#0F172A] font-medium">
                                        <span
                                          className="w-2.5 h-2.5 rounded-full shrink-0"
                                          style={{ backgroundColor: getColor(p.status) }}
                                        />
                                        {p.status}
                                      </span>
                                      <span className="font-bold text-[#0F172A] tabular-nums">
                                        {p.count} <span className="font-normal text-[#64748B]">({pct}%)</span>
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })()
                      )}
                    </div>
                  );
                })()}

                <div className="bg-gradient-to-b from-white to-[#F8FAFC]/80 border border-[#E2E8F0] rounded-2xl p-5 shadow-[0_6px_20px_-4px_rgba(15,23,42,0.08)] hover:shadow-[0_10px_28px_-4px_rgba(15,23,42,0.12)] transition-shadow">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h2 className="text-base font-bold text-[#0F172A]">Ratings &amp; Reviews</h2>
                      <p className="text-xs text-[#64748B]">Customer satisfaction score</p>
                    </div>
                    <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[#FFF7ED] text-[#F97316] border border-[#FED7AA]">
                      {operationalReport.reviews.totalReviews} reviews
                    </span>
                  </div>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-[#0F172A]">Average Rating</span>
                      <span className="font-bold text-[#F97316] tabular-nums">
                        {operationalReport.reviews.averageRating} / 5
                      </span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-[#E2E8F0]/70 shadow-inner overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#FB923C] to-[#EA580C] shadow-[0_2px_6px_rgba(249,115,22,0.35)] transition-all duration-300"
                        style={{
                          width: `${Math.min((Number(operationalReport.reviews.averageRating || 0) / 5) * 100, 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>

                {(() => {
                  const totalDisp = operationalReport.disputes.reduce((s, d) => s + Number(d.count || 0), 0);
                  return (
                    <div className="bg-gradient-to-b from-white to-[#F8FAFC]/80 border border-[#E2E8F0] rounded-2xl p-5 shadow-[0_6px_20px_-4px_rgba(15,23,42,0.08)] hover:shadow-[0_10px_28px_-4px_rgba(15,23,42,0.12)] transition-shadow">
                      <div className="flex items-center justify-between mb-4">
                        <div>
                          <h2 className="text-base font-bold text-[#0F172A]">Disputes Breakdown</h2>
                          <p className="text-xs text-[#64748B]">Disputes by category &amp; status</p>
                        </div>
                        <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[#F8FAFC] text-[#64748B] border border-[#E2E8F0]">
                          {totalDisp} total
                        </span>
                      </div>
                      {operationalReport.disputes.length === 0 ? (
                        <p className="text-sm text-[#64748B] py-4 text-center">No disputes in this period.</p>
                      ) : (
                        <div className="space-y-3.5">
                          {operationalReport.disputes.map((d, idx) => {
                            const pct = Math.round((d.count / Math.max(totalDisp, 1)) * 1000) / 10;
                            return (
                              <div key={`${d.category}-${d.status}-${idx}`} className="space-y-1.5">
                                <div className="flex items-center justify-between text-sm">
                                  <span className="font-medium text-[#0F172A]">
                                    {d.category} — {d.status}
                                  </span>
                                  <span className="font-bold text-[#0F172A] tabular-nums">
                                    {d.count} <span className="text-xs font-normal text-[#64748B]">({pct}%)</span>
                                  </span>
                                </div>
                                <div className="w-full h-2.5 rounded-full bg-[#E2E8F0]/70 shadow-inner overflow-hidden">
                                  <div
                                    className="h-full rounded-full bg-gradient-to-r from-rose-400 to-rose-600 shadow-[0_2px_6px_rgba(244,63,94,0.35)] transition-all duration-300"
                                    style={{ width: `${Math.min(pct, 100)}%` }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>

              <div className="mt-5 bg-white border border-[#E2E8F0] rounded-2xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-3 text-xs">
                <span className="text-[#64748B]">Export operational report (Users, Verifications, Ratings, Disputes)</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    disabled={exporting}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E2E8F0] bg-white text-[#0F172A] font-semibold hover:bg-[#FFF7ED] disabled:opacity-50 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5 text-[#F97316]" />
                    {exporting ? "Exporting..." : "Download CSV"}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadOperationalPdf}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F97316] text-white font-semibold hover:bg-[#EA580C] transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download PDF
                  </button>
                </div>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}

export default AnalyticsDashboard;
