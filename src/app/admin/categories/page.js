"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Layers,
  Plus,
  Search,
  Pencil,
  Power,
  Trash2,
  FolderTree,
  CheckCircle2,
  XCircle
} from "lucide-react";
import { serviceService } from "@/services/serviceService";
import { adminService } from "@/services/adminService";
import ServiceStatusBadge from "@/components/services/ServiceStatusBadge";
import { CATEGORY_STATUSES } from "@/utils/constants";

function formatDate(dateVal) {
  if (!dateVal) return "—";
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [levelFilter, setLevelFilter] = useState("All");
  const [busyId, setBusyId] = useState(null);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 4000);
  };

  useEffect(() => {
    let active = true;
    serviceService
      .getCategories({ include_inactive: true, limit: 100 })
      .then((res) => {
        if (!active) return;
        setCategories(Array.isArray(res?.data) ? res.data : []);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || "Failed to load service categories.");
        setCategories([]);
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
    let inactive = 0;
    let subcategories = 0;
    categories.forEach((c) => {
      if (c.status === CATEGORY_STATUSES.ACTIVE) active += 1;
      else inactive += 1;
      if (c.parent_category_id) subcategories += 1;
    });
    return { total: categories.length, active, inactive, subcategories };
  }, [categories]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return categories.filter((c) => {
      if (statusFilter !== "All" && c.status !== statusFilter) return false;
      if (levelFilter === "Top-Level" && c.parent_category_id) return false;
      if (levelFilter === "Subcategories" && !c.parent_category_id) return false;
      if (q) {
        const hay = `${c.name} ${c.slug || ""} ${c.description || ""} ${c.parent_category?.name || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [categories, search, statusFilter, levelFilter]);

  const handleToggleStatus = async (cat) => {
    const nextStatus =
      cat.status === CATEGORY_STATUSES.ACTIVE
        ? CATEGORY_STATUSES.INACTIVE
        : CATEGORY_STATUSES.ACTIVE;

    setBusyId(cat.id);
    setError("");
    try {
      await adminService.updateCategoryStatus(
        cat.id,
        nextStatus,
        `Status changed to ${nextStatus} from Service Category Management`
      );
      setCategories((prev) =>
        prev.map((c) => (c.id === cat.id ? { ...c, status: nextStatus } : c))
      );
      showToast(`"${cat.name}" is now ${nextStatus}.`);
    } catch (err) {
      setError(err.message || "Failed to update category status.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (cat) => {
    if (!window.confirm(`Delete category "${cat.name}"? Categories with services cannot be deleted.`)) {
      return;
    }
    setBusyId(cat.id);
    setError("");
    try {
      await serviceService.deleteCategory(cat.id);
      setCategories((prev) => prev.filter((c) => c.id !== cat.id));
      showToast(`"${cat.name}" deleted.`);
    } catch (err) {
      setError(err.message || "Could not delete category.");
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
            Admin Console &rsaquo; Service Management
          </p>
          <h1 className="mt-1 text-2xl font-bold text-[#0F172A]">Service Category Management</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Maintain marketplace taxonomy, parent–child hierarchy, and category availability (SRS §9.2, §23.2).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/admin/services"
            className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
          >
            Manage Services
          </Link>
          <Link
            href="/admin/categories/new"
            className="inline-flex items-center gap-2 rounded-lg bg-[#F97316] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#EA580C]"
          >
            <Plus className="h-4 w-4" />
            Add Category
          </Link>
        </div>
      </div>

      {/* Feedback Banners */}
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
            <Layers className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-[#64748B]">Total Categories</p>
            <p className="text-xl font-bold text-[#0F172A]">{stats.total}</p>
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 flex items-center gap-3">
          <div className="rounded-lg bg-[#DCFCE7] p-2.5 text-[#15803D]">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-[#64748B]">Active Categories</p>
            <p className="text-xl font-bold text-[#0F172A]">{stats.active}</p>
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 flex items-center gap-3">
          <div className="rounded-lg bg-[#F1F5F9] p-2.5 text-[#64748B]">
            <XCircle className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-[#64748B]">Inactive Categories</p>
            <p className="text-xl font-bold text-[#0F172A]">{stats.inactive}</p>
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 flex items-center gap-3">
          <div className="rounded-lg bg-[#EFF6FF] p-2.5 text-[#2563EB]">
            <FolderTree className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-[#64748B]">Subcategories</p>
            <p className="text-xl font-bold text-[#0F172A]">{stats.subcategories}</p>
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
              placeholder="Search categories by name, slug, or description..."
              className="w-full rounded-lg border border-[#E2E8F0] bg-white py-2 pl-9 pr-3 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#F97316]"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#F97316]"
          >
            <option value="All">All Statuses</option>
            <option value={CATEGORY_STATUSES.ACTIVE}>Active</option>
            <option value={CATEGORY_STATUSES.INACTIVE}>Inactive</option>
          </select>

          <select
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value)}
            className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#F97316]"
          >
            <option value="All">All Levels</option>
            <option value="Top-Level">Top-Level Only</option>
            <option value="Subcategories">Subcategories Only</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#64748B]">Loading service categories...</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-semibold text-[#0F172A]">No categories found</p>
            <p className="text-xs text-[#64748B]">
              {categories.length === 0
                ? "Create your first service category to populate the marketplace catalogue."
                : "Try adjusting your search or filter criteria."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                <tr>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Parent</th>
                  <th className="px-4 py-3">Services</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Updated</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {filtered.map((cat) => (
                  <tr key={cat.id} className="hover:bg-[#FFF7ED]/50 transition">
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-[#0F172A]">{cat.name}</p>
                      <p className="text-xs text-[#64748B] line-clamp-1">
                        {cat.description || `/${cat.slug}`}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#475569]">
                      {cat.parent_category?.name ? (
                        <span className="rounded-md bg-[#F1F5F9] px-2 py-1 font-medium text-[#334155]">
                          {cat.parent_category.name}
                        </span>
                      ) : (
                        <span className="text-[#94A3B8]">Top-level</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-xs font-semibold text-[#0F172A]">
                      {cat.service_count ?? 0}
                    </td>
                    <td className="px-4 py-3.5">
                      <ServiceStatusBadge status={cat.status} />
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#64748B]">
                      {formatDate(cat.updated_at || cat.created_at)}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          href={`/admin/categories/${cat.id}/edit`}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#334155] hover:border-[#F97316] hover:text-[#EA580C]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </Link>
                        <button
                          type="button"
                          disabled={busyId === cat.id}
                          onClick={() => handleToggleStatus(cat)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#334155] hover:border-[#F97316] hover:text-[#EA580C] disabled:opacity-50"
                        >
                          <Power className="h-3.5 w-3.5" />
                          {cat.status === CATEGORY_STATUSES.ACTIVE ? "Deactivate" : "Activate"}
                        </button>
                        <button
                          type="button"
                          disabled={busyId === cat.id}
                          onClick={() => handleDelete(cat)}
                          title="Delete unused category"
                          className="inline-flex items-center rounded-lg border border-[#E2E8F0] bg-white p-1.5 text-[#64748B] hover:border-[#FCA5A5] hover:text-[#DC2626] disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
