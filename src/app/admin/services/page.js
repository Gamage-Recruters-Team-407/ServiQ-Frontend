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
  PauseCircle,
  BookOpen
} from "lucide-react";
import { serviceService } from "@/services/serviceService";
import ServiceStatusBadge from "@/components/services/ServiceStatusBadge";
import { SERVICE_STATUSES } from "@/utils/constants";

function formatMoney(price) {
  if (!price || price.amount === undefined) return "—";
  const amount = Number(price.amount).toLocaleString("en-LK");
  return `${price.currency || "LKR"} ${amount}`;
}

export default function AdminServicesPage() {
  const [services, setServices] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [scopeFilter, setScopeFilter] = useState("All");
  const [busyId, setBusyId] = useState(null);

  const [statusModalTarget, setStatusModalTarget] = useState(null);
  const [nextStatus, setNextStatus] = useState(SERVICE_STATUSES.ACTIVE);
  const [statusReason, setStatusReason] = useState("");

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 4000);
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      serviceService.getServices({ limit: 100 }),
      serviceService.getCategories({ include_inactive: true, limit: 100 })
    ])
      .then(([svcRes, catRes]) => {
        if (!active) return;
        setServices(Array.isArray(svcRes?.data) ? svcRes.data : []);
        setCategories(Array.isArray(catRes?.data) ? catRes.data : []);
      })
      .catch((err) => {
        if (active) setError(err.message || "Failed to load marketplace services.");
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
    let inactiveOrUnavailable = 0;
    let templates = 0;
    services.forEach((s) => {
      if (s.status === SERVICE_STATUSES.ACTIVE) active += 1;
      else inactiveOrUnavailable += 1;
      if (s.is_catalog_template || !s.provider_id) templates += 1;
    });
    return { total: services.length, active, inactiveOrUnavailable, templates };
  }, [services]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return services.filter((s) => {
      if (categoryFilter !== "All" && String(s.category_id) !== String(categoryFilter)) return false;
      if (statusFilter !== "All" && s.status !== statusFilter) return false;
      if (scopeFilter === "Catalogue" && !(s.is_catalog_template || !s.provider_id)) return false;
      if (scopeFilter === "Provider" && (s.is_catalog_template || !s.provider_id)) return false;
      if (q) {
        const hay = `${s.name} ${s.description || ""} ${s.category?.name || ""} ${s.provider?.name || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [services, search, categoryFilter, statusFilter, scopeFilter]);

  const openStatusModal = (svc) => {
    setStatusModalTarget(svc);
    setNextStatus(svc.status);
    setStatusReason("");
  };

  const handleConfirmStatusChange = async (e) => {
    e.preventDefault();
    if (!statusModalTarget) return;
    setBusyId(statusModalTarget.id);
    setError("");
    try {
      await serviceService.updateServiceStatus(statusModalTarget.id, nextStatus, statusReason.trim());
      setServices((prev) =>
        prev.map((s) => (s.id === statusModalTarget.id ? { ...s, status: nextStatus } : s))
      );
      showToast(`"${statusModalTarget.name}" status updated to ${nextStatus}.`);
      setStatusModalTarget(null);
    } catch (err) {
      setError(err.message || "Failed to update service status.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (svc) => {
    if (
      !window.confirm(
        `Remove "${svc.name}"? Services with existing bookings will be archived automatically to preserve history.`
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
          prev.map((s) => (s.id === svc.id ? { ...s, status: SERVICE_STATUSES.ARCHIVED } : s))
        );
        showToast(`"${svc.name}" has historical records and was archived.`);
      } else {
        setServices((prev) => prev.filter((s) => s.id !== svc.id));
        showToast(`"${svc.name}" removed.`);
      }
    } catch (err) {
      setError(err.message || "Failed to remove service.");
    } finally {
      setBusyId(null);
    }
  };

  return (
      <div className="space-y-6 pb-14">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#EA580C]">
              Admin Console &rsaquo; Service Management
            </p>
            <h1 className="mt-1 text-2xl font-bold text-[#0F172A]">Service Catalogue &amp; Oversight</h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/admin/categories"
              className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
            >
              Manage Categories
            </Link>
            <Link
              href="/admin/services/new"
              className="inline-flex items-center gap-2 rounded-lg bg-[#F97316] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#EA580C]"
            >
              <Plus className="h-4 w-4" />
              Add Service
            </Link>
          </div>
        </div>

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
              <p className="text-xs font-medium text-[#64748B]">Total Services</p>
              <p className="text-xl font-bold text-[#0F172A]">{stats.total}</p>
            </div>
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 flex items-center gap-3">
            <div className="rounded-lg bg-[#DCFCE7] p-2.5 text-[#15803D]">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-[#64748B]">Active Services</p>
              <p className="text-xl font-bold text-[#0F172A]">{stats.active}</p>
            </div>
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 flex items-center gap-3">
            <div className="rounded-lg bg-[#F1F5F9] p-2.5 text-[#64748B]">
              <PauseCircle className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-[#64748B]">Inactive / Archived</p>
              <p className="text-xl font-bold text-[#0F172A]">{stats.inactiveOrUnavailable}</p>
            </div>
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 flex items-center gap-3">
            <div className="rounded-lg bg-[#EFF6FF] p-2.5 text-[#2563EB]">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-[#64748B]">Catalogue Templates</p>
              <p className="text-xl font-bold text-[#0F172A]">{stats.templates}</p>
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
                placeholder="Search services, categories, or providers..."
                className="w-full rounded-lg border border-[#E2E8F0] bg-white py-2 pl-9 pr-3 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#F97316]"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A]"
            >
              <option value="All">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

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

            <select
              value={scopeFilter}
              onChange={(e) => setScopeFilter(e.target.value)}
              className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A]"
            >
              <option value="All">All Types</option>
              <option value="Catalogue">Catalogue Templates</option>
              <option value="Provider">Provider Offerings</option>
            </select>
          </div>
        </div>

        {/* Services Table */}
        <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
          {loading ? (
            <div className="p-8 text-center text-sm text-[#64748B]">Loading services...</div>
          ) : filtered.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <p className="text-sm font-semibold text-[#0F172A]">No services found</p>
              <p className="text-xs text-[#64748B]">
                Add a new marketplace catalogue service or adjust your filters.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                  <tr>
                    <th className="px-4 py-3">Service</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Provider / Type</th>
                    <th className="px-4 py-3">Pricing</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {filtered.map((svc) => {
                    const isTemplate = svc.is_catalog_template || !svc.provider_id;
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
                          {isTemplate ? (
                            <span className="rounded-md bg-[#EFF6FF] px-2 py-1 font-semibold text-[#1D4ED8]">
                              Catalogue Template
                            </span>
                          ) : (
                            <div>
                              <p className="font-semibold text-[#0F172A]">
                                {svc.provider?.name || "Provider"}
                              </p>
                              <p className="text-[11px] text-[#64748B]">
                                {svc.provider?.verified ? "Verified" : "Unverified"}
                              </p>
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-xs">
                          <p className="font-semibold text-[#0F172A]">{formatMoney(svc.price)}</p>
                          <p className="text-[11px] text-[#64748B]">
                            {svc.price?.pricing_type || "Fixed"} · {svc.duration_minutes || 60}m
                          </p>
                        </td>
                        <td className="px-4 py-3.5">
                          <ServiceStatusBadge status={svc.status} />
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center justify-end gap-2">
                            <Link
                              href={`/admin/services/${svc.id}/edit`}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#334155] hover:border-[#F97316] hover:text-[#EA580C]"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              Edit
                            </Link>
                            <button
                              type="button"
                              disabled={busyId === svc.id}
                              onClick={() => openStatusModal(svc)}
                              className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#334155] hover:border-[#F97316] hover:text-[#EA580C] disabled:opacity-50"
                            >
                              Status
                            </button>
                            <button
                              type="button"
                              disabled={busyId === svc.id}
                              onClick={() => handleDelete(svc)}
                              title="Archive or remove service"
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

        {/* Admin Status Change Modal */}
        {statusModalTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
            <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xl space-y-4">
              <div>
                <h2 className="text-lg font-bold text-[#0F172A]">Update Service Status</h2>
                <p className="mt-1 text-xs text-[#64748B]">
                  {statusModalTarget.name} (currently <strong>{statusModalTarget.status}</strong>)
                </p>
              </div>

              <form onSubmit={handleConfirmStatusChange} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#0F172A]">
                    New Status
                  </label>
                  <select
                    value={nextStatus}
                    onChange={(e) => setNextStatus(e.target.value)}
                    className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2.5 text-sm text-[#0F172A]"
                  >
                    {Object.values(SERVICE_STATUSES).map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#0F172A]">
                    Audit Reason (Optional)
                  </label>
                  <textarea
                    rows={3}
                    value={statusReason}
                    onChange={(e) => setStatusReason(e.target.value)}
                    placeholder="Record reason for administrative audit log..."
                    className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A]"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setStatusModalTarget(null)}
                    className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-sm font-semibold text-[#475569]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={busyId === statusModalTarget.id}
                    className="rounded-lg bg-[#F97316] px-5 py-2 text-sm font-semibold text-white hover:bg-[#EA580C] disabled:opacity-60"
                  >
                    {busyId === statusModalTarget.id ? "Updating..." : "Save Status"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
      );
}
