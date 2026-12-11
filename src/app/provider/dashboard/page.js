"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Briefcase,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  MapPin,
  RefreshCw,
  ShieldAlert,
  Star,
  UserCheck,
  Wallet,
  Wrench
} from "lucide-react";
import { assetUrl, providerService } from "@/services/providerService";
import StatusBadge from "@/components/provider/StatusBadge";
import BookingStatusBadge from "@/components/booking/BookingStatusBadge";

const formatLKR = (amount) =>
  `LKR ${Math.round(Number(amount || 0)).toLocaleString("en-LK")}`;

const formatDate = (value) => {
  if (!value) return "—";
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return "—";
  return dt.toLocaleDateString("en-GB", {
    timeZone: "Asia/Colombo",
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
};

const formatDateTime = (value) => {
  if (!value) return null;
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return null;
  return dt.toLocaleString("en-GB", {
    timeZone: "Asia/Colombo",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit"
  });
};

const TREND_PERIODS = [
  { value: "7d", short: "7D", label: "last 7 days" },
  { value: "30d", short: "30D", label: "last 30 days" },
  { value: "90d", short: "90D", label: "last 90 days" },
  { value: "1y", short: "1Y", label: "last 12 months" }
];

const DASHBOARD_CACHE_TTL_MS = 5 * 60 * 1000;

const getCacheKey = (period) => {
  if (typeof window === "undefined") return null;
  const token = localStorage.getItem("serviq_token") || "";
  const sig = token.slice(-12) || "anon";
  return `serviq_provider_dashboard_v1:${sig}:${period}`;
};

const readDashboardCache = (period) => {
  try {
    const key = getCacheKey(period);
    if (!key) return null;
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.data || Date.now() - Number(parsed.savedAt || 0) > DASHBOARD_CACHE_TTL_MS) {
      sessionStorage.removeItem(key);
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
};

const writeDashboardCache = (period, payload) => {
  try {
    const key = getCacheKey(period);
    if (!key || !payload) return;
    sessionStorage.setItem(key, JSON.stringify({ savedAt: Date.now(), data: payload }));
  } catch {
    // Ignore quota or privacy-mode storage errors
  }
};

export default function ProviderDashboardPage() {
  const [trendPeriod, setTrendPeriod] = useState("30d");
  const [hoveredPointIdx, setHoveredPointIdx] = useState(null);
  const [hoveredEarningIdx, setHoveredEarningIdx] = useState(null);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [avatarFailedSrc, setAvatarFailedSrc] = useState(null);
  const requestIdRef = useRef(0);
  const hasDataRef = useRef(false);
  const lastFetchAtRef = useRef(0);
  const prevPeriodRef = useRef(trendPeriod);
  const prefetchedRef = useRef(false);

  const loadDashboard = useCallback(
    async ({ silent = false, forceRefresh = false, hydrateCache = false } = {}) => {
      const reqId = ++requestIdRef.current;
      lastFetchAtRef.current = Date.now();
      await Promise.resolve();
      if (reqId !== requestIdRef.current) return;

      let isSilent = silent;
      if (hydrateCache) {
        const cached = readDashboardCache(trendPeriod);
        if (cached) {
          setData(cached);
          setLoading(false);
          hasDataRef.current = true;
          isSilent = true;
        }
      }

      if (!isSilent) {
        if (!hasDataRef.current) setLoading(true);
        if (forceRefresh) setRefreshing(true);
      }
      setError("");

      try {
        const params = forceRefresh ? { period: trendPeriod, refresh: "true" } : { period: trendPeriod };
        const result = await providerService.getDashboardSummary(params);
        if (reqId !== requestIdRef.current) return;
        writeDashboardCache(trendPeriod, result);
        setData(result);
        setHoveredPointIdx(null);
        hasDataRef.current = true;
      } catch (err) {
        if (reqId !== requestIdRef.current) return;
        if (!isSilent) {
          setError(err?.message || "Failed to load provider dashboard.");
        }
      } finally {
        if (reqId === requestIdRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [trendPeriod]
  );

  useEffect(() => {
    const periodChanged = prevPeriodRef.current !== trendPeriod;
    prevPeriodRef.current = trendPeriod;

    // Live revalidation on initial mount; cache-first fast hit when toggling periods
    loadDashboard({ hydrateCache: true, forceRefresh: !periodChanged });

    const handleVisibilityOrFocus = () => {
      if (typeof document !== "undefined" && document.hidden) return;
      if (Date.now() - lastFetchAtRef.current < 5000) return;
      loadDashboard({ silent: true, forceRefresh: true });
    };

    const intervalId = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      loadDashboard({ silent: true, forceRefresh: true });
    }, 30000);
    window.addEventListener("focus", handleVisibilityOrFocus);
    document.addEventListener("visibilitychange", handleVisibilityOrFocus);
    return () => {
      clearInterval(intervalId);
      window.removeEventListener("focus", handleVisibilityOrFocus);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
    };
  }, [loadDashboard, trendPeriod]);

  useEffect(() => {
    if (!data || prefetchedRef.current) return;
    prefetchedRef.current = true;

    const timerId = setTimeout(() => {
      const siblings = TREND_PERIODS.filter(
        (p) => p.value !== trendPeriod && !readDashboardCache(p.value)
      );
      siblings.forEach((p) => {
        providerService
          .getDashboardSummary({ period: p.value })
          .then((res) => writeDashboardCache(p.value, res))
          .catch(() => {});
      });
    }, 400);

    return () => clearTimeout(timerId);
  }, [data, trendPeriod]);

  const profile = data?.profile || {};
  const kpis = data?.kpis || {};
  const avatarFailed = Boolean(profile.profileImage) && avatarFailedSrc === profile.profileImage;

  const avatarInitials = useMemo(() => {
    const parts = String(profile.displayName || "P")
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return (parts[0]?.[0] || "P").toUpperCase();
  }, [profile.displayName]);
  const bookingTrend = useMemo(() => data?.bookingTrend || [], [data?.bookingTrend]);
  const recentBookings = data?.recentBookings || [];
  const recentReviews = data?.recentReviews || [];

  const trendStats = useMemo(() => {
    if (!bookingTrend.length) return { total: 0, avg: 0, peakLabel: "-", peakValue: 0, maxV: 1 };
    const total = bookingTrend.reduce((sum, item) => sum + Number(item.value || 0), 0);
    const avg = Math.round((total / bookingTrend.length) * 10) / 10;
    const peak = bookingTrend.reduce(
      (best, item) => (Number(item.value || 0) > best.value ? { label: item.label, value: Number(item.value || 0) } : best),
      { label: "-", value: 0 }
    );
    const maxV = Math.max(...bookingTrend.map((item) => Number(item.value || 0)), 1);
    return { total, avg, peakLabel: peak.label, peakValue: peak.value, maxV };
  }, [bookingTrend]);

  const statCards = [
    {
      label: "Pending Requests",
      value: String(kpis.pendingRequests ?? 0),
      subValue: null,
      mutedValue: false,
      note: "Awaiting your response",
      href: "/provider/bookings?tab=requests",
      Icon: Clock,
      accent: "bg-[#FFF7ED] text-[#EA580C] border-[#FED7AA]",
      topBar: "from-[#F97316] to-[#FB923C]"
    },
    {
      label: "Active Jobs",
      value: String(kpis.activeJobs ?? 0),
      subValue: null,
      mutedValue: false,
      note: "Accepted, confirmed & in progress",
      href: "/provider/bookings?tab=accepted",
      Icon: Briefcase,
      accent: "bg-sky-50 text-sky-600 border-sky-200/80",
      topBar: "from-sky-500 to-sky-400"
    },
    {
      label: "Completed Jobs",
      value: String(kpis.completedJobs ?? 0),
      subValue: null,
      mutedValue: false,
      note: `${kpis.completionRate ?? 0}% completion rate`,
      href: "/provider/bookings?tab=history",
      Icon: CheckCircle2,
      accent: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
      topBar: "from-emerald-500 to-teal-400"
    },
    {
      label: "Available Earnings",
      value: formatLKR(kpis.availableEarnings ?? 0),
      subValue: null,
      mutedValue: false,
      note: `Total net: ${formatLKR(kpis.totalEarnings ?? 0)}`,
      href: "/provider/earnings",
      Icon: Wallet,
      accent: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
      topBar: "from-emerald-600 to-emerald-400"
    },
    {
      label: "Active Services",
      value: String(kpis.activeServices ?? 0),
      subValue: `/ ${kpis.totalServices ?? 0}`,
      mutedValue: false,
      note: "Published service listings",
      href: "/provider/services",
      Icon: Wrench,
      accent: "bg-indigo-50 text-indigo-600 border-indigo-200/80",
      topBar: "from-indigo-500 to-violet-400"
    },
    {
      label: "Average Rating",
      value: (kpis.totalReviews ?? 0) > 0 ? Number(kpis.averageRating || 0).toFixed(1) : "—",
      subValue: (kpis.totalReviews ?? 0) > 0 ? "/ 5" : null,
      mutedValue: (kpis.totalReviews ?? 0) === 0,
      note:
        (kpis.totalReviews ?? 0) > 0
          ? `From ${kpis.totalReviews} customer ${kpis.totalReviews === 1 ? "review" : "reviews"}`
          : "No customer reviews yet",
      href: "/provider/reviews",
      Icon: Star,
      accent: "bg-amber-50 text-amber-600 border-amber-200/80",
      topBar: "from-amber-500 to-amber-300"
    }
  ];

  const accountStatus = profile.accountStatus || "";
  const hasAccountIssue = Boolean(data && ["Suspended", "Restricted", "Inactive"].includes(accountStatus));
  const verificationStatus = profile.verificationStatus || "Not Submitted";
  const needsProfileCompletion = data && !profile.profileCompleted;
  const needsVerification =
    data && ["Not Submitted", "Rejected", "Pending", "Under Review"].includes(verificationStatus);

  const earningsSlices = [
    {
      id: "avail",
      label: "Available",
      short: "Available",
      val: Number(kpis.availableEarnings || 0),
      gradFrom: "#34D399",
      gradTo: "#059669",
      depthColor: "#047857",
      dot: "bg-gradient-to-br from-emerald-400 to-emerald-600"
    },
    {
      id: "pend",
      label: "Pending Clearance",
      short: "Pending",
      val: Number(kpis.pendingEarnings || 0),
      gradFrom: "#FCD34D",
      gradTo: "#D97706",
      depthColor: "#B45309",
      dot: "bg-gradient-to-br from-amber-300 to-amber-500"
    },
    {
      id: "paid",
      label: "Paid Out",
      short: "Paid Out",
      val: Number(kpis.paidOutEarnings || 0),
      gradFrom: "#38BDF8",
      gradTo: "#0284C7",
      depthColor: "#0369A1",
      dot: "bg-gradient-to-br from-sky-400 to-sky-600"
    }
  ];
  const earningsTotal = earningsSlices.reduce((sum, s) => sum + s.val, 0);

  const quickActions = [
    { label: "My Services", href: "/provider/services", Icon: Wrench, desc: "Offerings & pricing", badge: 0 },
    { label: "My Schedule", href: "/provider/schedule", Icon: Calendar, desc: "Availability slots", badge: 0 },
    {
      label: "Bookings",
      href: "/provider/bookings",
      Icon: Briefcase,
      desc: "Requests & active jobs",
      badge: kpis.pendingRequests ?? 0
    },
    { label: "Earnings", href: "/provider/earnings", Icon: Wallet, desc: "Income & commissions", badge: 0 },
    {
      label: "Payouts",
      href: "/provider/payouts",
      Icon: CreditCard,
      desc: "Withdrawals & history",
      badge: kpis.pendingPayoutsCount ?? 0
    },
    { label: "Profile", href: "/provider/profile", Icon: UserCheck, desc: "Account & verification", badge: 0 }
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-[#64748B] mb-1">
            <span>Provider Portal</span>
            <span>/</span>
            <span className="text-[#0F172A]">Dashboard</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A]">
            Provider <span className="text-[#F97316]">Dashboard</span>
          </h1>
          <p className="text-sm text-[#64748B] mt-1">
            Live overview of your bookings, services, earnings, payouts, and customer reviews.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => loadDashboard({ silent: false, forceRefresh: true })}
            disabled={loading || refreshing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-[#FFF7ED] border border-[#E2E8F0] text-sm font-semibold text-[#0F172A] transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing || loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Provider Identity Strip */}
      {data && (
        <div className="bg-gradient-to-r from-white via-white to-[#FFF7ED]/60 border border-[#E2E8F0] rounded-2xl px-5 py-4 shadow-[0_4px_18px_-4px_rgba(15,23,42,0.07)] flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="relative shrink-0">
              {profile.profileImage && !avatarFailed ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={assetUrl(profile.profileImage)}
                  alt={profile.displayName || "Provider"}
                  onError={() => setAvatarFailedSrc(profile.profileImage)}
                  className="h-12 w-12 rounded-2xl object-cover border border-[#E2E8F0] shadow-sm"
                />
              ) : (
                <div
                  aria-label={profile.displayName || "Provider"}
                  className="h-12 w-12 rounded-2xl bg-gradient-to-br from-[#FFF7ED] to-[#FFEDD5] border border-[#FED7AA] text-[#EA580C] font-bold text-base tracking-wide flex items-center justify-center shadow-sm"
                >
                  {avatarInitials}
                </div>
              )}
              {profile.verificationStatus === "Verified" && (
                <span
                  title="Verified Provider"
                  className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-emerald-500 ring-2 ring-white flex items-center justify-center"
                >
                  <CheckCircle2 className="w-3 h-3 text-white" />
                </span>
              )}
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-base font-bold text-[#0F172A] capitalize truncate">
                  {profile.displayName || "Service Provider"}
                </p>
                <span
                  title="Auto-syncing live data every 30s"
                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-semibold text-emerald-700 shrink-0"
                >
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                  </span>
                  Live
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-[#64748B] mt-0.5">
                <span className="font-medium">
                  {profile.providerType === "Business" ? "Business Provider" : "Individual Provider"}
                </span>
                {profile.city && (
                  <span className="inline-flex items-center gap-1">
                    <span className="text-[#CBD5E1]">•</span>
                    <MapPin className="w-3.5 h-3.5 text-[#F97316]" />
                    <span>{profile.city}</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 shrink-0 pt-3 md:pt-0 border-t md:border-t-0 border-[#F1F5F9]">
            <div className="flex flex-col items-start gap-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">Account</span>
              <StatusBadge value={profile.accountStatus} />
            </div>
            <div className="hidden sm:block h-8 w-px bg-[#E2E8F0]" />
            <div className="flex flex-col items-start gap-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">Verification</span>
              <StatusBadge value={profile.verificationStatus} />
            </div>
            <div className="hidden sm:block h-8 w-px bg-[#E2E8F0]" />
            <Link
              href="/provider/profile"
              className="px-4 py-2 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] text-xs font-semibold text-[#F97316] hover:bg-[#F97316] hover:text-white transition-colors"
            >
              Manage Profile →
            </Link>
          </div>
        </div>
      )}

      {/* Account Status Warning Banner */}
      {hasAccountIssue && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 mt-0.5 shrink-0 text-rose-600" />
            <div className="text-sm">
              <p className="font-semibold text-[#0F172A]">
                Your provider account is currently {accountStatus}
              </p>
              <p className="text-xs text-rose-700 mt-0.5">
                {accountStatus === "Suspended"
                  ? "Your account is temporarily suspended from receiving new bookings."
                  : accountStatus === "Restricted"
                    ? "Your account has active marketplace restrictions. Check your profile for details."
                    : "Your account is inactive. Update your profile or contact support."}
              </p>
            </div>
          </div>
          <Link
            href="/provider/profile"
            className="px-3.5 py-1.5 rounded-xl bg-white border border-rose-200 text-xs font-semibold text-rose-700 hover:bg-rose-100 shrink-0"
          >
            View Account Status
          </Link>
        </div>
      )}

      {/* Onboarding & Verification Banner */}
      {(needsProfileCompletion || needsVerification) && (
        <div
          className={`rounded-2xl border px-4 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
            verificationStatus === "Rejected"
              ? "bg-rose-50 border-rose-200"
              : "bg-[#FFF7ED] border-[#FED7AA]"
          }`}
        >
          <div className="flex items-start gap-3">
            <ShieldAlert
              className={`w-5 h-5 mt-0.5 shrink-0 ${
                verificationStatus === "Rejected" ? "text-rose-600" : "text-[#EA580C]"
              }`}
            />
            <div className="text-sm">
              <p className="font-semibold text-[#0F172A]">
                {verificationStatus === "Rejected"
                  ? "Verification was rejected — action required"
                  : needsProfileCompletion
                    ? "Complete your provider profile to start receiving bookings"
                    : verificationStatus === "Not Submitted"
                      ? "Submit your verification documents to unlock full marketplace visibility"
                      : `Verification status: ${verificationStatus}`}
              </p>
              {profile.verificationRejectionReason && (
                <p className="text-xs text-rose-700 mt-0.5">Reason: {profile.verificationRejectionReason}</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {needsProfileCompletion && (
              <Link
                href="/provider/profile/edit"
                className="px-3.5 py-1.5 rounded-xl bg-white border border-[#E2E8F0] text-xs font-semibold text-[#0F172A] hover:border-[#F97316]"
              >
                Complete Profile
              </Link>
            )}
            <Link
              href="/provider/profile/verification"
              className="px-3.5 py-1.5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-semibold"
            >
              Manage Verification
            </Link>
          </div>
        </div>
      )}

      {/* Inline Error Banner (when cached data is already visible) */}
      {error && data && (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
          <p className="text-sm text-rose-700 font-medium">{error}</p>
          <button
            type="button"
            onClick={() => loadDashboard({ silent: false, forceRefresh: true })}
            className="text-xs font-semibold text-rose-700 underline cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Loading Skeleton / Initial Load Error / Dashboard */}
      {loading && !data ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-32 bg-white border border-[#E2E8F0] rounded-2xl p-5 animate-pulse" />
          ))}
        </div>
      ) : !data && error ? (
        <div className="bg-white border border-rose-200 rounded-2xl p-8 text-center shadow-sm">
          <AlertTriangle className="w-8 h-8 text-rose-600 mx-auto mb-3" />
          <h2 className="text-base font-bold text-[#0F172A]">Unable to load your dashboard</h2>
          <p className="text-sm text-[#64748B] mt-1">{error}</p>
          <button
            type="button"
            onClick={() => loadDashboard({ silent: false, forceRefresh: true })}
            className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            Retry
          </button>
        </div>
      ) : (
        <>
          {/* 6 KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {statCards.map((card) => {
              const IconComp = card.Icon;
              return (
                <Link
                  key={card.label}
                  href={card.href}
                  className="block group h-full"
                >
                  <div className="relative h-full overflow-hidden bg-gradient-to-b from-white via-white to-[#F8FAFC] border border-[#E2E8F0] border-b-[3px] border-b-[#CBD5E1]/90 rounded-2xl p-5 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.12),0_2px_4px_-1px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.95)] group-hover:-translate-y-1 group-hover:border-[#FED7AA] group-hover:border-b-[#F97316]/60 group-hover:shadow-[0_16px_30px_-8px_rgba(15,23,42,0.16),0_4px_10px_-2px_rgba(249,115,22,0.12)] group-active:translate-y-0 transition-all duration-200 flex flex-col justify-between">
                    <span className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${card.topBar}`} />
                    <div className="flex items-start justify-between gap-3 pt-1">
                      <div>
                        <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                          {card.label}
                        </span>
                        <div className="mt-2 flex items-baseline gap-1.5 tabular-nums">
                          <p
                            className={`text-2xl sm:text-[28px] font-extrabold tracking-tight leading-none ${
                              card.mutedValue ? "text-[#94A3B8]" : "text-[#0F172A]"
                            }`}
                          >
                            {card.value}
                          </p>
                          {card.subValue && (
                            <span className="text-sm font-semibold text-[#94A3B8]">{card.subValue}</span>
                          )}
                        </div>
                      </div>
                      <span
                        className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 shadow-[0_4px_10px_-2px_rgba(15,23,42,0.10),inset_0_1px_0_rgba(255,255,255,0.85)] group-hover:scale-105 transition-transform duration-200 ${card.accent}`}
                      >
                        <IconComp className="w-5 h-5" />
                      </span>
                    </div>

                    <div className="mt-4 pt-3 border-t border-[#F1F5F9] flex items-center justify-between gap-2 text-xs">
                      <span className="text-[#64748B] font-medium truncate">{card.note}</span>
                      <span className="inline-flex items-center gap-1 font-semibold text-[#94A3B8] group-hover:text-[#F97316] transition-colors shrink-0">
                        View
                        <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>

          {/* Middle Row: Booking Activity Trend + Earnings & Attention */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Booking Activity Trend Chart */}
            <div className="lg:col-span-7 bg-gradient-to-b from-white via-white to-[#F8FAFC] border border-[#E2E8F0] border-b-[3px] border-b-[#CBD5E1]/90 rounded-2xl p-5 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.10),inset_0_1px_0_rgba(255,255,255,0.95)] flex flex-col justify-between">
              <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
                <div>
                  <div className="flex items-center gap-2.5">
                    <h2 className="text-base font-bold text-[#0F172A]">Booking Activity Trend</h2>
                    <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[#FFF7ED] text-[#EA580C] border border-[#FED7AA] tabular-nums">
                      {trendStats.total} {trendStats.total === 1 ? "booking" : "bookings"}
                    </span>
                  </div>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    Bookings received over the{" "}
                    {(TREND_PERIODS.find((p) => p.value === trendPeriod) || TREND_PERIODS[1]).label}
                  </p>
                </div>

                <div
                  role="group"
                  aria-label="Trend window"
                  className="inline-flex items-center rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-0.5"
                >
                  {TREND_PERIODS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setTrendPeriod(opt.value)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                        trendPeriod === opt.value
                          ? "bg-[#F97316] text-white shadow-xs"
                          : "text-[#64748B] hover:text-[#0F172A]"
                      }`}
                    >
                      {opt.short}
                    </button>
                  ))}
                </div>
              </div>

              {bookingTrend.length === 0 ? (
                <div className="h-48 flex flex-col items-center justify-center rounded-xl bg-[#F8FAFC] border border-dashed border-[#E2E8F0] text-center px-4">
                  <Calendar className="w-6 h-6 text-[#94A3B8] mb-2" />
                  <p className="text-sm font-semibold text-[#0F172A]">
                    No booking activity in the{" "}
                    {(TREND_PERIODS.find((p) => p.value === trendPeriod) || TREND_PERIODS[1]).label}
                  </p>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    Try switching to a wider window or ensure your schedule is open.
                  </p>
                </div>
              ) : (
                (() => {
                  const w = 640;
                  const h = 190;
                  const pl = 40;
                  const pr = 26;
                  const pt = 28;
                  const pb = 28;
                  const pw = w - pl - pr;
                  const ph = h - pt - pb;
                  const yTicks = Array.from(new Set([0, Math.ceil(trendStats.maxV / 2), trendStats.maxV]));
                  const pts = bookingTrend.map((t, i) => ({
                    label: t.label,
                    value: Number(t.value || 0),
                    x:
                      bookingTrend.length === 1
                        ? pl + pw / 2
                        : pl + (i / (bookingTrend.length - 1)) * pw,
                    y: pt + ph - (Number(t.value || 0) / trendStats.maxV) * ph
                  }));
                  const linePath = pts
                    .map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
                    .join(" ");
                  const areaPath =
                    pts.length > 1
                      ? `${linePath} L${pts[pts.length - 1].x.toFixed(1)},${pt + ph} L${pts[0].x.toFixed(1)},${pt + ph} Z`
                      : "";
                  const activePt = hoveredPointIdx !== null ? pts[hoveredPointIdx] : null;

                  return (
                    <div>
                      <svg
                        viewBox={`0 0 ${w} ${h}`}
                        className="w-full h-48 overflow-visible"
                        onMouseLeave={() => setHoveredPointIdx(null)}
                      >
                        <defs>
                          <linearGradient id="providerTrendGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#F97316" stopOpacity="0.26" />
                            <stop offset="100%" stopColor="#F97316" stopOpacity="0.02" />
                          </linearGradient>
                        </defs>

                        {/* Horizontal dashed gridlines & Y-axis ticks */}
                        {yTicks.map((tickVal, idx) => {
                          const yPos = pt + ph - (tickVal / trendStats.maxV) * ph;
                          return (
                            <g key={idx}>
                              <line
                                x1={pl}
                                y1={yPos}
                                x2={w - pr}
                                y2={yPos}
                                stroke={tickVal === 0 ? "#E2E8F0" : "#F1F5F9"}
                                strokeWidth="1"
                                strokeDasharray={tickVal === 0 ? undefined : "4 4"}
                              />
                              <text
                                x={pl - 10}
                                y={yPos + 3.5}
                                textAnchor="end"
                                fontSize="10"
                                fontWeight="600"
                                fill="#94A3B8"
                              >
                                {tickVal}
                              </text>
                            </g>
                          );
                        })}

                        {areaPath && <path d={areaPath} fill="url(#providerTrendGrad)" />}
                        {pts.length > 1 && (
                          <path
                            d={linePath}
                            fill="none"
                            stroke="#F97316"
                            strokeWidth="2.75"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        )}

                        {/* Hover vertical guide line */}
                        {activePt && (
                          <line
                            x1={activePt.x}
                            y1={pt}
                            x2={activePt.x}
                            y2={pt + ph}
                            stroke="#FDBA74"
                            strokeWidth="1.25"
                            strokeDasharray="3 3"
                          />
                        )}

                        {pts.map((p, idx) => {
                          const isHovered = hoveredPointIdx === idx;
                          const showLabel =
                            pts.length <= 12 || idx % Math.ceil(pts.length / 8) === 0 || idx === pts.length - 1;
                          return (
                            <g
                              key={idx}
                              className="cursor-pointer"
                              onMouseEnter={() => setHoveredPointIdx(idx)}
                            >
                              {/* Invisible generous hit area for smooth hover */}
                              <circle cx={p.x} cy={p.y} r="14" fill="transparent" />
                              {isHovered && (
                                <circle cx={p.x} cy={p.y} r="8" fill="#F97316" fillOpacity="0.18" />
                              )}
                              <circle
                                cx={p.x}
                                cy={p.y}
                                r={isHovered ? "5" : "4"}
                                fill="#FFFFFF"
                                stroke="#F97316"
                                strokeWidth="2.5"
                              />
                              {showLabel && (
                                <>
                                  {!isHovered && (
                                    <text
                                      x={p.x}
                                      y={p.y - 9}
                                      textAnchor="middle"
                                      fontSize="10"
                                      fontWeight="700"
                                      fill="#0F172A"
                                    >
                                      {p.value}
                                    </text>
                                  )}
                                  <text
                                    x={p.x}
                                    y={h - 6}
                                    textAnchor="middle"
                                    fontSize="10"
                                    fontWeight={isHovered ? "700" : "500"}
                                    fill={isHovered ? "#0F172A" : "#64748B"}
                                  >
                                    {p.label}
                                  </text>
                                </>
                              )}
                            </g>
                          );
                        })}

                        {/* Interactive dark tooltip on hovered point */}
                        {activePt && (() => {
                          const tipW = 104;
                          const tipH = 24;
                          const tipX = Math.min(Math.max(activePt.x - tipW / 2, pl), w - pr - tipW);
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
                                {activePt.label}: {activePt.value} {activePt.value === 1 ? "job" : "jobs"}
                              </text>
                            </g>
                          );
                        })()}
                      </svg>

                      {/* Balanced 3-column summary footer */}
                      <div className="mt-3 pt-3 border-t border-[#F1F5F9] grid grid-cols-3 gap-2 text-xs">
                        <div>
                          <span className="text-[#94A3B8] block text-[10px] uppercase tracking-wider font-semibold">
                            Active {trendPeriod === "90d" || trendPeriod === "1y" ? "Months" : "Days"}
                          </span>
                          <strong className="text-[#0F172A] text-sm tabular-nums">{bookingTrend.length}</strong>
                        </div>
                        <div className="text-center">
                          <span className="text-[#94A3B8] block text-[10px] uppercase tracking-wider font-semibold">
                            Avg / Point
                          </span>
                          <strong className="text-[#0F172A] text-sm tabular-nums">{trendStats.avg}</strong>
                        </div>
                        <div className="text-right">
                          <span className="text-[#94A3B8] block text-[10px] uppercase tracking-wider font-semibold">
                            Peak Activity
                          </span>
                          <strong className="text-[#0F172A] text-sm tabular-nums">
                            {trendStats.peakLabel} ({trendStats.peakValue})
                          </strong>
                        </div>
                      </div>
                    </div>
                  );
                })()
              )}
            </div>

            {/* Earnings & Needs Attention */}
            <div className="lg:col-span-5 bg-gradient-to-b from-white via-white to-[#F8FAFC] border border-[#E2E8F0] border-b-[3px] border-b-[#CBD5E1]/90 rounded-2xl p-5 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.10),inset_0_1px_0_rgba(255,255,255,0.95)] flex flex-col justify-between space-y-5">
              <div>
                <div className="flex items-start justify-between gap-3 mb-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-bold text-[#0F172A]">Earnings &amp; Payouts</h2>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 tabular-nums">
                        {formatLKR(kpis.totalEarnings ?? 0)}
                      </span>
                    </div>
                    <p className="text-xs text-[#64748B] mt-0.5">Net earnings breakdown &amp; withdrawals</p>
                  </div>
                  <Link
                    href="/provider/earnings"
                    className="px-3 py-1.5 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] text-xs font-semibold text-[#F97316] hover:bg-[#F97316] hover:text-white transition-colors shrink-0"
                  >
                    Details →
                  </Link>
                </div>

                {(() => {
                  const r = 52;
                  const cx = 72;
                  const cy = 72;
                  const circ = 2 * Math.PI * r;
                  const nonZeroCount = earningsSlices.filter((s) => s.val > 0).length;
                  const gap = nonZeroCount > 1 ? 3 : 0;
                  const computed = earningsSlices.reduce(
                    (acc, s) => {
                      const ratio = earningsTotal > 0 ? s.val / earningsTotal : 0;
                      const pct = Math.max(0, Math.min(Math.round(ratio * 100), 100));
                      const segLen = ratio * circ;
                      const visibleLen = segLen > 0 ? Math.max(segLen - gap, 2) : 0;
                      acc.items.push({ ...s, pct, visibleLen, offset: -acc.cursor });
                      acc.cursor += segLen;
                      return acc;
                    },
                    { items: [], cursor: 0 }
                  ).items;

                  const activeSlice =
                    hoveredEarningIdx !== null && computed[hoveredEarningIdx] ? computed[hoveredEarningIdx] : null;

                  return (
                    <div
                      className="flex flex-col sm:flex-row items-center gap-4"
                      onMouseLeave={() => setHoveredEarningIdx(null)}
                    >
                      {/* 3D Tactile SVG Donut Chart */}
                      <div className="relative w-36 h-36 shrink-0 flex items-center justify-center">
                        <svg
                          viewBox="0 0 144 150"
                          className="w-full h-full overflow-visible drop-shadow-[0_10px_14px_rgba(15,23,42,0.16)]"
                        >
                          <defs>
                            {earningsSlices.map((s) => (
                              <linearGradient
                                key={s.id}
                                id={`earnGrad-${s.id}`}
                                x1="0%"
                                y1="0%"
                                x2="100%"
                                y2="100%"
                              >
                                <stop offset="0%" stopColor={s.gradFrom} />
                                <stop offset="100%" stopColor={s.gradTo} />
                              </linearGradient>
                            ))}
                            <linearGradient id="earnSheen" x1="0%" y1="0%" x2="0%" y2="100%">
                              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.45" />
                              <stop offset="55%" stopColor="#FFFFFF" stopOpacity="0" />
                            </linearGradient>
                          </defs>

                          {/* 3D Extruded Base Track */}
                          <circle cx={cx} cy={cy + 5} r={r} fill="none" stroke="#CBD5E1" strokeWidth="18" />

                          {/* 3D Extruded Slice Walls */}
                          {earningsTotal > 0 &&
                            computed.map((slice, idx) => {
                              if (slice.visibleLen <= 0) return null;
                              const isHovered = hoveredEarningIdx === idx;
                              const isDimmed = hoveredEarningIdx !== null && !isHovered;
                              return (
                                <circle
                                  key={`${slice.id}-depth`}
                                  cx={cx}
                                  cy={cy + 5}
                                  r={r}
                                  fill="none"
                                  stroke={slice.depthColor}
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

                          {/* Top Surface Base Track */}
                          <circle cx={cx} cy={cy} r={r} fill="none" stroke="#F1F5F9" strokeWidth="18" />

                          {/* Top Gradient Interactive Slices */}
                          {earningsTotal > 0 &&
                            computed.map((slice, idx) => {
                              if (slice.visibleLen <= 0) return null;
                              const isHovered = hoveredEarningIdx === idx;
                              const isDimmed = hoveredEarningIdx !== null && !isHovered;
                              return (
                                <circle
                                  key={slice.id}
                                  cx={cx}
                                  cy={cy}
                                  r={r}
                                  fill="none"
                                  stroke={`url(#earnGrad-${slice.id})`}
                                  strokeWidth={isHovered ? "21" : "18"}
                                  strokeDasharray={`${slice.visibleLen} ${circ}`}
                                  strokeDashoffset={slice.offset}
                                  strokeLinecap="butt"
                                  transform={`rotate(-90 ${cx} ${cy})`}
                                  className="cursor-pointer transition-all duration-200"
                                  style={{ opacity: isDimmed ? 0.4 : 1 }}
                                  onMouseEnter={() => setHoveredEarningIdx(idx)}
                                />
                              );
                            })}

                          {/* Top Specular Highlight Rim */}
                          {earningsTotal > 0 && (
                            <circle
                              cx={cx}
                              cy={cy}
                              r={r + 5}
                              fill="none"
                              stroke="url(#earnSheen)"
                              strokeWidth="3"
                              className="pointer-events-none"
                            />
                          )}
                        </svg>

                        {/* Recessed 3D Inner Center Disc */}
                        <div className="absolute w-[78px] h-[78px] -translate-y-0.5 rounded-full bg-gradient-to-b from-[#F8FAFC] to-white border border-white shadow-[inset_0_2px_6px_rgba(15,23,42,0.08)] flex flex-col items-center justify-center text-center pointer-events-none px-1.5">
                          {activeSlice ? (
                            <>
                              <span className="text-[9px] font-semibold uppercase tracking-wider text-[#64748B] leading-none">
                                {activeSlice.short}
                              </span>
                              <span className="text-sm font-extrabold text-[#0F172A] tabular-nums leading-tight mt-0.5">
                                {activeSlice.pct}%
                              </span>
                              <span className="text-[9px] font-semibold text-[#64748B] tabular-nums leading-none mt-0.5">
                                {formatLKR(activeSlice.val)}
                              </span>
                            </>
                          ) : (
                            <>
                              <span className="text-[9px] font-semibold uppercase tracking-wider text-[#94A3B8] leading-none">
                                {earningsTotal > 0 ? "Total Net" : "No Earnings"}
                              </span>
                              <span className="text-[11px] font-extrabold text-[#0F172A] tabular-nums leading-tight mt-1">
                                {formatLKR(earningsTotal)}
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Interactive Breakdown Legend */}
                      <div className="flex-1 w-full space-y-2">
                        {computed.map((slice, idx) => {
                          const isHovered = hoveredEarningIdx === idx;
                          return (
                            <div
                              key={slice.label}
                              onMouseEnter={() => setHoveredEarningIdx(idx)}
                              className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border transition-all cursor-default text-xs ${
                                isHovered
                                  ? "bg-[#F8FAFC] border-[#CBD5E1] shadow-xs"
                                  : "bg-transparent border-transparent hover:bg-[#F8FAFC]"
                              }`}
                            >
                              <span className="inline-flex items-center gap-2 text-[#475569] font-medium min-w-0">
                                <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${slice.dot}`} />
                                <span className="truncate">{slice.label}</span>
                              </span>
                              <span className="inline-flex items-center gap-1.5 font-bold text-[#0F172A] tabular-nums shrink-0">
                                <span>{formatLKR(slice.val)}</span>
                                <span className="text-[11px] font-semibold text-[#64748B] bg-[#F1F5F9] px-1.5 py-0.5 rounded-md">
                                  {slice.pct}%
                                </span>
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}
              </div>

              <div className="border-t border-[#F1F5F9] pt-4 space-y-2.5">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">Needs Attention</p>
                <Link
                  href="/provider/payouts"
                  className="group flex items-center justify-between p-3 rounded-xl bg-white hover:bg-[#FFF7ED]/70 border border-[#E2E8F0] hover:border-[#FED7AA] shadow-xs transition-all text-xs"
                >
                  <span className="flex items-center gap-2.5 font-semibold text-[#0F172A]">
                    <span className="w-7 h-7 rounded-lg bg-[#FFF7ED] border border-[#FED7AA] text-[#EA580C] flex items-center justify-center shrink-0">
                      <CreditCard className="w-3.5 h-3.5" />
                    </span>
                    <span>Pending Payouts ({kpis.pendingPayoutsCount ?? 0})</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-bold text-[#0F172A] tabular-nums">
                    {formatLKR(kpis.pendingPayoutsAmount ?? 0)}
                    <ArrowRight className="w-3.5 h-3.5 text-[#94A3B8] group-hover:text-[#F97316] group-hover:translate-x-0.5 transition-all" />
                  </span>
                </Link>
                <Link
                  href="/provider/disputes"
                  className="group flex items-center justify-between p-3 rounded-xl bg-white hover:bg-rose-50/70 border border-[#E2E8F0] hover:border-rose-200 shadow-xs transition-all text-xs"
                >
                  <span className="flex items-center gap-2.5 font-semibold text-[#0F172A]">
                    <span
                      className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 ${
                        (kpis.openDisputes || 0) > 0
                          ? "bg-rose-50 border-rose-200 text-rose-600"
                          : "bg-slate-50 border-[#E2E8F0] text-[#64748B]"
                      }`}
                    >
                      <AlertTriangle className="w-3.5 h-3.5" />
                    </span>
                    <span>Open Disputes</span>
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 font-bold tabular-nums ${
                      (kpis.openDisputes || 0) > 0 ? "text-rose-600" : "text-[#0F172A]"
                    }`}
                  >
                    {kpis.openDisputes ?? 0}
                    <ArrowRight className="w-3.5 h-3.5 text-[#94A3B8] group-hover:text-rose-600 group-hover:translate-x-0.5 transition-all" />
                  </span>
                </Link>
              </div>
            </div>
          </div>

          {/* Bottom Row: Recent Bookings + Reviews & Quick Actions */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Recent & Active Bookings */}
            <div className="lg:col-span-7 bg-gradient-to-b from-white via-white to-[#F8FAFC] border border-[#E2E8F0] border-b-[3px] border-b-[#CBD5E1]/90 rounded-2xl p-5 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.10),inset_0_1px_0_rgba(255,255,255,0.95)] flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-3 mb-4">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-base font-bold text-[#0F172A]">Recent &amp; Active Bookings</h2>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-[#475569] border border-[#E2E8F0] tabular-nums">
                        {kpis.totalBookings ?? recentBookings.length} total
                      </span>
                    </div>
                    <p className="text-xs text-[#64748B] mt-0.5">
                      Active &amp; latest customer jobs assigned to your account
                    </p>
                  </div>
                  <Link
                    href="/provider/bookings"
                    className="px-3 py-1.5 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] text-xs font-semibold text-[#F97316] hover:bg-[#F97316] hover:text-white transition-colors shrink-0"
                  >
                    View all →
                  </Link>
                </div>

                {recentBookings.length === 0 ? (
                  <div className="py-10 text-center rounded-xl bg-[#F8FAFC] border border-dashed border-[#E2E8F0]">
                    <Briefcase className="w-6 h-6 text-[#94A3B8] mx-auto mb-2" />
                    <p className="text-sm font-semibold text-[#0F172A]">No bookings yet</p>
                    <p className="text-xs text-[#64748B] mt-1">
                      Make sure your services are published and your schedule is open.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto -mx-2 px-2">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-[#F8FAFC] border-y border-[#E2E8F0] text-left text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                          <th className="py-2.5 px-3 rounded-l-lg">Booking</th>
                          <th className="py-2.5 px-3">Schedule / City</th>
                          <th className="py-2.5 px-3 text-right">Amount</th>
                          <th className="py-2.5 px-3 text-right rounded-r-lg">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {recentBookings.map((b) => (
                          <tr
                            key={b._id}
                            className="group border-b border-[#F1F5F9] last:border-none hover:bg-[#FFF7ED]/60 transition-colors"
                          >
                            <td className="py-3 px-3">
                              <Link
                                href={`/provider/bookings/${b._id}`}
                                className="inline-flex items-center gap-1 font-semibold text-[#0F172A] group-hover:text-[#F97316] transition-colors"
                              >
                                <span>{b.service_name}</span>
                                <ArrowRight className="w-3 h-3 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all text-[#F97316] shrink-0" />
                              </Link>
                              <div className="text-xs text-[#64748B] mt-0.5">
                                <span className="font-mono text-[11px] text-[#475569]">{b.booking_reference}</span>
                                {" • "}
                                {b.customer_name}
                              </div>
                            </td>
                            <td className="py-3 px-3 text-xs text-[#64748B] whitespace-nowrap">
                              <div className="text-[#0F172A] font-medium tabular-nums">
                                {b.scheduled_start ? formatDateTime(b.scheduled_start) : formatDate(b.created_at)}
                              </div>
                              {b.city && <div className="capitalize text-[#64748B]">{b.city}</div>}
                            </td>
                            <td className="py-3 px-3 text-right font-bold text-[#0F172A] tabular-nums whitespace-nowrap">
                              {formatLKR(b.total_amount)}
                            </td>
                            <td className="py-3 px-3 text-right whitespace-nowrap">
                              <BookingStatusBadge status={b.booking_status} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {recentBookings.length > 0 && (
                <div className="mt-4 pt-3 border-t border-[#F1F5F9] flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
                  <span className="tabular-nums">
                    Showing <strong className="text-[#0F172A]">{recentBookings.length}</strong> of{" "}
                    <strong className="text-[#0F172A]">{kpis.totalBookings ?? recentBookings.length}</strong> bookings
                  </span>
                  <div className="flex items-center gap-3 tabular-nums">
                    <span>
                      <strong className="text-sky-600">{kpis.activeJobs ?? 0}</strong> Active
                    </span>
                    <span className="text-[#CBD5E1]">•</span>
                    <span>
                      <strong className="text-[#EA580C]">{kpis.pendingRequests ?? 0}</strong> Pending
                    </span>
                    <span className="text-[#CBD5E1]">•</span>
                    <span>
                      <strong className="text-emerald-600">{kpis.completedJobs ?? 0}</strong> Completed
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Recent Reviews & Quick Actions */}
            <div className="lg:col-span-5 flex flex-col gap-5">
              <div className="flex-1 flex flex-col justify-between bg-gradient-to-b from-white via-white to-[#F8FAFC] border border-[#E2E8F0] border-b-[3px] border-b-[#CBD5E1]/90 rounded-2xl p-5 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.10),inset_0_1px_0_rgba(255,255,255,0.95)]">
                <div className="flex items-start justify-between gap-3 mb-4">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-base font-bold text-[#0F172A]">Recent Reviews</h2>
                      {(kpis.totalReviews ?? 0) > 0 && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 tabular-nums">
                          <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                          {Number(kpis.averageRating || 0).toFixed(1)} ({kpis.totalReviews})
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#64748B] mt-0.5">Latest verified customer feedback</p>
                  </div>
                  <Link
                    href="/provider/reviews"
                    className="px-3 py-1.5 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] text-xs font-semibold text-[#F97316] hover:bg-[#F97316] hover:text-white transition-colors shrink-0"
                  >
                    All reviews →
                  </Link>
                </div>
                {recentReviews.length === 0 ? (
                  <div className="py-7 px-4 text-center rounded-xl bg-[#F8FAFC] border border-dashed border-[#E2E8F0]">
                    <Star className="w-5 h-5 text-[#94A3B8] mx-auto mb-1.5" />
                    <p className="text-xs font-semibold text-[#0F172A]">No customer reviews yet</p>
                    <p className="text-[11px] text-[#64748B] mt-0.5">
                      Completed bookings will display customer feedback here.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {recentReviews.map((rev) => (
                      <div
                        key={rev._id}
                        className="p-3.5 rounded-xl bg-white border border-[#E2E8F0] hover:border-amber-200 hover:bg-amber-50/20 shadow-xs transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-[#0F172A] truncate">{rev.service_name}</span>
                          <span className="inline-flex items-center gap-1 font-bold text-amber-700 bg-amber-50 border border-amber-200/80 px-2 py-0.5 rounded-full tabular-nums shrink-0">
                            <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                            {Number(rev.rating_value || 0)}/5
                          </span>
                        </div>
                        {rev.review_text ? (
                          <p className="text-xs text-[#475569] mt-1.5 line-clamp-2 leading-relaxed">
                            &ldquo;{rev.review_text}&rdquo;
                          </p>
                        ) : (
                          <p className="text-xs italic text-[#94A3B8] mt-1.5">No written comment provided.</p>
                        )}
                        {rev.submitted_at && (
                          <p className="text-[11px] text-[#94A3B8] mt-2 tabular-nums">
                            {formatDate(rev.submitted_at)}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex-1 flex flex-col justify-between bg-gradient-to-b from-white via-white to-[#F8FAFC] border border-[#E2E8F0] border-b-[3px] border-b-[#CBD5E1]/90 rounded-2xl p-5 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.10),inset_0_1px_0_rgba(255,255,255,0.95)]">
                <div className="mb-4">
                  <h2 className="text-base font-bold text-[#0F172A]">Quick Actions</h2>
                  <p className="text-xs text-[#64748B] mt-0.5">Jump directly to key workspace tools</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {quickActions.map((act) => {
                    const ActIcon = act.Icon;
                    return (
                      <Link
                        key={act.href}
                        href={act.href}
                        className="group p-3 rounded-xl bg-white border border-[#E2E8F0] hover:border-[#FED7AA] hover:bg-[#FFF7ED]/60 shadow-xs transition-all flex items-center gap-2.5"
                      >
                        <span className="w-8 h-8 rounded-lg bg-[#FFF7ED] border border-[#FED7AA]/70 text-[#EA580C] group-hover:bg-[#F97316] group-hover:text-white group-hover:border-[#F97316] transition-colors flex items-center justify-center shrink-0">
                          <ActIcon className="w-4 h-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <p className="text-xs font-bold text-[#0F172A] group-hover:text-[#F97316] transition-colors truncate">
                              {act.label}
                            </p>
                            {act.badge > 0 && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[#FFF7ED] text-[#EA580C] border border-[#FED7AA] tabular-nums shrink-0 leading-none">
                                {act.badge}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#64748B] truncate">{act.desc}</p>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-[#CBD5E1] group-hover:text-[#F97316] group-hover:translate-x-0.5 transition-all shrink-0" />
                      </Link>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
