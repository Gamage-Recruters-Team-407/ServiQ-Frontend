"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Wrench,
  Plus,
  Search,
  Pencil,
  Trash2,
  CheckCircle2,
  Clock,
  PauseCircle,
  AlertTriangle
} from "lucide-react";
import { serviceService } from "@/services/serviceService";
import ServiceStatusBadge from "@/components/services/ServiceStatusBadge";
import { SERVICE_STATUSES } from "@/utils/constants";

function formatMoney(price) {
  if (!price || price.amount === undefined) return "—";
  return `${price.currency || "LKR"} ${Number(price.amount).toLocaleString("en-LK")}`;
}

export default function ProviderServicesPage() {
  const [services, setServices] = useState([]);
  const [eligibility, setEligibility] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [busyId, setBusyId] = useState(null);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 4000);
  };

  useEffect(() => {
    let active = true;
    serviceService
      .getMyServices({ limit: 100 })
      .then((res) => {
        if (!active) return;
        setServices(Array.isArray(res?.data) ? res.data : []);
        setEligibility(res?.provider_eligibility || null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || "Failed to load your service offerings.");
        setServices([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const stats = useMemo(() => {
    let active = 0;
    let unavailable = 0;
    let inactiveOrArchived = 0;
    services.forEach((s) => {
      if (s.status === SERVICE_STATUSES.ACTIVE) active += 1;
      else if (s.status === SERVICE_STATUSES.TEMPORARILY_UNAVAILABLE) unavailable += 1;
      else inactiveOrArchived += 1;
    });
    return { total: services.length, active, unavailable, inactiveOrArchived };
  }, [services]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return services.filter((s) => {
      if (statusFilter !== "All" && s.status !== statusFilter) return false;
      if (q) {
        const hay = `${s.name} ${s.description || ""} ${s.category?.name || ""} ${s.coverage?.coverage_area || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [services, search, statusFilter]);

  const handleStatusChange = async (svc, newStatus) => {
    if (newStatus === svc.status) return;
    setBusyId(svc.id);
    setError("");
    try {
      await serviceService.updateServiceStatus(svc.id, newStatus);
      setServices((prev) =>
        prev.map((item) => (item.id === svc.id ? { ...item, status: newStatus } : item))
      );
      showToast(`"${svc.name}" updated to ${newStatus}.`);
    } catch (err) {
      setError(err.message || "Could not change service status.");
    } finally {
      setBusyId(null);
    }
  };

  const handleRemove = async (svc) => {
    if (
      !window.confirm(
        `Remove "${svc.name}"? If customers have booked this service before, it will be archived instead of permanently deleted.`
      )
    ) {
      return;
    }
    setBusyId(svc.id);
    setError("");
    try {
      const res = await serviceService.deleteService(svc.id);
      if (res?.data?.archived) {
        setServices((prev) =>
          prev.map((item) =>
            item.id === svc.id ? { ...item, status: SERVICE_STATUSES.ARCHIVED } : item
          )
        );
        showToast(`"${svc.name}" was archived to preserve booking history.`);
      } else {
        setServices((prev) => prev.filter((item) => item.id !== svc.id));
        showToast(`"${svc.name}" removed.`);
      }
    } catch (err) {
      setError(err.message || "Failed to remove service.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#EA580C]">
            Provider Portal &rsaquo; Service Offerings
          </p>
          <h1 className="mt-1 text-2xl font-bold text-[#0F172A]">My Services</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Manage the services you offer, pricing models, coverage areas, and availability status (SRS §9.7, §12.2–12.3).
          </p>
        </div>

        <Link
          href="/provider/services/new"
          className="inline-flex items-center gap-2 rounded-lg bg-[#F97316] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#EA580C]"
        >
          <Plus className="h-4 w-4" />
          Add Service
        </Link>
      </div>

      {/* Eligibility Notice */}
      {eligibility && !eligibility.is_eligible && (
        <div className="flex items-start gap-3 rounded-xl border border-[#FDBA74] bg-[#FFEDD5] px-4 py-3 text-sm text-[#9A3412]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            Your account status is <strong>{eligibility.account_status}</strong> and verification is{" "}
            <strong>{eligibility.verification_status}</strong>. You can draft offerings as{" "}
            <strong>Inactive</strong>, and publish them as <strong>Active</strong> once verified.{" "}
            <Link href="/provider/profile" className="font-semibold underline">
              Check Profile
            </Link>
          </div>
        </div>
      )}

      {toast && (
        <div className="rounded-xl border border-[#86EFAC] bg-[#F0FDF4] px-4 py-3 text-sm font-medium text-[#15803D]">
          {toast}
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-sm text-[#DC2626]"
        >
          {error}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 flex items-center gap-3">
          <div className="rounded-lg bg-[#FFF7ED] p-2.5 text-[#F97316]">
            <Wrench className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-[#64748B]">Total Offerings</p>
            <p className="text-xl font-bold text-[#0F172A]">{stats.total}</p>
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 flex items-center gap-3">
          <div className="rounded-lg bg-[#DCFCE7] p-2.5 text-[#15803D]">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-[#64748B]">Active</p>
            <p className="text-xl font-bold text-[#0F172A]">{stats.active}</p>
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 flex items-center gap-3">
          <div className="rounded-lg bg-[#FFEDD5] p-2.5 text-[#B45309]">
            <Clock className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-[#64748B]">Temporarily Unavailable</p>
            <p className="text-xl font-bold text-[#0F172A]">{stats.unavailable}</p>
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 flex items-center gap-3">
          <div className="rounded-lg bg-[#F1F5F9] p-2.5 text-[#64748B]">
            <PauseCircle className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-[#64748B]">Inactive / Archived</p>
            <p className="text-xl font-bold text-[#0F172A]">{stats.inactiveOrArchived}</p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search your services by name, category, or coverage area..."
              className="w-full rounded-lg border border-[#E2E8F0] bg-white py-2 pl-9 pr-3 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#F97316]"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A]"
          >
            <option value="All">All Statuses</option>
            {Object.values(SERVICE_STATUSES).map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Services Table */}
      <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#64748B]">Loading your services...</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm font-semibold text-[#0F172A]">
              {services.length === 0
                ? "You haven't listed any services yet"
                : "No services match your current filters"}
            </p>
            {services.length === 0 && (
              <Link
                href="/provider/services/new"
                className="inline-flex items-center gap-2 rounded-lg bg-[#F97316] px-4 py-2 text-xs font-semibold text-white hover:bg-[#EA580C]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Your First Service
              </Link>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                <tr>
                  <th className="px-4 py-3">Service</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Price &amp; Duration</th>
                  <th className="px-4 py-3">Coverage</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {filtered.map((svc) => {
                  const isArchived = svc.status === SERVICE_STATUSES.ARCHIVED;
                  const canActivate =
                    !eligibility || eligibility.is_eligible || svc.status === SERVICE_STATUSES.ACTIVE;
                  return (
                    <tr key={svc.id} className="hover:bg-[#FFF7ED]/50 transition">
                      <td className="px-4 py-3.5 max-w-xs">
                        <p className="font-semibold text-[#0F172A]">{svc.name}</p>
                        <p className="text-xs text-[#64748B] line-clamp-1">{svc.description}</p>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#334155]">
                        {svc.category?.name || "—"}
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <p className="font-semibold text-[#0F172A]">{formatMoney(svc.price)}</p>
                        <p className="text-[11px] text-[#64748B]">
                          {svc.price?.pricing_type || "Fixed"} · {svc.duration_minutes || 60} mins
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#475569]">
                        {svc.coverage?.coverage_area ||
                          (svc.coverage?.supported_locations || []).join(", ") ||
                          "—"}
                      </td>
                      <td className="px-4 py-3.5">
                        {isArchived ? (
                          <ServiceStatusBadge status={svc.status} />
                        ) : (
                          <select
                            aria-label={`Status for ${svc.name}`}
                            disabled={busyId === svc.id}
                            value={svc.status}
                            onChange={(e) => handleStatusChange(svc, e.target.value)}
                            className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#F97316] disabled:opacity-50"
                          >
                            <option value={SERVICE_STATUSES.ACTIVE} disabled={!canActivate}>
                              {canActivate ? "Active" : "Active (Verification required)"}
                            </option>
                            <option value={SERVICE_STATUSES.TEMPORARILY_UNAVAILABLE}>
                              Temporarily Unavailable
                            </option>
                            <option value={SERVICE_STATUSES.INACTIVE}>Inactive</option>
                            <option value={SERVICE_STATUSES.ARCHIVED}>Archived</option>
                          </select>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-end gap-2">
                          {!isArchived && (
                            <Link
                              href={`/provider/services/${svc.id}/edit`}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#334155] hover:border-[#F97316] hover:text-[#EA580C]"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              Edit
                            </Link>
                          )}
                          <button
                            type="button"
                            disabled={busyId === svc.id}
                            onClick={() => handleRemove(svc)}
                            title="Remove or archive service"
                            className="rounded-lg border border-[#E2E8F0] bg-white p-1.5 text-[#64748B] hover:border-[#FCA5A5] hover:text-[#DC2626] disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
