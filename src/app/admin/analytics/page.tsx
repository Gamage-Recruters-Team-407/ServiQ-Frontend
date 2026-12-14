"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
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

const formatCityName = (city?: string | null): string => {
  const trimmed = (city || "").trim();
  if (!trimmed) return "-";
  return trimmed.replace(/\b\w/g, (ch) => ch.toUpperCase());
};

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
  const [hoveredTrendIdx, setHoveredTrendIdx] = useState<number | null>(null);
  const [hoveredStatusIdx, setHoveredStatusIdx] = useState<number | null>(null);
  const [hoveredCategoryIdx, setHoveredCategoryIdx] = useState<number | null>(null);
  const [hoveredUserRoleIdx, setHoveredUserRoleIdx] = useState<number | null>(null);
  const [hoveredVerifIdx, setHoveredVerifIdx] = useState<number | null>(null);

  const selectTab = useCallback((tab: TabKey) => {
    setActiveTab(tab);
    setExportMenuOpen(false);
  }, []);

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
  const loadedTabsRef = useRef<Set<TabKey>>(new Set());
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
              loadedTabsRef.current.add("Bookings");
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
              loadedTabsRef.current.add("Revenue");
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
              loadedTabsRef.current.add("Operations");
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
              loadedTabsRef.current.add("Overview");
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
          loadedTabsRef.current.add(activeTab);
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
          loadedTabsRef.current.add("Overview");
          setOverview(res.data);
          writeCache(cacheKey, res.data);
        } else if (activeTab === "Bookings") {
          const res = await adminService.getBookingReport({
            ...requestParams,
            page: bookingPage,
            limit: RECENT_PAGE_SIZE,
          });
          if (reqId !== requestIdRef.current) return;
          loadedTabsRef.current.add("Bookings");
          setBookingReport(res.data);
          writeCache(cacheKey, res.data);
        } else if (activeTab === "Revenue") {
          const res = await adminService.getFinancialReport(requestParams);
          if (reqId !== requestIdRef.current) return;
          loadedTabsRef.current.add("Revenue");
          setFinancialReport(res.data);
          writeCache(cacheKey, res.data);
        } else if (activeTab === "Operations") {
          const res = await adminService.getOperationalReport(requestParams);
          if (reqId !== requestIdRef.current) return;
          loadedTabsRef.current.add("Operations");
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
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      fetchTabData(loadedTabsRef.current.has(activeTab), false);
    });
    const intervalId = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      fetchTabData(true, false);
    }, 30000);
    return () => {
      cancelled = true;
      clearInterval(intervalId);
    };
  }, [activeTab, fetchTabData]);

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

  const statCards: {
    label: string;
    value: string | number;
    Icon: typeof Users;
    description: string;
    accent: string;
    topBar: string;
    href?: string;
    targetTab?: TabKey;
  }[] = [
    { label: "Total Customers", value: overview?.kpis.totalUsers ?? 0, Icon: Users, description: "Registered customers", accent: "bg-indigo-50 text-indigo-600 border-indigo-200/80", topBar: "from-indigo-500 to-violet-400", href: "/admin/users" },
    { label: "Service Providers", value: overview?.kpis.totalProviders ?? 0, Icon: Wrench, description: "Registered professionals", accent: "bg-sky-50 text-sky-600 border-sky-200/80", topBar: "from-sky-500 to-sky-400", href: "/admin/providers" },
    { label: "Total Bookings", value: overview?.kpis.totalBookings ?? 0, Icon: Calendar, description: "Platform-wide bookings", accent: "bg-[#FFF7ED] text-[#EA580C] border-[#FED7AA]", topBar: "from-[#F97316] to-[#FB923C]", targetTab: "Bookings" },
    { label: "Total Revenue", value: formatLKR(overview?.kpis.totalRevenue ?? 0), Icon: Wallet, description: "Successful payments", accent: "bg-emerald-50 text-emerald-700 border-emerald-200/80", topBar: "from-emerald-600 to-emerald-400", targetTab: "Revenue" },
    { label: "Commission", value: formatLKR(overview?.kpis.totalCommission ?? 0), Icon: Percent, description: "Platform commission", accent: "bg-amber-50 text-amber-600 border-amber-200/80", topBar: "from-amber-500 to-amber-300", targetTab: "Revenue" },
    { label: "Open Disputes", value: overview?.kpis.openDisputes ?? 0, Icon: AlertTriangle, description: "Disputes requiring attention", accent: "bg-rose-50 text-rose-600 border-rose-200/80", topBar: "from-rose-500 to-rose-400", targetTab: "Operations" },
  ];

  return (
    <div className="space-y-6 pb-16">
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
        <div role="tablist" aria-label="Analytics sections" className="flex items-center gap-6">
          {tabs.map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={activeTab === tab}
              onClick={() => selectTab(tab)}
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
                  const isClickable = Boolean(card.href || card.targetTab);
                  const cardInner = (
                    <div className="relative overflow-hidden h-full bg-gradient-to-b from-white via-white to-[#F8FAFC] border border-[#E2E8F0] border-b-[3px] border-b-[#CBD5E1]/90 group-hover:border-[#FED7AA] group-hover:border-b-[#FDBA74] rounded-2xl p-5 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.10),inset_0_1px_0_rgba(255,255,255,0.95)] group-hover:shadow-[0_16px_28px_-8px_rgba(249,115,22,0.18),inset_0_1px_0_rgba(255,255,255,1)] group-hover:-translate-y-1 transition-all duration-200 flex flex-col justify-between">
                      <div className={`absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r ${card.topBar}`} />
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                            {card.label}
                          </p>
                          <p className="mt-2 text-2xl sm:text-[26px] font-extrabold text-[#0F172A] tabular-nums tracking-tight leading-none">
                            {typeof card.value === "number" ? card.value.toLocaleString() : card.value}
                          </p>
                        </div>
                        <span
                          className={`w-10 h-10 rounded-xl border shadow-xs flex items-center justify-center shrink-0 ${card.accent}`}
                        >
                          <IconComponent className="w-[18px] h-[18px]" />
                        </span>
                      </div>
                      <div className="mt-4 pt-3 border-t border-[#F1F5F9] flex items-center justify-between gap-2 text-xs">
                        <span className="text-[#64748B] truncate">{card.description}</span>
                        {isClickable && (
                          <span className="font-semibold text-[#94A3B8] group-hover:text-[#F97316] transition-colors shrink-0">
                            View →
                          </span>
                        )}
                      </div>
                    </div>
                  );

                  if (card.href) {
                    return (
                      <Link key={card.label} href={card.href} className="block group h-full cursor-pointer">
                        {cardInner}
                      </Link>
                    );
                  }

                  return (
                    <div
                      key={card.label}
                      role={isClickable ? "button" : undefined}
                      tabIndex={isClickable ? 0 : undefined}
                      onClick={card.targetTab ? () => selectTab(card.targetTab!) : undefined}
                      onKeyDown={
                        card.targetTab
                          ? (e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                selectTab(card.targetTab!);
                              }
                            }
                          : undefined
                      }
                      className={`group h-full ${isClickable ? "cursor-pointer" : ""}`}
                    >
                      {cardInner}
                    </div>
                  );
                })}
              </div>

              {(() => {
                const trend = overview.monthlyTrend || [];
                const totalTrendBookings = trend.reduce((sum, item) => sum + Number(item.value || 0), 0);
                const avgPerPoint = trend.length ? Math.round((totalTrendBookings / trend.length) * 10) / 10 : 0;
                const peakPoint = trend.reduce(
                  (best, item) =>
                    Number(item.value || 0) > best.value
                      ? { label: item.month, value: Number(item.value || 0) }
                      : best,
                  { label: "-", value: 0 }
                );
                const periodOptions = [
                  { value: "7d", short: "7D", label: "last 7 days" },
                  { value: "30d", short: "30D", label: "last 30 days" },
                  { value: "90d", short: "90D", label: "last 90 days" },
                  { value: "1y", short: "1Y", label: "last 12 months" },
                ];
                const activePeriodLabel =
                  periodOptions.find((p) => p.value === period)?.label || "selected period";

                return (
                  <div className="bg-gradient-to-b from-white via-white to-[#F8FAFC] border border-[#E2E8F0] border-b-[3px] border-b-[#CBD5E1]/90 rounded-2xl p-5 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.10),inset_0_1px_0_rgba(255,255,255,0.95)]">
                    <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h2 className="text-base font-bold text-[#0F172A]">Booking Volume Trend</h2>
                          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#FFF7ED] text-[#EA580C] border border-[#FED7AA] tabular-nums">
                            {totalTrendBookings.toLocaleString()} {totalTrendBookings === 1 ? "booking" : "bookings"}
                          </span>
                        </div>
                        <p className="text-xs text-[#64748B] mt-0.5">
                          Platform-wide bookings received over the {activePeriodLabel}
                        </p>
                      </div>

                      <div
                        role="group"
                        aria-label="Select booking volume period"
                        className="inline-flex items-center p-1 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]"
                      >
                        {periodOptions.map((opt) => {
                          const active = period === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => {
                                setHoveredTrendIdx(null);
                                setPeriod(opt.value);
                              }}
                              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                                active
                                  ? "bg-[#F97316] text-white shadow-xs"
                                  : "text-[#64748B] hover:text-[#0F172A]"
                              }`}
                            >
                              {opt.short}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {trend.length === 0 ? (
                      <div className="py-12 text-center rounded-xl bg-[#F8FAFC] border border-dashed border-[#E2E8F0]">
                        <Calendar className="w-6 h-6 text-[#94A3B8] mx-auto mb-2" />
                        <p className="text-sm font-semibold text-[#0F172A]">No booking trend data for this period</p>
                        <p className="text-xs text-[#64748B] mt-1">Try switching to a wider date range above.</p>
                      </div>
                    ) : (
                      (() => {
                        const width = 800;
                        const height = 215;
                        const padLeft = 42;
                        const padRight = 24;
                        const padTop = 32;
                        const padBottom = 30;
                        const plotW = width - padLeft - padRight;
                        const plotH = height - padTop - padBottom;
                        const maxV = Math.max(maxChartValue, 1);
                        const yTicks = Array.from(new Set([0, Math.ceil(maxV / 2), maxV]));

                        const points = trend.map((item, idx) => {
                          const x =
                            trend.length === 1
                              ? padLeft + plotW / 2
                              : padLeft + (idx / (trend.length - 1)) * plotW;
                          const y = padTop + plotH - (Number(item.value || 0) / maxV) * plotH;
                          return { ...item, x, y };
                        });

                        const linePath = points
                          .map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x} ${p.y}`)
                          .join(" ");

                        const areaPath =
                          points.length > 1
                            ? `${linePath} L ${points[points.length - 1].x} ${padTop + plotH} L ${points[0].x} ${padTop + plotH} Z`
                            : "";

                        const activePt =
                          hoveredTrendIdx !== null && points[hoveredTrendIdx] ? points[hoveredTrendIdx] : null;

                        return (
                          <div>
                            <div className="w-full overflow-x-auto">
                              <svg
                                viewBox={`0 0 ${width} ${height}`}
                                className="w-full h-56 min-w-[520px] overflow-visible"
                                role="img"
                                aria-label="Booking Volume Line Chart"
                                onMouseLeave={() => setHoveredTrendIdx(null)}
                              >
                                <defs>
                                  <linearGradient id="bookingAreaGrad" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor="#F97316" stopOpacity="0.24" />
                                    <stop offset="100%" stopColor="#F97316" stopOpacity="0.0" />
                                  </linearGradient>
                                </defs>

                                {yTicks.map((tick) => {
                                  const y = padTop + plotH - (tick / maxV) * plotH;
                                  return (
                                    <g key={tick}>
                                      <line
                                        x1={padLeft}
                                        y1={y}
                                        x2={width - padRight}
                                        y2={y}
                                        stroke={tick === 0 ? "#E2E8F0" : "#F1F5F9"}
                                        strokeDasharray={tick === 0 ? undefined : "4 4"}
                                        strokeWidth="1"
                                      />
                                      <text
                                        x={padLeft - 10}
                                        y={y + 3.5}
                                        textAnchor="end"
                                        fontSize="10"
                                        fontWeight="600"
                                        fill="#94A3B8"
                                      >
                                        {tick}
                                      </text>
                                    </g>
                                  );
                                })}

                                {areaPath && <path d={areaPath} fill="url(#bookingAreaGrad)" />}

                                {points.length > 1 && (
                                  <path
                                    d={linePath}
                                    fill="none"
                                    stroke="#F97316"
                                    strokeWidth="2.75"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  />
                                )}

                                {activePt && (
                                  <line
                                    x1={activePt.x}
                                    y1={padTop}
                                    x2={activePt.x}
                                    y2={padTop + plotH}
                                    stroke="#FDBA74"
                                    strokeWidth="1.25"
                                    strokeDasharray="3 3"
                                  />
                                )}

                                {points.map((p, idx) => {
                                  const isHovered = hoveredTrendIdx === idx;
                                  return (
                                    <g
                                      key={p.month}
                                      className="cursor-pointer"
                                      onMouseEnter={() => setHoveredTrendIdx(idx)}
                                    >
                                      <circle cx={p.x} cy={p.y} r="14" fill="transparent" />
                                      {isHovered && (
                                        <circle cx={p.x} cy={p.y} r="8" fill="#F97316" fillOpacity="0.18" />
                                      )}
                                      <circle
                                        cx={p.x}
                                        cy={p.y}
                                        r={isHovered ? "5.5" : "4.5"}
                                        fill="#FFFFFF"
                                        stroke="#F97316"
                                        strokeWidth="2.5"
                                      />
                                      {!isHovered && (
                                        <text
                                          x={p.x}
                                          y={p.y - 10}
                                          textAnchor="middle"
                                          fontSize="10.5"
                                          fontWeight="700"
                                          fill="#0F172A"
                                        >
                                          {p.value}
                                        </text>
                                      )}
                                      <text
                                        x={p.x}
                                        y={height - 8}
                                        textAnchor="middle"
                                        fontSize="10.5"
                                        fontWeight={isHovered ? "700" : "500"}
                                        fill={isHovered ? "#0F172A" : "#64748B"}
                                      >
                                        {p.month}
                                      </text>
                                    </g>
                                  );
                                })}

                                {activePt && (() => {
                                  const tipW = 122;
                                  const tipH = 24;
                                  const tipX = Math.min(Math.max(activePt.x - tipW / 2, padLeft), width - padRight - tipW);
                                  const tipY = Math.max(activePt.y - 34, 2);
                                  return (
                                    <g pointerEvents="none">
                                      <rect x={tipX} y={tipY} width={tipW} height={tipH} rx="6" fill="#0F172A" />
                                      <text
                                        x={tipX + tipW / 2}
                                        y={tipY + 15.5}
                                        textAnchor="middle"
                                        fontSize="10"
                                        fontWeight="600"
                                        fill="#FFFFFF"
                                      >
                                        {activePt.month}: {activePt.value} {activePt.value === 1 ? "booking" : "bookings"}
                                      </text>
                                    </g>
                                  );
                                })()}
                              </svg>
                            </div>

                            <div className="mt-3 pt-3 border-t border-[#F1F5F9] grid grid-cols-3 gap-2 text-xs">
                              <div>
                                <span className="text-[#94A3B8] block text-[10px] uppercase tracking-wider font-semibold">
                                  Active {period === "90d" || period === "1y" ? "Months" : "Days"}
                                </span>
                                <strong className="text-[#0F172A] text-sm tabular-nums">{trend.length}</strong>
                              </div>
                              <div className="text-center">
                                <span className="text-[#94A3B8] block text-[10px] uppercase tracking-wider font-semibold">
                                  Avg / Point
                                </span>
                                <strong className="text-[#0F172A] text-sm tabular-nums">{avgPerPoint}</strong>
                              </div>
                              <div className="text-right">
                                <span className="text-[#94A3B8] block text-[10px] uppercase tracking-wider font-semibold">
                                  Peak Activity
                                </span>
                                <strong className="text-[#0F172A] text-sm tabular-nums">
                                  {peakPoint.label} ({peakPoint.value})
                                </strong>
                              </div>
                            </div>
                          </div>
                        );
                      })()
                    )}
                  </div>
                );
              })()}

              <div className="relative overflow-hidden bg-gradient-to-b from-white to-[#FAFBFC] border border-[#E2E8F0] border-b-[3px] border-b-[#CBD5E1]/90 rounded-2xl p-6 shadow-[0_8px_22px_-12px_rgba(15,23,42,0.14),0_2px_6px_-2px_rgba(15,23,42,0.06)]">
                <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#F97316] to-[#FB923C]" />
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 mb-5">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <h2 className="text-base font-bold text-[#0F172A]">Recent Bookings</h2>
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold text-[#EA580C] bg-[#FFF7ED] border border-[#FED7AA] tabular-nums">
                        {overview.recentBookings.length}
                      </span>
                    </div>
                    <p className="text-xs text-[#64748B] mt-0.5">Latest marketplace service bookings</p>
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
                      className="px-3 py-1.5 rounded-xl bg-white border border-[#E2E8F0] text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#F97316] focus:ring-2 focus:ring-[#F97316]/15 w-56 transition-colors"
                    />
                    <input
                      type="date"
                      value={recentDate}
                      onChange={(e) => {
                        setRecentDate(e.target.value);
                        setRecentPage(1);
                      }}
                      aria-label="Filter recent bookings by created date"
                      className="px-3 py-1.5 rounded-xl bg-white border border-[#E2E8F0] text-sm text-[#0F172A] focus:outline-none focus:border-[#F97316] focus:ring-2 focus:ring-[#F97316]/15 cursor-pointer transition-colors"
                    />
                    {recentDate && (
                      <button
                        type="button"
                        onClick={() => {
                          setRecentDate("");
                          setRecentPage(1);
                        }}
                        className="px-2.5 py-1.5 rounded-xl border border-[#E2E8F0] bg-white text-xs font-medium text-[#64748B] hover:text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer transition-colors"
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
                      className="px-3 py-1.5 rounded-xl bg-white border border-[#E2E8F0] text-sm text-[#0F172A] focus:outline-none focus:border-[#F97316] focus:ring-2 focus:ring-[#F97316]/15 cursor-pointer transition-colors"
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
                        <div className="overflow-x-auto">
                          <table className="w-full text-sm text-left border-collapse">
                            <thead>
                              <tr className="bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-[#64748B] border-y border-[#E2E8F0]">
                                <th className="py-2.5 px-3">Booking Reference</th>
                                <th className="py-2.5 px-3">City</th>
                                <th className="py-2.5 px-3">Date</th>
                                <th className="py-2.5 px-3 text-right">Status</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#F1F5F9]">
                              {pagedBookings.map((b) => (
                                <tr key={b._id} className="hover:bg-[#FFF7ED]/60 transition-colors">
                                  <td className="py-3 px-3 font-mono text-[13px] font-semibold text-[#0F172A] whitespace-nowrap">
                                    {b.booking_reference}
                                  </td>
                                  <td className="py-3 px-3 text-[#475569]">
                                    {formatCityName(
                                      typeof b.service_location === "object" && b.service_location !== null
                                        ? b.service_location.city
                                        : null
                                    )}
                                  </td>
                                  <td className="py-3 px-3 text-[#64748B] tabular-nums whitespace-nowrap">
                                    {b.created_at ? new Date(b.created_at).toLocaleDateString() : "-"}
                                  </td>
                                  <td className="py-3 px-3 text-right whitespace-nowrap">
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
                        </div>

                        {totalRecent > RECENT_PAGE_SIZE && (
                          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 mt-2 border-t border-[#E2E8F0] text-xs text-[#64748B]">
                            <span className="tabular-nums">
                              Showing <strong className="font-semibold text-[#0F172A]">{startIdx + 1}–{Math.min(startIdx + RECENT_PAGE_SIZE, totalRecent)}</strong> of{" "}
                              <strong className="font-semibold text-[#0F172A]">{totalRecent}</strong>
                            </span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setRecentPage((p) => Math.max(1, p - 1))}
                                disabled={safePage <= 1}
                                className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] border-b-2 border-b-[#CBD5E1] bg-white text-[#0F172A] font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed enabled:hover:bg-[#FFF7ED] enabled:hover:border-[#FDBA74] transition-colors"
                              >
                                Prev
                              </button>
                              <span className="font-semibold text-[#0F172A] tabular-nums px-1">
                                Page {safePage} of {totalRecentPages}
                              </span>
                              <button
                                type="button"
                                onClick={() => setRecentPage((p) => Math.min(totalRecentPages, p + 1))}
                                disabled={safePage >= totalRecentPages}
                                className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] border-b-2 border-b-[#CBD5E1] bg-white text-[#0F172A] font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed enabled:hover:bg-[#FFF7ED] enabled:hover:border-[#FDBA74] transition-colors"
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
                <div className="mt-4 pt-4 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3 text-xs">
                  <span className="font-medium text-[#475569]">
                    Need full history, category breakdown, or more records?
                  </span>
                  <button
                    type="button"
                    onClick={() => selectTab("Bookings")}
                    className="px-4 py-2 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] border-b-2 border-b-[#FDBA74] text-xs font-semibold text-[#EA580C] hover:bg-[#F97316] hover:text-white hover:border-[#EA580C] cursor-pointer transition-all"
                  >
                    View all booking records →
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="group h-full">
                  <div className="relative overflow-hidden h-full bg-gradient-to-b from-white via-white to-[#F8FAFC] border border-[#E2E8F0] border-b-[3px] border-b-[#CBD5E1]/90 group-hover:border-[#FED7AA] group-hover:border-b-[#FDBA74] rounded-2xl p-5 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.10),inset_0_1px_0_rgba(255,255,255,0.95)] group-hover:shadow-[0_14px_26px_-8px_rgba(249,115,22,0.16)] group-hover:-translate-y-0.5 transition-all duration-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-emerald-600 to-emerald-400" />
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200/80 shadow-xs flex items-center justify-center shrink-0">
                        <Wallet className="w-5 h-5" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm font-bold text-[#0F172A]">Financials &amp; Revenue</h3>
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 tabular-nums">
                            {formatLKR(overview.kpis.totalRevenue ?? 0)}
                          </span>
                        </div>
                        <p className="text-xs text-[#64748B] mt-0.5 truncate">
                          Payments, commissions, earnings &amp; payouts
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => selectTab("Revenue")}
                      className="px-3.5 py-2 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] text-xs font-semibold text-[#F97316] hover:bg-[#F97316] hover:text-white transition-colors shrink-0 cursor-pointer self-start sm:self-center"
                    >
                      Revenue reports →
                    </button>
                  </div>
                </div>

                <div className="group h-full">
                  <div className="relative overflow-hidden h-full bg-gradient-to-b from-white via-white to-[#F8FAFC] border border-[#E2E8F0] border-b-[3px] border-b-[#CBD5E1]/90 group-hover:border-[#FED7AA] group-hover:border-b-[#FDBA74] rounded-2xl p-5 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.10),inset_0_1px_0_rgba(255,255,255,0.95)] group-hover:shadow-[0_14px_26px_-8px_rgba(249,115,22,0.16)] group-hover:-translate-y-0.5 transition-all duration-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-indigo-500 to-violet-400" />
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span className="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-200/80 shadow-xs flex items-center justify-center shrink-0">
                        <ShieldCheck className="w-5 h-5" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm font-bold text-[#0F172A]">Platform Operations</h3>
                          <span
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border tabular-nums ${
                              (overview.kpis.openDisputes ?? 0) > 0
                                ? "bg-rose-50 text-rose-700 border-rose-200"
                                : "bg-emerald-50 text-emerald-700 border-emerald-200"
                            }`}
                          >
                            {(overview.kpis.openDisputes ?? 0) > 0
                              ? `${overview.kpis.openDisputes} open ${overview.kpis.openDisputes === 1 ? "dispute" : "disputes"}`
                              : "All clear"}
                          </span>
                        </div>
                        <p className="text-xs text-[#64748B] mt-0.5 truncate">
                          User roles, verifications, ratings &amp; disputes
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => selectTab("Operations")}
                      className="px-3.5 py-2 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] text-xs font-semibold text-[#F97316] hover:bg-[#F97316] hover:text-white transition-colors shrink-0 cursor-pointer self-start sm:self-center"
                    >
                      Operations →
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* BOOKINGS TAB */}
          {activeTab === "Bookings" && bookingReport && (
            <div className="space-y-6">
              {(() => {
                const statusColorMap: Record<string, { color: string; depth: string }> = {
                  Completed: { color: "#10B981", depth: "#047857" },
                  Cancelled: { color: "#F43F5E", depth: "#BE123C" },
                  Confirmed: { color: "#0EA5E9", depth: "#0369A1" },
                  Rejected: { color: "#DC2626", depth: "#991B1B" },
                  "In Progress": { color: "#8B5CF6", depth: "#6D28D9" },
                  Accepted: { color: "#6366F1", depth: "#4338CA" },
                  Requested: { color: "#F59E0B", depth: "#B45309" },
                };
                const categoryPalette = [
                  { color: "#F97316", depth: "#C2410C" },
                  { color: "#0EA5E9", depth: "#0369A1" },
                  { color: "#10B981", depth: "#047857" },
                  { color: "#8B5CF6", depth: "#6D28D9" },
                  { color: "#F59E0B", depth: "#B45309" },
                  { color: "#EC4899", depth: "#BE185D" },
                ];

                const donutCards = [
                  {
                    id: "status",
                    title: "Booking Status Breakdown",
                    subtitle: "Distribution across all statuses",
                    hoveredIdx: hoveredStatusIdx,
                    setHoveredIdx: setHoveredStatusIdx,
                    items: (bookingReport.statusBreakdown || []).map((item) => {
                      const pair = statusColorMap[item.status] || { color: "#64748B", depth: "#334155" };
                      return { label: item.status, count: Number(item.count || 0), color: pair.color, depth: pair.depth };
                    }),
                  },
                  {
                    id: "category",
                    title: "Bookings by Category",
                    subtitle: "Distribution across service categories",
                    hoveredIdx: hoveredCategoryIdx,
                    setHoveredIdx: setHoveredCategoryIdx,
                    items: (bookingReport.categoryBreakdown || []).map((item, idx) => {
                      const pair = categoryPalette[idx % categoryPalette.length];
                      return { label: item.category, count: Number(item.count || 0), color: pair.color, depth: pair.depth };
                    }),
                  },
                ];

                return (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {donutCards.map((card) => {
                      const rawTotal = card.items.reduce((sum, s) => sum + s.count, 0);
                      const displayTotal = bookingReport.pagination.total || rawTotal;
                      const safeTotal = Math.max(displayTotal, 1);
                      const r = 52;
                      const cx = 72;
                      const cy = 72;
                      const circ = 2 * Math.PI * r;
                      const nonZeroCount = card.items.filter((s) => s.count > 0).length;
                      const gap = nonZeroCount > 1 ? 3 : 0;

                      const slices = card.items.reduce<{
                        items: Array<{
                          label: string;
                          count: number;
                          color: string;
                          depth: string;
                          pct: number;
                          visibleLen: number;
                          offset: number;
                        }>;
                        cursor: number;
                      }>(
                        (acc, s) => {
                          const ratio = displayTotal > 0 ? s.count / safeTotal : 0;
                          const pct = Math.round(ratio * 1000) / 10;
                          const segLen = ratio * circ;
                          const visibleLen = segLen > 0 ? Math.max(segLen - gap, 2) : 0;
                          acc.items.push({ ...s, pct, visibleLen, offset: -acc.cursor });
                          acc.cursor += segLen;
                          return acc;
                        },
                        { items: [], cursor: 0 }
                      ).items;

                      const activeSlice =
                        card.hoveredIdx !== null && slices[card.hoveredIdx] ? slices[card.hoveredIdx] : null;

                      return (
                        <div
                          key={card.id}
                          className="bg-gradient-to-b from-white via-white to-[#F8FAFC] border border-[#E2E8F0] border-b-[3px] border-b-[#CBD5E1]/90 rounded-2xl p-5 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.10),inset_0_1px_0_rgba(255,255,255,0.95)] flex flex-col"
                        >
                          <div className="flex items-start justify-between gap-3 mb-4">
                            <div>
                              <h2 className="text-base font-bold text-[#0F172A]">{card.title}</h2>
                              <p className="text-xs text-[#64748B] mt-0.5">{card.subtitle}</p>
                            </div>
                            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-[#475569] border border-[#E2E8F0] tabular-nums shrink-0">
                              {displayTotal.toLocaleString()} total
                            </span>
                          </div>

                          {slices.length === 0 ? (
                            <div className="py-10 text-center rounded-xl bg-[#F8FAFC] border border-dashed border-[#E2E8F0]">
                              <p className="text-xs font-semibold text-[#0F172A]">No data available</p>
                            </div>
                          ) : (
                            <div
                              className="flex-1 flex flex-col xl:flex-row items-center gap-5"
                              onMouseLeave={() => card.setHoveredIdx(null)}
                            >
                              {/* 3D Tactile SVG Donut Chart */}
                              <div className="relative w-36 h-36 shrink-0 flex items-center justify-center">
                                <svg
                                  viewBox="0 0 144 150"
                                  className="w-full h-full overflow-visible drop-shadow-[0_10px_14px_rgba(15,23,42,0.16)]"
                                  role="img"
                                  aria-label={`${card.title} Pie Chart`}
                                >
                                  <defs>
                                    <linearGradient id={`sheen-${card.id}`} x1="0%" y1="0%" x2="0%" y2="100%">
                                      <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.4" />
                                      <stop offset="55%" stopColor="#FFFFFF" stopOpacity="0" />
                                    </linearGradient>
                                  </defs>

                                  {/* 3D Extruded Base Track */}
                                  <circle cx={cx} cy={cy + 5} r={r} fill="none" stroke="#CBD5E1" strokeWidth="18" />

                                  {/* 3D Extruded Slice Walls */}
                                  {displayTotal > 0 &&
                                    slices.map((slice, idx) => {
                                      if (slice.visibleLen <= 0) return null;
                                      const isHovered = card.hoveredIdx === idx;
                                      const isDimmed = card.hoveredIdx !== null && !isHovered;
                                      return (
                                        <circle
                                          key={`${slice.label}-depth`}
                                          cx={cx}
                                          cy={cy + 5}
                                          r={r}
                                          fill="none"
                                          stroke={slice.depth}
                                          strokeWidth={isHovered ? "21" : "18"}
                                          strokeDasharray={`${slice.visibleLen} ${circ}`}
                                          strokeDashoffset={slice.offset}
                                          strokeLinecap="butt"
                                          transform={`rotate(-90 ${cx} ${cy + 5})`}
                                          className="pointer-events-none transition-all duration-200"
                                          style={{ opacity: isDimmed ? 0.35 : 0.95 }}
                                        />
                                      );
                                    })}

                                  {/* Top Surface Track */}
                                  <circle cx={cx} cy={cy} r={r} fill="none" stroke="#F1F5F9" strokeWidth="18" />

                                  {/* Top Interactive Slices */}
                                  {displayTotal > 0 &&
                                    slices.map((slice, idx) => {
                                      if (slice.visibleLen <= 0) return null;
                                      const isHovered = card.hoveredIdx === idx;
                                      const isDimmed = card.hoveredIdx !== null && !isHovered;
                                      return (
                                        <circle
                                          key={slice.label}
                                          cx={cx}
                                          cy={cy}
                                          r={r}
                                          fill="none"
                                          stroke={slice.color}
                                          strokeWidth={isHovered ? "21" : "18"}
                                          strokeDasharray={`${slice.visibleLen} ${circ}`}
                                          strokeDashoffset={slice.offset}
                                          strokeLinecap="butt"
                                          transform={`rotate(-90 ${cx} ${cy})`}
                                          className="cursor-pointer transition-all duration-200"
                                          style={{ opacity: isDimmed ? 0.4 : 1 }}
                                          onMouseEnter={() => card.setHoveredIdx(idx)}
                                        />
                                      );
                                    })}

                                  {/* Top Specular Highlight Rim */}
                                  {displayTotal > 0 && (
                                    <circle
                                      cx={cx}
                                      cy={cy}
                                      r={r + 5}
                                      fill="none"
                                      stroke={`url(#sheen-${card.id})`}
                                      strokeWidth="3"
                                      className="pointer-events-none"
                                    />
                                  )}
                                </svg>

                                {/* Recessed 3D Inner Center Disc */}
                                <div className="absolute w-[78px] h-[78px] -translate-y-0.5 rounded-full bg-gradient-to-b from-[#F8FAFC] to-white border border-white shadow-[inset_0_2px_6px_rgba(15,23,42,0.08)] flex flex-col items-center justify-center text-center pointer-events-none px-1.5">
                                  {activeSlice ? (
                                    <>
                                      <span className="text-[9px] font-semibold uppercase tracking-wider text-[#64748B] leading-tight line-clamp-1 w-full">
                                        {activeSlice.label}
                                      </span>
                                      <span className="text-sm font-extrabold text-[#0F172A] tabular-nums leading-tight mt-0.5">
                                        {activeSlice.pct}%
                                      </span>
                                      <span className="text-[9px] font-semibold text-[#64748B] tabular-nums leading-none mt-0.5">
                                        {activeSlice.count} {activeSlice.count === 1 ? "job" : "jobs"}
                                      </span>
                                    </>
                                  ) : (
                                    <>
                                      <span className="text-[9px] font-semibold uppercase tracking-wider text-[#94A3B8] leading-none">
                                        Bookings
                                      </span>
                                      <span className="text-sm font-extrabold text-[#0F172A] tabular-nums leading-tight mt-1">
                                        {displayTotal.toLocaleString()}
                                      </span>
                                    </>
                                  )}
                                </div>
                              </div>

                              {/* Interactive Synced Legend */}
                              <div className="flex-1 w-full space-y-1">
                                {slices.map((slice, idx) => {
                                  const isHovered = card.hoveredIdx === idx;
                                  return (
                                    <div
                                      key={slice.label}
                                      onMouseEnter={() => card.setHoveredIdx(idx)}
                                      className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border transition-all cursor-default text-xs ${
                                        isHovered
                                          ? "bg-[#F8FAFC] border-[#CBD5E1] shadow-xs"
                                          : "bg-transparent border-transparent hover:bg-[#F8FAFC]"
                                      }`}
                                    >
                                      <span className="inline-flex items-center gap-2 text-[#475569] font-medium min-w-0">
                                        <span
                                          className="w-2.5 h-2.5 rounded-full shrink-0"
                                          style={{ backgroundColor: slice.color }}
                                        />
                                        <span className="truncate">{slice.label}</span>
                                      </span>
                                      <span className="inline-flex items-center gap-1.5 font-bold text-[#0F172A] tabular-nums shrink-0">
                                        <span>{slice.count}</span>
                                        <span className="min-w-[48px] text-center text-[11px] font-semibold text-[#64748B] bg-[#F1F5F9] px-1.5 py-0.5 rounded-md">
                                          {slice.pct}%
                                        </span>
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })()}

              {overview && (() => {
                const trend = overview.monthlyTrend || [];
                const totalTrendBookings = trend.reduce((sum, item) => sum + Number(item.value || 0), 0);
                const avgPerPoint = trend.length ? Math.round((totalTrendBookings / trend.length) * 10) / 10 : 0;
                const peakPoint = trend.reduce(
                  (best, item) =>
                    Number(item.value || 0) > best.value
                      ? { label: item.month, value: Number(item.value || 0) }
                      : best,
                  { label: "-", value: 0 }
                );
                const periodOptions = [
                  { value: "7d", short: "7D", label: "last 7 days" },
                  { value: "30d", short: "30D", label: "last 30 days" },
                  { value: "90d", short: "90D", label: "last 90 days" },
                  { value: "1y", short: "1Y", label: "last 12 months" },
                ];
                const activePeriodLabel =
                  periodOptions.find((p) => p.value === period)?.label || "selected period";

                return (
                  <div className="bg-gradient-to-b from-white via-white to-[#F8FAFC] border border-[#E2E8F0] border-b-[3px] border-b-[#CBD5E1]/90 rounded-2xl p-5 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.10),inset_0_1px_0_rgba(255,255,255,0.95)]">
                    <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h2 className="text-base font-bold text-[#0F172A]">Booking Volume Trend</h2>
                          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#FFF7ED] text-[#EA580C] border border-[#FED7AA] tabular-nums">
                            {totalTrendBookings.toLocaleString()} {totalTrendBookings === 1 ? "booking" : "bookings"}
                          </span>
                        </div>
                        <p className="text-xs text-[#64748B] mt-0.5">
                          Platform-wide bookings received over the {activePeriodLabel}
                        </p>
                      </div>

                      <div
                        role="group"
                        aria-label="Select booking volume period"
                        className="inline-flex items-center p-1 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]"
                      >
                        {periodOptions.map((opt) => {
                          const active = period === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => {
                                setHoveredTrendIdx(null);
                                setPeriod(opt.value);
                              }}
                              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                                active
                                  ? "bg-[#F97316] text-white shadow-xs"
                                  : "text-[#64748B] hover:text-[#0F172A]"
                              }`}
                            >
                              {opt.short}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {trend.length === 0 ? (
                      <div className="py-12 text-center rounded-xl bg-[#F8FAFC] border border-dashed border-[#E2E8F0]">
                        <Calendar className="w-6 h-6 text-[#94A3B8] mx-auto mb-2" />
                        <p className="text-sm font-semibold text-[#0F172A]">No booking trend data for this period</p>
                        <p className="text-xs text-[#64748B] mt-1">Try switching to a wider date range above.</p>
                      </div>
                    ) : (
                      (() => {
                        const width = 800;
                        const height = 215;
                        const padLeft = 42;
                        const padRight = 24;
                        const padTop = 32;
                        const padBottom = 30;
                        const plotW = width - padLeft - padRight;
                        const plotH = height - padTop - padBottom;
                        const maxV = Math.max(maxChartValue, 1);
                        const yTicks = Array.from(new Set([0, Math.ceil(maxV / 2), maxV]));

                        const points = trend.map((item, idx) => {
                          const x =
                            trend.length === 1
                              ? padLeft + plotW / 2
                              : padLeft + (idx / (trend.length - 1)) * plotW;
                          const y = padTop + plotH - (Number(item.value || 0) / maxV) * plotH;
                          return { ...item, x, y };
                        });

                        const linePath = points
                          .map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x} ${p.y}`)
                          .join(" ");

                        const areaPath =
                          points.length > 1
                            ? `${linePath} L ${points[points.length - 1].x} ${padTop + plotH} L ${points[0].x} ${padTop + plotH} Z`
                            : "";

                        const activePt =
                          hoveredTrendIdx !== null && points[hoveredTrendIdx] ? points[hoveredTrendIdx] : null;

                        return (
                          <div>
                            <div className="w-full overflow-x-auto">
                              <svg
                                viewBox={`0 0 ${width} ${height}`}
                                className="w-full h-56 min-w-[520px] overflow-visible"
                                role="img"
                                aria-label="Booking Volume Line Chart"
                                onMouseLeave={() => setHoveredTrendIdx(null)}
                              >
                                <defs>
                                  <linearGradient id="bookingAreaGradBookings" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor="#F97316" stopOpacity="0.24" />
                                    <stop offset="100%" stopColor="#F97316" stopOpacity="0.0" />
                                  </linearGradient>
                                </defs>

                                {yTicks.map((tick) => {
                                  const y = padTop + plotH - (tick / maxV) * plotH;
                                  return (
                                    <g key={tick}>
                                      <line
                                        x1={padLeft}
                                        y1={y}
                                        x2={width - padRight}
                                        y2={y}
                                        stroke={tick === 0 ? "#E2E8F0" : "#F1F5F9"}
                                        strokeDasharray={tick === 0 ? undefined : "4 4"}
                                        strokeWidth="1"
                                      />
                                      <text
                                        x={padLeft - 10}
                                        y={y + 3.5}
                                        textAnchor="end"
                                        fontSize="10"
                                        fontWeight="600"
                                        fill="#94A3B8"
                                      >
                                        {tick}
                                      </text>
                                    </g>
                                  );
                                })}

                                {areaPath && <path d={areaPath} fill="url(#bookingAreaGradBookings)" />}

                                {points.length > 1 && (
                                  <path
                                    d={linePath}
                                    fill="none"
                                    stroke="#F97316"
                                    strokeWidth="2.75"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  />
                                )}

                                {activePt && (
                                  <line
                                    x1={activePt.x}
                                    y1={padTop}
                                    x2={activePt.x}
                                    y2={padTop + plotH}
                                    stroke="#FDBA74"
                                    strokeWidth="1.25"
                                    strokeDasharray="3 3"
                                  />
                                )}

                                {points.map((p, idx) => {
                                  const isHovered = hoveredTrendIdx === idx;
                                  return (
                                    <g
                                      key={p.month}
                                      className="cursor-pointer"
                                      onMouseEnter={() => setHoveredTrendIdx(idx)}
                                    >
                                      <circle cx={p.x} cy={p.y} r="14" fill="transparent" />
                                      {isHovered && (
                                        <circle cx={p.x} cy={p.y} r="8" fill="#F97316" fillOpacity="0.18" />
                                      )}
                                      <circle
                                        cx={p.x}
                                        cy={p.y}
                                        r={isHovered ? "5.5" : "4.5"}
                                        fill="#FFFFFF"
                                        stroke="#F97316"
                                        strokeWidth="2.5"
                                      />
                                      {!isHovered && (
                                        <text
                                          x={p.x}
                                          y={p.y - 10}
                                          textAnchor="middle"
                                          fontSize="10.5"
                                          fontWeight="700"
                                          fill="#0F172A"
                                        >
                                          {p.value}
                                        </text>
                                      )}
                                      <text
                                        x={p.x}
                                        y={height - 8}
                                        textAnchor="middle"
                                        fontSize="10.5"
                                        fontWeight={isHovered ? "700" : "500"}
                                        fill={isHovered ? "#0F172A" : "#64748B"}
                                      >
                                        {p.month}
                                      </text>
                                    </g>
                                  );
                                })}

                                {activePt && (() => {
                                  const tipW = 122;
                                  const tipH = 24;
                                  const tipX = Math.min(Math.max(activePt.x - tipW / 2, padLeft), width - padRight - tipW);
                                  const tipY = Math.max(activePt.y - 34, 2);
                                  return (
                                    <g pointerEvents="none">
                                      <rect x={tipX} y={tipY} width={tipW} height={tipH} rx="6" fill="#0F172A" />
                                      <text
                                        x={tipX + tipW / 2}
                                        y={tipY + 15.5}
                                        textAnchor="middle"
                                        fontSize="10"
                                        fontWeight="600"
                                        fill="#FFFFFF"
                                      >
                                        {activePt.month}: {activePt.value} {activePt.value === 1 ? "booking" : "bookings"}
                                      </text>
                                    </g>
                                  );
                                })()}
                              </svg>
                            </div>

                            <div className="mt-3 pt-3 border-t border-[#F1F5F9] grid grid-cols-3 gap-2 text-xs">
                              <div>
                                <span className="text-[#94A3B8] block text-[10px] uppercase tracking-wider font-semibold">
                                  Active {period === "90d" || period === "1y" ? "Months" : "Days"}
                                </span>
                                <strong className="text-[#0F172A] text-sm tabular-nums">{trend.length}</strong>
                              </div>
                              <div className="text-center">
                                <span className="text-[#94A3B8] block text-[10px] uppercase tracking-wider font-semibold">
                                  Avg / Point
                                </span>
                                <strong className="text-[#0F172A] text-sm tabular-nums">{avgPerPoint}</strong>
                              </div>
                              <div className="text-right">
                                <span className="text-[#94A3B8] block text-[10px] uppercase tracking-wider font-semibold">
                                  Peak Activity
                                </span>
                                <strong className="text-[#0F172A] text-sm tabular-nums">
                                  {peakPoint.label} ({peakPoint.value})
                                </strong>
                              </div>
                            </div>
                          </div>
                        );
                      })()
                    )}
                  </div>
                );
              })()}

              <div className="relative overflow-hidden bg-gradient-to-b from-white to-[#FAFBFC] border border-[#E2E8F0] border-b-[3px] border-b-[#CBD5E1]/90 rounded-2xl p-6 shadow-[0_8px_22px_-12px_rgba(15,23,42,0.14),0_2px_6px_-2px_rgba(15,23,42,0.06)]">
                <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#F97316] to-[#FB923C]" />
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 mb-5">
                  <div className="flex items-center gap-2.5">
                    <h2 className="text-base font-bold text-[#0F172A]">Booking Records</h2>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold text-[#EA580C] bg-[#FFF7ED] border border-[#FED7AA] tabular-nums">
                      {bookingReport.pagination.total.toLocaleString()}
                    </span>
                  </div>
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
                      className="px-3 py-1.5 rounded-xl bg-white border border-[#E2E8F0] text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#F97316] focus:ring-2 focus:ring-[#F97316]/15 w-56 transition-colors"
                    />
                    <input
                      type="date"
                      value={bookingDate}
                      onChange={(e) => {
                        setBookingDate(e.target.value);
                        setBookingPage(1);
                      }}
                      aria-label="Filter booking records by date"
                      className="px-3 py-1.5 rounded-xl bg-white border border-[#E2E8F0] text-sm text-[#0F172A] focus:outline-none focus:border-[#F97316] focus:ring-2 focus:ring-[#F97316]/15 cursor-pointer transition-colors"
                    />
                    {bookingDate && (
                      <button
                        type="button"
                        onClick={() => {
                          setBookingDate("");
                          setBookingPage(1);
                        }}
                        className="px-2.5 py-1.5 rounded-xl border border-[#E2E8F0] bg-white text-xs font-medium text-[#64748B] hover:text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer transition-colors"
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
                      className="px-3 py-1.5 rounded-xl bg-white border border-[#E2E8F0] text-sm text-[#0F172A] focus:outline-none focus:border-[#F97316] focus:ring-2 focus:ring-[#F97316]/15 cursor-pointer transition-colors"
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
                        <div className="overflow-x-auto">
                          <table className="w-full text-sm text-left border-collapse">
                            <thead>
                              <tr className="bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-[#64748B] border-y border-[#E2E8F0]">
                                <th className="py-2.5 px-3">Reference</th>
                                <th className="py-2.5 px-3">City</th>
                                <th className="py-2.5 px-3">Date</th>
                                <th className="py-2.5 px-3 text-right">Status</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#F1F5F9]">
                              {pagedRows.map((b) => (
                                <tr key={b._id} className="hover:bg-[#FFF7ED]/60 transition-colors">
                                  <td className="py-3 px-3 font-mono text-[13px] font-semibold text-[#0F172A] whitespace-nowrap">
                                    {b.booking_reference}
                                  </td>
                                  <td className="py-3 px-3 text-[#475569]">
                                    {formatCityName(b.service_location?.city)}
                                  </td>
                                  <td className="py-3 px-3 text-[#64748B] tabular-nums whitespace-nowrap">
                                    {b.created_at ? new Date(b.created_at).toLocaleDateString() : "-"}
                                  </td>
                                  <td className="py-3 px-3 text-right whitespace-nowrap">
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
                        </div>

                        {totalRecords > RECENT_PAGE_SIZE && (
                          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 mt-2 border-t border-[#E2E8F0] text-xs text-[#64748B]">
                            <span className="tabular-nums">
                              Showing <strong className="font-semibold text-[#0F172A]">{startIdx + 1}–{Math.min(startIdx + pagedRows.length, totalRecords)}</strong> of{" "}
                              <strong className="font-semibold text-[#0F172A]">{totalRecords}</strong>
                            </span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setBookingPage((p) => Math.max(1, p - 1))}
                                disabled={safePage <= 1}
                                className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] border-b-2 border-b-[#CBD5E1] bg-white text-[#0F172A] font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed enabled:hover:bg-[#FFF7ED] enabled:hover:border-[#FDBA74] transition-colors"
                              >
                                Prev
                              </button>
                              <span className="font-semibold text-[#0F172A] tabular-nums px-1">
                                Page {safePage} of {totalPages}
                              </span>
                              <button
                                type="button"
                                onClick={() => setBookingPage((p) => Math.min(totalPages, p + 1))}
                                disabled={safePage >= totalPages}
                                className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] border-b-2 border-b-[#CBD5E1] bg-white text-[#0F172A] font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed enabled:hover:bg-[#FFF7ED] enabled:hover:border-[#FDBA74] transition-colors"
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
                <div className="mt-4 pt-4 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3 text-xs">
                  <span className="font-medium text-[#475569] tabular-nums">
                    Export booking report ({bookingReport.pagination.total} records)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleExportCsv}
                      disabled={exporting}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-[#E2E8F0] border-b-2 border-b-[#CBD5E1] bg-white text-[#0F172A] font-semibold hover:bg-[#F8FAFC] hover:border-[#CBD5E1] disabled:opacity-50 cursor-pointer transition-all"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5 text-[#10B981]" />
                      {exporting ? "Exporting..." : "Download CSV"}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadBookingPdf}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-b from-[#FB923C] to-[#F97316] border-b-2 border-b-[#C2410C] text-white font-semibold hover:from-[#F97316] hover:to-[#EA580C] shadow-sm cursor-pointer transition-all"
                    >
                      <FileText className="w-3.5 h-3.5" />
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
            {(() => {
              const getFinancialStatusStyle = (status: string) => {
                if (status === "Successful" || status === "Available" || status === "Confirmed") {
                  return {
                    dot: "bg-emerald-500",
                    bar: "from-emerald-400 to-emerald-600 shadow-[0_2px_6px_rgba(16,185,129,0.32)]",
                  };
                }
                if (status === "Paid Out") {
                  return {
                    dot: "bg-sky-500",
                    bar: "from-sky-400 to-sky-600 shadow-[0_2px_6px_rgba(14,165,233,0.32)]",
                  };
                }
                if (status === "Applied") {
                  return {
                    dot: "bg-[#F97316]",
                    bar: "from-[#FB923C] to-[#EA580C] shadow-[0_2px_6px_rgba(249,115,22,0.32)]",
                  };
                }
                if (
                  status === "Pending" ||
                  status === "Awaiting Approval" ||
                  status === "Approved" ||
                  status === "Processing" ||
                  status === "On Hold" ||
                  status === "Calculated"
                ) {
                  return {
                    dot: "bg-amber-400",
                    bar: "from-amber-400 to-amber-500 shadow-[0_2px_6px_rgba(245,158,11,0.32)]",
                  };
                }
                if (status === "Adjusted" || status === "Partially Adjusted") {
                  return {
                    dot: "bg-indigo-500",
                    bar: "from-indigo-400 to-indigo-600 shadow-[0_2px_6px_rgba(99,102,241,0.32)]",
                  };
                }
                if (
                  status === "Failed" ||
                  status === "Rejected" ||
                  status === "Cancelled" ||
                  status === "Refunded" ||
                  status === "Reversed"
                ) {
                  return {
                    dot: "bg-rose-500",
                    bar: "from-rose-400 to-rose-600 shadow-[0_2px_6px_rgba(244,63,94,0.32)]",
                  };
                }
                return {
                  dot: "bg-slate-400",
                  bar: "from-slate-400 to-slate-500 shadow-[0_2px_6px_rgba(100,116,139,0.25)]",
                };
              };

              const totalPayments = financialReport.payments.reduce((s, p) => s + Number(p.totalAmount || 0), 0);
              const totalComm = financialReport.commissions.reduce((s, c) => s + Number(c.commissionAmount || 0), 0);
              const totalEarn = financialReport.earnings.reduce((s, e) => s + Number(e.netAmount || 0), 0);
              const totalPayout = financialReport.payouts.reduce((s, po) => s + Number(po.totalAmount || 0), 0);

              const revenueCards = [
                {
                  id: "payments",
                  title: "Payments Summary",
                  subtitle: `Total: ${formatLKR(totalPayments)}`,
                  total: totalPayments,
                  topBar: "from-emerald-600 to-emerald-400",
                  emptyText: "No payment records in this period.",
                  hasFilter: true,
                  rows: financialReport.payments.map((p) => ({
                    status: p.status,
                    count: p.count,
                    amount: Number(p.totalAmount || 0),
                  })),
                },
                {
                  id: "commissions",
                  title: "Commissions Summary",
                  subtitle: "Platform commission breakdown",
                  total: totalComm,
                  topBar: "from-[#F97316] to-[#FB923C]",
                  emptyText: "No commission records in this period.",
                  hasFilter: false,
                  rows: financialReport.commissions.map((c) => ({
                    status: c.status,
                    count: c.count,
                    amount: Number(c.commissionAmount || 0),
                  })),
                },
                {
                  id: "earnings",
                  title: "Provider Earnings",
                  subtitle: "Net earnings by status",
                  total: totalEarn,
                  topBar: "from-sky-500 to-sky-400",
                  emptyText: "No earnings records in this period.",
                  hasFilter: false,
                  rows: financialReport.earnings.map((e) => ({
                    status: e.status,
                    count: e.count,
                    amount: Number(e.netAmount || 0),
                  })),
                },
                {
                  id: "payouts",
                  title: "Provider Payouts",
                  subtitle: "Disbursement summary",
                  total: totalPayout,
                  topBar: "from-indigo-500 to-violet-400",
                  emptyText: "No payout records in this period.",
                  hasFilter: false,
                  rows: financialReport.payouts.map((po) => ({
                    status: po.status,
                    count: po.count,
                    amount: Number(po.totalAmount || 0),
                  })),
                },
              ];

              return (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {revenueCards.map((card) => (
                    <div
                      key={card.id}
                      className="relative overflow-hidden bg-gradient-to-b from-white via-white to-[#F8FAFC] border border-[#E2E8F0] border-b-[3px] border-b-[#CBD5E1]/90 rounded-2xl p-5 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.10),inset_0_1px_0_rgba(255,255,255,0.95)]"
                    >
                      <div className={`absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r ${card.topBar}`} />
                      <div className="flex items-start justify-between gap-3 mb-4">
                        <div>
                          <h2 className="text-base font-bold text-[#0F172A]">{card.title}</h2>
                          <p className="text-xs text-[#64748B] mt-0.5">{card.subtitle}</p>
                        </div>
                        {card.hasFilter ? (
                          <select
                            value={paymentStatus}
                            onChange={(e) => setPaymentStatus(e.target.value)}
                            aria-label="Filter by payment status"
                            className="px-2.5 py-1 rounded-xl bg-white border border-[#E2E8F0] text-xs font-medium text-[#0F172A] focus:outline-none focus:border-[#F97316] shrink-0"
                          >
                            <option value="">All Statuses</option>
                            {PAYMENT_STATUS_OPTIONS.filter(Boolean).map((status) => (
                              <option key={status} value={status}>
                                {status}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-[#475569] border border-[#E2E8F0] tabular-nums shrink-0">
                            {formatLKR(card.total)}
                          </span>
                        )}
                      </div>

                      {card.rows.length === 0 ? (
                        <div className="py-6 text-center rounded-xl bg-[#F8FAFC] border border-dashed border-[#E2E8F0]">
                          <p className="text-xs font-semibold text-[#64748B]">{card.emptyText}</p>
                        </div>
                      ) : (
                        <div className="space-y-3.5">
                          {card.rows.map((row) => {
                            const denom = Math.max(card.total, 1);
                            const pct = Math.round((row.amount / denom) * 1000) / 10;
                            const style = getFinancialStatusStyle(row.status);
                            return (
                              <div key={row.status} className="space-y-1.5">
                                <div className="flex items-center justify-between gap-2 text-sm">
                                  <span className="inline-flex items-center gap-2 font-medium text-[#0F172A] min-w-0">
                                    <span className={`w-2 h-2 rounded-full shrink-0 ${style.dot}`} />
                                    <span className="truncate">{row.status}</span>
                                    <span className="text-xs text-[#64748B] shrink-0">({row.count})</span>
                                  </span>
                                  <span className="inline-flex items-center gap-1.5 font-bold text-[#0F172A] tabular-nums shrink-0">
                                    <span>{formatLKR(row.amount)}</span>
                                    <span className="min-w-[48px] text-center text-[11px] font-semibold text-[#64748B] bg-[#F1F5F9] px-1.5 py-0.5 rounded-md">
                                      {pct.toFixed(1)}%
                                    </span>
                                  </span>
                                </div>
                                <div className="w-full h-2.5 rounded-full bg-[#E2E8F0]/70 shadow-inner overflow-hidden">
                                  <div
                                    className={`h-full rounded-full bg-gradient-to-r ${style.bar} transition-all duration-300`}
                                    style={{ width: `${Math.min(pct, 100)}%` }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              );
            })()}

            {(() => {
              const revTrend: Array<{ label: string; value: number }> =
                (financialReport as unknown as { revenueTrend?: Array<{ label: string; value: number }> })
                  .revenueTrend || [];
              const totalRev = revTrend.reduce((sum, item) => sum + Number(item.value || 0), 0);
              const avgRev = revTrend.length ? Math.round(totalRev / revTrend.length) : 0;
              const peakRev = revTrend.reduce(
                (best, item) =>
                  Number(item.value || 0) > best.value
                    ? { label: item.label, value: Number(item.value || 0) }
                    : best,
                { label: "-", value: 0 }
              );
              const periodOptions = [
                { value: "7d", short: "7D", label: "last 7 days" },
                { value: "30d", short: "30D", label: "last 30 days" },
                { value: "90d", short: "90D", label: "last 90 days" },
                { value: "1y", short: "1Y", label: "last 12 months" },
              ];
              const activePeriodLabel =
                periodOptions.find((p) => p.value === period)?.label || "selected period";

              const formatTick = (val: number) =>
                val >= 1000 ? `${Math.round((val / 1000) * 10) / 10}k` : String(val);

              return (
                <div className="mt-5 relative overflow-hidden bg-gradient-to-b from-white via-white to-[#F8FAFC] border border-[#E2E8F0] border-b-[3px] border-b-[#CBD5E1]/90 rounded-2xl p-5 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.10),inset_0_1px_0_rgba(255,255,255,0.95)]">
                  <div className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-emerald-600 to-emerald-400" />
                  <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-base font-bold text-[#0F172A]">Revenue Trend</h2>
                        <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 tabular-nums">
                          {formatLKR(totalRev)}
                        </span>
                      </div>
                      <p className="text-xs text-[#64748B] mt-0.5">
                        Successful payment revenue over the {activePeriodLabel}
                      </p>
                    </div>

                    <div
                      role="group"
                      aria-label="Select revenue trend period"
                      className="inline-flex items-center p-1 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]"
                    >
                      {periodOptions.map((opt) => {
                        const active = period === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => {
                              setHoveredTrendIdx(null);
                              setPeriod(opt.value);
                            }}
                            className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                              active
                                ? "bg-emerald-600 text-white shadow-xs"
                                : "text-[#64748B] hover:text-[#0F172A]"
                            }`}
                          >
                            {opt.short}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {revTrend.length === 0 ? (
                    <div className="py-12 text-center rounded-xl bg-[#F8FAFC] border border-dashed border-[#E2E8F0]">
                      <Wallet className="w-6 h-6 text-[#94A3B8] mx-auto mb-2" />
                      <p className="text-sm font-semibold text-[#0F172A]">No revenue trend data for this period</p>
                      <p className="text-xs text-[#64748B] mt-1">Try switching to a wider date range above.</p>
                    </div>
                  ) : (
                    (() => {
                      const width = 800;
                      const height = 215;
                      const padLeft = 52;
                      const padRight = 24;
                      const padTop = 32;
                      const padBottom = 30;
                      const plotW = width - padLeft - padRight;
                      const plotH = height - padTop - padBottom;
                      const maxVal = Math.max(...revTrend.map((i) => Number(i.value || 0)), 1);
                      const yTicks = Array.from(new Set([0, Math.ceil(maxVal / 2), maxVal]));

                      const points = revTrend.map((item, idx) => {
                        const x =
                          revTrend.length === 1
                            ? padLeft + plotW / 2
                            : padLeft + (idx / (revTrend.length - 1)) * plotW;
                        const y = padTop + plotH - (Number(item.value || 0) / maxVal) * plotH;
                        return { ...item, value: Number(item.value || 0), x, y };
                      });

                      const linePath = points
                        .map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x} ${p.y}`)
                        .join(" ");
                      const areaPath =
                        points.length > 1
                          ? `${linePath} L ${points[points.length - 1].x} ${padTop + plotH} L ${points[0].x} ${padTop + plotH} Z`
                          : "";

                      const activePt =
                        hoveredTrendIdx !== null && points[hoveredTrendIdx] ? points[hoveredTrendIdx] : null;

                      return (
                        <div>
                          <div className="w-full overflow-x-auto">
                            <svg
                              viewBox={`0 0 ${width} ${height}`}
                              className="w-full h-56 min-w-[520px] overflow-visible"
                              role="img"
                              aria-label="Revenue Trend Line Chart"
                              onMouseLeave={() => setHoveredTrendIdx(null)}
                            >
                              <defs>
                                <linearGradient id="revenueAreaGrad" x1="0" y1="0" x2="0" y2="1">
                                  <stop offset="0%" stopColor="#10B981" stopOpacity="0.24" />
                                  <stop offset="100%" stopColor="#10B981" stopOpacity="0.0" />
                                </linearGradient>
                              </defs>

                              {yTicks.map((tick) => {
                                const y = padTop + plotH - (tick / maxVal) * plotH;
                                return (
                                  <g key={tick}>
                                    <line
                                      x1={padLeft}
                                      y1={y}
                                      x2={width - padRight}
                                      y2={y}
                                      stroke={tick === 0 ? "#E2E8F0" : "#F1F5F9"}
                                      strokeDasharray={tick === 0 ? undefined : "4 4"}
                                      strokeWidth="1"
                                    />
                                    <text
                                      x={padLeft - 10}
                                      y={y + 3.5}
                                      textAnchor="end"
                                      fontSize="10"
                                      fontWeight="600"
                                      fill="#94A3B8"
                                    >
                                      {formatTick(tick)}
                                    </text>
                                  </g>
                                );
                              })}

                              {areaPath && <path d={areaPath} fill="url(#revenueAreaGrad)" />}

                              {points.length > 1 && (
                                <path
                                  d={linePath}
                                  fill="none"
                                  stroke="#10B981"
                                  strokeWidth="2.75"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                />
                              )}

                              {activePt && (
                                <line
                                  x1={activePt.x}
                                  y1={padTop}
                                  x2={activePt.x}
                                  y2={padTop + plotH}
                                  stroke="#6EE7B7"
                                  strokeWidth="1.25"
                                  strokeDasharray="3 3"
                                />
                              )}

                              {points.map((p, idx) => {
                                const isHovered = hoveredTrendIdx === idx;
                                return (
                                  <g
                                    key={p.label}
                                    className="cursor-pointer"
                                    onMouseEnter={() => setHoveredTrendIdx(idx)}
                                  >
                                    <circle cx={p.x} cy={p.y} r="14" fill="transparent" />
                                    {isHovered && (
                                      <circle cx={p.x} cy={p.y} r="8" fill="#10B981" fillOpacity="0.18" />
                                    )}
                                    <circle
                                      cx={p.x}
                                      cy={p.y}
                                      r={isHovered ? "5.5" : "4.5"}
                                      fill="#FFFFFF"
                                      stroke="#10B981"
                                      strokeWidth="2.5"
                                    />
                                    {!isHovered && (
                                      <text
                                        x={p.x}
                                        y={p.y - 10}
                                        textAnchor="middle"
                                        fontSize="10.5"
                                        fontWeight="700"
                                        fill="#0F172A"
                                      >
                                        {p.value.toLocaleString()}
                                      </text>
                                    )}
                                    <text
                                      x={p.x}
                                      y={height - 8}
                                      textAnchor="middle"
                                      fontSize="10.5"
                                      fontWeight={isHovered ? "700" : "500"}
                                      fill={isHovered ? "#0F172A" : "#64748B"}
                                    >
                                      {p.label}
                                    </text>
                                  </g>
                                );
                              })}

                              {activePt && (() => {
                                const tipText = `${activePt.label}: ${formatLKR(activePt.value)}`;
                                const tipW = Math.max(128, tipText.length * 6.5);
                                const tipH = 24;
                                const tipX = Math.min(Math.max(activePt.x - tipW / 2, padLeft), width - padRight - tipW);
                                const tipY = Math.max(activePt.y - 34, 2);
                                return (
                                  <g pointerEvents="none">
                                    <rect x={tipX} y={tipY} width={tipW} height={tipH} rx="6" fill="#0F172A" />
                                    <text
                                      x={tipX + tipW / 2}
                                      y={tipY + 15.5}
                                      textAnchor="middle"
                                      fontSize="10"
                                      fontWeight="600"
                                      fill="#FFFFFF"
                                    >
                                      {tipText}
                                    </text>
                                  </g>
                                );
                              })()}
                            </svg>
                          </div>

                          <div className="mt-3 pt-3 border-t border-[#F1F5F9] grid grid-cols-3 gap-2 text-xs">
                            <div>
                              <span className="text-[#94A3B8] block text-[10px] uppercase tracking-wider font-semibold">
                                Active {period === "90d" || period === "1y" ? "Months" : "Days"}
                              </span>
                              <strong className="text-[#0F172A] text-sm tabular-nums">{revTrend.length}</strong>
                            </div>
                            <div className="text-center">
                              <span className="text-[#94A3B8] block text-[10px] uppercase tracking-wider font-semibold">
                                Avg / Point
                              </span>
                              <strong className="text-[#0F172A] text-sm tabular-nums">{formatLKR(avgRev)}</strong>
                            </div>
                            <div className="text-right">
                              <span className="text-[#94A3B8] block text-[10px] uppercase tracking-wider font-semibold">
                                Peak Revenue
                              </span>
                              <strong className="text-[#0F172A] text-sm tabular-nums">
                                {peakRev.label} ({formatLKR(peakRev.value)})
                              </strong>
                            </div>
                          </div>
                        </div>
                      );
                    })()
                  )}
                </div>
              );
            })()}

            <div className="mt-5 bg-gradient-to-r from-white via-white to-[#FFF7ED]/50 border border-[#E2E8F0] border-b-[3px] border-b-[#CBD5E1]/90 rounded-2xl p-4 sm:px-5 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.08),inset_0_1px_0_rgba(255,255,255,0.95)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] text-[#EA580C] shadow-xs flex items-center justify-center shrink-0">
                  <Download className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#0F172A]">Export Financial &amp; Revenue Report</p>
                  <p className="text-xs text-[#64748B] truncate">
                    Includes Payments, Commissions, Provider Earnings &amp; Payouts
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={exporting}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E2E8F0] bg-white text-xs text-[#0F172A] font-semibold hover:bg-[#FFF7ED] hover:border-[#FED7AA] disabled:opacity-50 shadow-xs transition-colors cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                  {exporting ? "Exporting..." : "Download CSV"}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadFinancialPdf}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F97316] text-xs text-white font-semibold hover:bg-[#EA580C] shadow-sm transition-colors cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Download PDF
                </button>
              </div>
            </div>
            </>
          )}

          {/* OPERATIONS TAB */}
          {activeTab === "Operations" && operationalReport && (
            <>
              {(() => {
                const roles: Array<{ role: string; count: number }> =
                  (operationalReport as unknown as { userRoles?: Array<{ role: string; count: number }> }).userRoles ||
                  [];
                const rolePalette = [
                  { color: "#F97316", depth: "#C2410C" },
                  { color: "#0EA5E9", depth: "#0369A1" },
                  { color: "#10B981", depth: "#047857" },
                  { color: "#8B5CF6", depth: "#6D28D9" },
                ];
                const verifColorMap: Record<string, { color: string; depth: string }> = {
                  Verified: { color: "#10B981", depth: "#047857" },
                  "Under Review": { color: "#0EA5E9", depth: "#0369A1" },
                  Rejected: { color: "#F43F5E", depth: "#BE123C" },
                  Pending: { color: "#F59E0B", depth: "#B45309" },
                };

                const totalUsers = operationalReport.userStatuses.reduce((s, u) => s + Number(u.count || 0), 0);
                const roleTotal = roles.reduce((s, r) => s + Number(r.count || 0), 0);
                const totalProv = operationalReport.providerVerifications.reduce(
                  (s, p) => s + Number(p.count || 0),
                  0
                );

                const opDonutCards = [
                  {
                    id: "userRoles",
                    title: "User Types",
                    subtitle: "User role distribution",
                    unit: "users",
                    totalBadge: totalUsers || roleTotal,
                    displayTotal: roleTotal,
                    topBar: "from-[#F97316] to-[#FB923C]",
                    hoveredIdx: hoveredUserRoleIdx,
                    setHoveredIdx: setHoveredUserRoleIdx,
                    emptyText: "No user records in this period.",
                    items: roles.map((r, idx) => {
                      const pair = rolePalette[idx % rolePalette.length];
                      return { label: r.role, count: Number(r.count || 0), color: pair.color, depth: pair.depth };
                    }),
                  },
                  {
                    id: "verifications",
                    title: "Provider Verifications",
                    subtitle: "Verification pipeline status",
                    unit: "providers",
                    totalBadge: totalProv,
                    displayTotal: totalProv,
                    topBar: "from-emerald-600 to-emerald-400",
                    hoveredIdx: hoveredVerifIdx,
                    setHoveredIdx: setHoveredVerifIdx,
                    emptyText: "No provider verification records.",
                    items: (operationalReport.providerVerifications || []).map((p) => {
                      const pair = verifColorMap[p.status] || { color: "#F59E0B", depth: "#B45309" };
                      return { label: p.status, count: Number(p.count || 0), color: pair.color, depth: pair.depth };
                    }),
                  },
                ];

                const totalDisp = operationalReport.disputes.reduce((s, d) => s + Number(d.count || 0), 0);

                return (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {opDonutCards.map((card) => {
                      const safeTotal = Math.max(card.displayTotal, 1);
                      const r = 52;
                      const cx = 72;
                      const cy = 72;
                      const circ = 2 * Math.PI * r;
                      const nonZeroCount = card.items.filter((s) => s.count > 0).length;
                      const gap = nonZeroCount > 1 ? 3 : 0;

                      const slices = card.items.reduce<{
                        items: Array<{
                          label: string;
                          count: number;
                          color: string;
                          depth: string;
                          pct: number;
                          visibleLen: number;
                          offset: number;
                        }>;
                        cursor: number;
                      }>(
                        (acc, s) => {
                          const ratio = card.displayTotal > 0 ? s.count / safeTotal : 0;
                          const pct = Math.round(ratio * 1000) / 10;
                          const segLen = ratio * circ;
                          const visibleLen = segLen > 0 ? Math.max(segLen - gap, 2) : 0;
                          acc.items.push({ ...s, pct, visibleLen, offset: -acc.cursor });
                          acc.cursor += segLen;
                          return acc;
                        },
                        { items: [], cursor: 0 }
                      ).items;

                      const activeSlice =
                        card.hoveredIdx !== null && slices[card.hoveredIdx] ? slices[card.hoveredIdx] : null;

                      return (
                        <div
                          key={card.id}
                          className="relative overflow-hidden bg-gradient-to-b from-white via-white to-[#F8FAFC] border border-[#E2E8F0] border-b-[3px] border-b-[#CBD5E1]/90 rounded-2xl p-5 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.10),inset_0_1px_0_rgba(255,255,255,0.95)] flex flex-col"
                        >
                          <div className={`absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r ${card.topBar}`} />
                          <div className="flex items-start justify-between gap-3 mb-4">
                            <div>
                              <h2 className="text-base font-bold text-[#0F172A]">{card.title}</h2>
                              <p className="text-xs text-[#64748B] mt-0.5">{card.subtitle}</p>
                            </div>
                            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-[#475569] border border-[#E2E8F0] tabular-nums shrink-0">
                              {card.totalBadge.toLocaleString()} total
                            </span>
                          </div>

                          {slices.length === 0 ? (
                            <div className="py-8 text-center rounded-xl bg-[#F8FAFC] border border-dashed border-[#E2E8F0]">
                              <p className="text-xs font-semibold text-[#64748B]">{card.emptyText}</p>
                            </div>
                          ) : (
                            <div
                              className="flex-1 flex flex-col xl:flex-row items-center gap-5"
                              onMouseLeave={() => card.setHoveredIdx(null)}
                            >
                              {/* 3D Tactile SVG Donut Chart */}
                              <div className="relative w-36 h-36 shrink-0 flex items-center justify-center">
                                <svg
                                  viewBox="0 0 144 150"
                                  className="w-full h-full overflow-visible drop-shadow-[0_10px_14px_rgba(15,23,42,0.16)]"
                                  role="img"
                                  aria-label={`${card.title} Pie Chart`}
                                >
                                  <defs>
                                    <linearGradient id={`sheen-${card.id}`} x1="0%" y1="0%" x2="0%" y2="100%">
                                      <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.4" />
                                      <stop offset="55%" stopColor="#FFFFFF" stopOpacity="0" />
                                    </linearGradient>
                                  </defs>

                                  <circle cx={cx} cy={cy + 5} r={r} fill="none" stroke="#CBD5E1" strokeWidth="18" />

                                  {card.displayTotal > 0 &&
                                    slices.map((slice, idx) => {
                                      if (slice.visibleLen <= 0) return null;
                                      const isHovered = card.hoveredIdx === idx;
                                      const isDimmed = card.hoveredIdx !== null && !isHovered;
                                      return (
                                        <circle
                                          key={`${slice.label}-depth`}
                                          cx={cx}
                                          cy={cy + 5}
                                          r={r}
                                          fill="none"
                                          stroke={slice.depth}
                                          strokeWidth={isHovered ? "21" : "18"}
                                          strokeDasharray={`${slice.visibleLen} ${circ}`}
                                          strokeDashoffset={slice.offset}
                                          strokeLinecap="butt"
                                          transform={`rotate(-90 ${cx} ${cy + 5})`}
                                          className="pointer-events-none transition-all duration-200"
                                          style={{ opacity: isDimmed ? 0.35 : 0.95 }}
                                        />
                                      );
                                    })}

                                  <circle cx={cx} cy={cy} r={r} fill="none" stroke="#F1F5F9" strokeWidth="18" />

                                  {card.displayTotal > 0 &&
                                    slices.map((slice, idx) => {
                                      if (slice.visibleLen <= 0) return null;
                                      const isHovered = card.hoveredIdx === idx;
                                      const isDimmed = card.hoveredIdx !== null && !isHovered;
                                      return (
                                        <circle
                                          key={slice.label}
                                          cx={cx}
                                          cy={cy}
                                          r={r}
                                          fill="none"
                                          stroke={slice.color}
                                          strokeWidth={isHovered ? "21" : "18"}
                                          strokeDasharray={`${slice.visibleLen} ${circ}`}
                                          strokeDashoffset={slice.offset}
                                          strokeLinecap="butt"
                                          transform={`rotate(-90 ${cx} ${cy})`}
                                          className="cursor-pointer transition-all duration-200"
                                          style={{ opacity: isDimmed ? 0.4 : 1 }}
                                          onMouseEnter={() => card.setHoveredIdx(idx)}
                                        />
                                      );
                                    })}

                                  {card.displayTotal > 0 && (
                                    <circle
                                      cx={cx}
                                      cy={cy}
                                      r={r + 5}
                                      fill="none"
                                      stroke={`url(#sheen-${card.id})`}
                                      strokeWidth="3"
                                      className="pointer-events-none"
                                    />
                                  )}
                                </svg>

                                <div className="absolute w-[78px] h-[78px] -translate-y-0.5 rounded-full bg-gradient-to-b from-[#F8FAFC] to-white border border-white shadow-[inset_0_2px_6px_rgba(15,23,42,0.08)] flex flex-col items-center justify-center text-center pointer-events-none px-1.5">
                                  {activeSlice ? (
                                    <>
                                      <span className="text-[9px] font-semibold uppercase tracking-wider text-[#64748B] leading-tight line-clamp-1 w-full">
                                        {activeSlice.label}
                                      </span>
                                      <span className="text-sm font-extrabold text-[#0F172A] tabular-nums leading-tight mt-0.5">
                                        {activeSlice.pct}%
                                      </span>
                                      <span className="text-[9px] font-semibold text-[#64748B] tabular-nums leading-none mt-0.5">
                                        {activeSlice.count} {card.unit}
                                      </span>
                                    </>
                                  ) : (
                                    <>
                                      <span className="text-[9px] font-semibold uppercase tracking-wider text-[#94A3B8] leading-none">
                                        {card.unit}
                                      </span>
                                      <span className="text-sm font-extrabold text-[#0F172A] tabular-nums leading-tight mt-1">
                                        {card.displayTotal.toLocaleString()}
                                      </span>
                                    </>
                                  )}
                                </div>
                              </div>

                              <div className="flex-1 w-full space-y-1">
                                {slices.map((slice, idx) => {
                                  const isHovered = card.hoveredIdx === idx;
                                  return (
                                    <div
                                      key={slice.label}
                                      onMouseEnter={() => card.setHoveredIdx(idx)}
                                      className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border transition-all cursor-default text-xs ${
                                        isHovered
                                          ? "bg-[#F8FAFC] border-[#CBD5E1] shadow-xs"
                                          : "bg-transparent border-transparent hover:bg-[#F8FAFC]"
                                      }`}
                                    >
                                      <span className="inline-flex items-center gap-2 text-[#475569] font-medium min-w-0">
                                        <span
                                          className="w-2.5 h-2.5 rounded-full shrink-0"
                                          style={{ backgroundColor: slice.color }}
                                        />
                                        <span className="truncate">{slice.label}</span>
                                      </span>
                                      <span className="inline-flex items-center gap-1.5 font-bold text-[#0F172A] tabular-nums shrink-0">
                                        <span>{slice.count}</span>
                                        <span className="min-w-[48px] text-center text-[11px] font-semibold text-[#64748B] bg-[#F1F5F9] px-1.5 py-0.5 rounded-md">
                                          {slice.pct.toFixed(1)}%
                                        </span>
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}

                    <div className="relative overflow-hidden bg-gradient-to-b from-white via-white to-[#F8FAFC] border border-[#E2E8F0] border-b-[3px] border-b-[#CBD5E1]/90 rounded-2xl p-5 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.10),inset_0_1px_0_rgba(255,255,255,0.95)]">
                      <div className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-amber-500 to-amber-300" />
                      <div className="flex items-start justify-between gap-3 mb-4">
                        <div>
                          <h2 className="text-base font-bold text-[#0F172A]">Ratings &amp; Reviews</h2>
                          <p className="text-xs text-[#64748B] mt-0.5">Customer satisfaction score</p>
                        </div>
                        <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 tabular-nums shrink-0">
                          {operationalReport.reviews.totalReviews} reviews
                        </span>
                      </div>
                      <div className="space-y-3">
                        <div className="flex items-center justify-between text-sm">
                          <span className="inline-flex items-center gap-2 font-medium text-[#0F172A]">
                            <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />
                            Average Rating
                          </span>
                          <span className="font-bold text-[#EA580C] tabular-nums">
                            {operationalReport.reviews.averageRating} / 5
                          </span>
                        </div>
                        <div className="w-full h-2.5 rounded-full bg-[#E2E8F0]/70 shadow-inner overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#FB923C] to-[#EA580C] shadow-[0_2px_6px_rgba(249,115,22,0.32)] transition-all duration-300"
                            style={{
                              width: `${Math.min((Number(operationalReport.reviews.averageRating || 0) / 5) * 100, 100)}%`,
                            }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="relative overflow-hidden bg-gradient-to-b from-white via-white to-[#F8FAFC] border border-[#E2E8F0] border-b-[3px] border-b-[#CBD5E1]/90 rounded-2xl p-5 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.10),inset_0_1px_0_rgba(255,255,255,0.95)]">
                      <div className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-rose-500 to-rose-400" />
                      <div className="flex items-start justify-between gap-3 mb-4">
                        <div>
                          <h2 className="text-base font-bold text-[#0F172A]">Disputes Breakdown</h2>
                          <p className="text-xs text-[#64748B] mt-0.5">Disputes by category &amp; status</p>
                        </div>
                        <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-[#475569] border border-[#E2E8F0] tabular-nums shrink-0">
                          {totalDisp} total
                        </span>
                      </div>
                      {operationalReport.disputes.length === 0 ? (
                        <div className="py-5 text-center rounded-xl bg-[#F8FAFC] border border-dashed border-[#E2E8F0]">
                          <p className="text-xs font-semibold text-[#64748B]">No disputes in this period.</p>
                        </div>
                      ) : (
                        <div className="space-y-3.5">
                          {operationalReport.disputes.map((d, idx) => {
                            const pct = Math.round((d.count / Math.max(totalDisp, 1)) * 1000) / 10;
                            return (
                              <div key={`${d.category}-${d.status}-${idx}`} className="space-y-1.5">
                                <div className="flex items-center justify-between gap-2 text-sm">
                                  <span className="inline-flex items-center gap-2 font-medium text-[#0F172A] min-w-0">
                                    <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                                    <span className="truncate">
                                      {d.category} — {d.status}
                                    </span>
                                  </span>
                                  <span className="inline-flex items-center gap-1.5 font-bold text-[#0F172A] tabular-nums shrink-0">
                                    <span>{d.count}</span>
                                    <span className="min-w-[48px] text-center text-[11px] font-semibold text-[#64748B] bg-[#F1F5F9] px-1.5 py-0.5 rounded-md">
                                      {pct.toFixed(1)}%
                                    </span>
                                  </span>
                                </div>
                                <div className="w-full h-2.5 rounded-full bg-[#E2E8F0]/70 shadow-inner overflow-hidden">
                                  <div
                                    className="h-full rounded-full bg-gradient-to-r from-rose-400 to-rose-600 shadow-[0_2px_6px_rgba(244,63,94,0.32)] transition-all duration-300"
                                    style={{ width: `${Math.min(pct, 100)}%` }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              <div className="mt-5 bg-gradient-to-r from-white via-white to-[#FFF7ED]/50 border border-[#E2E8F0] border-b-[3px] border-b-[#CBD5E1]/90 rounded-2xl p-4 sm:px-5 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.08),inset_0_1px_0_rgba(255,255,255,0.95)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-10 h-10 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] text-[#EA580C] shadow-xs flex items-center justify-center shrink-0">
                    <Download className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#0F172A]">Export Operational Report</p>
                    <p className="text-xs text-[#64748B] truncate">
                      Includes Users, Provider Verifications, Ratings &amp; Disputes
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    disabled={exporting}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E2E8F0] bg-white text-xs text-[#0F172A] font-semibold hover:bg-[#FFF7ED] hover:border-[#FED7AA] disabled:opacity-50 shadow-xs transition-colors cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                    {exporting ? "Exporting..." : "Download CSV"}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadOperationalPdf}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F97316] text-xs text-white font-semibold hover:bg-[#EA580C] shadow-sm transition-colors cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" />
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
