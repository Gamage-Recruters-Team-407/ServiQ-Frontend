"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Search,
  RefreshCw,
  Eye,
  X,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Layers,
  Plus,
  Pencil,
  Trash2,
  FolderTree,
  CheckCircle2,
  XCircle
} from "lucide-react";
import { adminService } from "@/services/adminService";
import { serviceService } from "@/services/serviceService";
import { loadAdminPages } from "@/services/loadAdminPages";

const SERVICE_STATUS_OPTIONS = [
  "Active",
  "Temporarily Unavailable",
  "Inactive",
  "Archived"
];

const CATEGORY_STATUS_OPTIONS = ["Active", "Inactive"];

const STATUS_BADGE = {
  Active: { pill: "bg-[#DCFCE7] text-[#15803D]", dot: "bg-[#15803D]" },
  "Temporarily Unavailable": { pill: "bg-[#FEF3C7] text-[#B45309]", dot: "bg-[#B45309]" },
  Inactive: { pill: "bg-[#F1F5F9] text-[#64748B]", dot: "bg-[#64748B]" },
  Archived: { pill: "bg-[#F1F5F9] text-[#64748B]", dot: "bg-[#94A3B8]" }
};

const CAT_PAGE_SIZE = 20;

function formatPrice(price) {
  if (!price || price.amount === undefined || price.amount === null) return "—";
  const currency = price.currency || "LKR";
  const formatted = Number(price.amount).toLocaleString();
  const type = price.pricing_type ? ` / ${price.pricing_type}` : "";
  return `${currency} ${formatted}${type}`;
}

function shortId(id) {
  if (!id) return "—";
  const str = String(id);
  return str.length > 8 ? `SV-${str.slice(-6).toUpperCase()}` : str;
}

function formatDate(dateVal) {
  if (!dateVal) return "—";
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export default function AdminCategoriesAndServicesPage() {
  const [activeTab, setActiveTab] = useState("categories");

  // Services state (Dev 17 oversight + Dev 04 links)
  const [services, setServices] = useState([]);
  const [svcPagination, setSvcPagination] = useState({ total: 0, page: 1, limit: 20, totalPages: 1 });
  const [svcSummary, setSvcSummary] = useState({
    total: 0,
    activeCount: 0,
    inactiveCount: 0,
    unavailableCount: 0,
    archivedCount: 0
  });
  const [svcSearchInput, setSvcSearchInput] = useState("");
  const [svcSearch, setSvcSearch] = useState("");
  const [svcCategoryId, setSvcCategoryId] = useState("");
  const [svcStatus, setSvcStatus] = useState("");
  const [svcPage, setSvcPage] = useState(1);

  // Categories state (Dev 04 taxonomy management + Dev 17 oversight)
  const [categories, setCategories] = useState([]);
  const [catPage, setCatPage] = useState(1);
  const [catPagination, setCatPagination] = useState({ total: 0, page: 1, totalPages: 1 });
  const [allCategories, setAllCategories] = useState([]);
  const [catSummary, setCatSummary] = useState({ total: 0, activeCount: 0, inactiveCount: 0 });
  const [catSearchInput, setCatSearchInput] = useState("");
  const [catSearch, setCatSearch] = useState("");
  const [catStatus, setCatStatus] = useState("");
  const [catLevelFilter, setCatLevelFilter] = useState("All");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [deletingId, setDeletingId] = useState(null);

  // Modals (Dev 17 FR-ADM-004)
  const [inspectService, setInspectService] = useState(null);
  const [statusModal, setStatusModal] = useState(null); // { type: "service" | "category", item, nextStatus }
  const [reason, setReason] = useState("");
  const [modalError, setModalError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  }, []);

  const refreshAllCategories = useCallback(async (isActive = () => true) => {
    try {
      const items = await loadAdminPages(adminService.getCategories, isActive);
      if (isActive()) setAllCategories(items);
    } catch (err) {
      if (isActive()) setError(err.message || "Failed to load category filters.");
    }
  }, []);

  const loadCategories = useCallback(async () => {
    try {
      const params = { page: catPage, limit: CAT_PAGE_SIZE };
      if (catSearch.trim()) params.search = catSearch.trim();
      if (catStatus) params.status = catStatus;
      const res = await adminService.getCategories(params);
      setCategories(Array.isArray(res?.data) ? res.data : []);
      if (res?.summary) setCatSummary(res.summary);
      if (res?.pagination) {
        setCatPagination(res.pagination);
        if (catPage > res.pagination.totalPages) setCatPage(res.pagination.totalPages);
      }
    } catch (err) {
      setError(err.message || "Failed to load categories.");
    }
  }, [catPage, catSearch, catStatus]);

  const loadServices = useCallback(async () => {
    try {
      const params = { page: svcPage, limit: 20, sortOrder: "desc" };
      if (svcSearch.trim()) params.search = svcSearch.trim();
      if (svcCategoryId) params.categoryId = svcCategoryId;
      if (svcStatus) params.status = svcStatus;
      const res = await adminService.getServices(params);
      setServices(Array.isArray(res?.data) ? res.data : []);
      if (res?.pagination) setSvcPagination(res.pagination);
      if (res?.summary) setSvcSummary(res.summary);
    } catch (err) {
      setError(err.message || "Failed to load services.");
    }
  }, [svcPage, svcSearch, svcCategoryId, svcStatus]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    await Promise.all([loadServices(), loadCategories()]);
    setLoading(false);
  }, [loadServices, loadCategories]);

  useEffect(() => {
    const timer = setTimeout(loadAll, 0);
    return () => clearTimeout(timer);
  }, [loadAll]);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      refreshAllCategories(() => active);
    }, 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [refreshAllCategories]);

  useEffect(() => {
    if (!statusModal && !inspectService) return undefined;
    function onKeyDown(e) {
      if (e.key === "Escape") {
        setStatusModal(null);
        setInspectService(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [statusModal, inspectService]);

  const subcategoriesCount = useMemo(
    () => allCategories.filter((c) => Boolean(c.parent_category_id)).length,
    [allCategories]
  );

  // When a hierarchy level filter is active, filter across allCategories and paginate client-side
  // so Top-Level / Subcategories results are accurate across every page.
  const { visibleCategories, effectiveCatPagination } = useMemo(() => {
    if (catLevelFilter === "All") {
      return {
        visibleCategories: categories,
        effectiveCatPagination: catPagination
      };
    }

    const q = catSearch.trim().toLowerCase();
    const matched = allCategories.filter((cat) => {
      if (catLevelFilter === "Top-Level" && cat.parent_category_id) return false;
      if (catLevelFilter === "Subcategories" && !cat.parent_category_id) return false;
      if (catStatus && cat.status !== catStatus) return false;
      if (q) {
        const hay = `${cat.name || ""} ${cat.slug || ""} ${cat.description || ""} ${cat.parentCategoryName || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const total = matched.length;
    const totalPages = Math.max(1, Math.ceil(total / CAT_PAGE_SIZE));
    const safePage = Math.min(catPage, totalPages);
    const start = (safePage - 1) * CAT_PAGE_SIZE;

    return {
      visibleCategories: matched.slice(start, start + CAT_PAGE_SIZE),
      effectiveCatPagination: { total, page: safePage, totalPages }
    };
  }, [catLevelFilter, categories, catPagination, allCategories, catSearch, catStatus, catPage]);

  function openStatusModal(type, item) {
    const defaultNext = item.status === "Active" ? "Inactive" : "Active";
    setStatusModal({ type, item, nextStatus: defaultNext });
    setReason("");
    setModalError("");
  }

  async function handleConfirmStatusChange(e) {
    e.preventDefault();
    if (!statusModal) return;
    const trimmedReason = reason.trim();
    if (trimmedReason.length < 3) {
      setModalError("Please provide a reason (at least 3 characters).");
      return;
    }

    setSubmitting(true);
    setModalError("");
    try {
      if (statusModal.type === "service") {
        await adminService.updateServiceStatus(
          statusModal.item._id,
          statusModal.nextStatus,
          trimmedReason
        );
      } else {
        await adminService.updateCategoryStatus(
          statusModal.item._id,
          statusModal.nextStatus,
          trimmedReason
        );
      }
      showToast(`${statusModal.item.name} updated to ${statusModal.nextStatus}.`);
      setStatusModal(null);
      await Promise.all([loadAll(), refreshAllCategories()]);
    } catch (err) {
      setModalError(err.message || "Failed to update status.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteCategory(cat) {
    if (
      !window.confirm(
        `Delete category "${cat.name}"? Categories with services or subcategories cannot be deleted.`
      )
    ) {
      return;
    }
    setDeletingId(cat._id);
    setError("");
    try {
      await serviceService.deleteCategory(cat._id);
      showToast(`"${cat.name}" deleted.`);
      await Promise.all([loadAll(), refreshAllCategories()]);
    } catch (err) {
      setError(err.message || "Could not delete category.");
    } finally {
      setDeletingId(null);
    }
  }

  function handleResetServiceFilters() {
    setSvcSearchInput("");
    setSvcSearch("");
    setSvcCategoryId("");
    setSvcStatus("");
    setSvcPage(1);
  }

  function handleResetCategoryFilters() {
    setCatSearchInput("");
    setCatSearch("");
    setCatStatus("");
    setCatLevelFilter("All");
    setCatPage(1);
  }

  return (
    <div className="space-y-6 pb-16">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#EA580C]">
            Admin Console &rsaquo; Service Management
          </p>
          <h1 className="mt-1 text-2xl font-bold text-[#0F172A]">
            Service Categories &amp; <span className="text-[#F97316]">Oversight</span>
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Maintain marketplace taxonomy, parent–child hierarchy, and moderate platform service offerings (SRS §9.2, FR-ADM-004).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => Promise.all([loadAll(), refreshAllCategories()])}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2 text-sm font-medium text-[#0F172A] transition hover:bg-[#FFF7ED] disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 text-[#F97316] ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <Link
            href="/admin/services"
            className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
          >
            Manage Services
          </Link>
          <Link
            href="/admin/categories/new"
            className="inline-flex items-center gap-2 rounded-lg bg-[#F97316] px-4 py-2 text-sm font-semibold text-white hover:bg-[#EA580C]"
          >
            <Plus className="h-4 w-4" />
            Add Category
          </Link>
        </div>
      </div>

      {toast && (
        <div className="rounded-xl border border-[#BBF7D0] bg-[#DCFCE7] px-4 py-2.5 text-sm font-medium text-[#15803D]">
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

      {/* Category KPI Cards (Dev 04) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex items-center gap-3 rounded-xl border border-[#E2E8F0] bg-white p-4">
          <div className="rounded-lg bg-[#FFF7ED] p-2.5 text-[#F97316]">
            <Layers className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#EA580C]">
              Admin Console &rsaquo; Service Management
            </p>
            <h1 className="mt-1 text-2xl font-bold text-[#0F172A]">
              Service Categories &amp; <span className="text-[#F97316]">Oversight</span>
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => Promise.all([loadAll(), refreshAllCategories()])}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2 text-sm font-medium text-[#0F172A] transition hover:bg-[#FFF7ED] disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 text-[#F97316] ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>
            <Link
              href="/admin/services"
              className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
            >
              Manage Services
            </Link>
            <Link
              href="/admin/categories/new"
              className="inline-flex items-center gap-2 rounded-lg bg-[#F97316] px-4 py-2 text-sm font-semibold text-white hover:bg-[#EA580C]"
            >
              <Plus className="h-4 w-4" />
              Add Category
            </Link>
          </div>
        </div>

        {toast && (
          <div className="rounded-xl border border-[#BBF7D0] bg-[#DCFCE7] px-4 py-2.5 text-sm font-medium text-[#15803D]">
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

        {/* Category KPI Cards (Dev 04) */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex items-center gap-3 rounded-xl border border-[#E2E8F0] bg-white p-4">
            <div className="rounded-lg bg-[#FFF7ED] p-2.5 text-[#F97316]">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-[#64748B]">Total Categories</p>
              <p className="text-xl font-bold text-[#0F172A]">{catSummary.total}</p>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-[#E2E8F0] bg-white p-4">
            <div className="rounded-lg bg-[#DCFCE7] p-2.5 text-[#15803D]">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-[#64748B]">Active Categories</p>
              <p className="text-xl font-bold text-[#0F172A]">{catSummary.activeCount}</p>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-[#E2E8F0] bg-white p-4">
            <div className="rounded-lg bg-[#F1F5F9] p-2.5 text-[#64748B]">
              <XCircle className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-[#64748B]">Inactive Categories</p>
              <p className="text-xl font-bold text-[#0F172A]">{catSummary.inactiveCount}</p>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-[#E2E8F0] bg-white p-4">
            <div className="rounded-lg bg-[#EFF6FF] p-2.5 text-[#2563EB]">
              <FolderTree className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-[#64748B]">Subcategories</p>
              <p className="text-xl font-bold text-[#0F172A]">{subcategoriesCount}</p>
            </div>
          </div>
        </div>

        {/* Main White Card Container (Dev 17 Tabbed Oversight + Dev 04 CRUD) */}
        <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-sm">
          {/* Tabs Header */}
          <div className="flex items-center gap-6 border-b border-[#E2E8F0] px-6 pt-3">
            <button
              type="button"
              onClick={() => setActiveTab("categories")}
              className={`inline-flex items-center gap-2 border-b-2 pb-3 text-sm font-semibold transition ${activeTab === "categories"
                  ? "border-[#F97316] text-[#0F172A]"
                  : "border-transparent text-[#64748B] hover:text-[#0F172A]"
                }`}
            >
              <span>Categories</span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-semibold ${activeTab === "categories"
                    ? "bg-[#FFEDD5] text-[#EA580C]"
                    : "bg-[#F1F5F9] text-[#64748B]"
                  }`}
              >
                {catSummary.total}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("services")}
              className={`inline-flex items-center gap-2 border-b-2 pb-3 text-sm font-semibold transition ${activeTab === "services"
                  ? "border-[#F97316] text-[#0F172A]"
                  : "border-transparent text-[#64748B] hover:text-[#0F172A]"
                }`}
            >
              <span>Services</span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-semibold ${activeTab === "services"
                    ? "bg-[#FFEDD5] text-[#EA580C]"
                    : "bg-[#F1F5F9] text-[#64748B]"
                  }`}
              >
                {svcSummary.total}
              </span>
            </button>
          </div>

          {/* CATEGORIES TAB */}
          {activeTab === "categories" && (
            <div>
              {/* Filter Bar */}
              <div className="flex flex-col gap-3 border-b border-[#E2E8F0] p-4 md:flex-row md:items-center">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setCatSearch(catSearchInput);
                    setCatPage(1);
                  }}
                  className="relative flex-1"
                >
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                  <input
                    type="search"
                    value={catSearchInput}
                    onChange={(e) => setCatSearchInput(e.target.value)}
                    placeholder="Search categories by name, slug, or description..."
                    className="w-full rounded-lg border border-[#E2E8F0] bg-white py-2 pl-9 pr-3 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:border-[#F97316] focus:outline-none"
                  />
                </form>

                <select
                  value={catStatus}
                  onChange={(e) => {
                    setCatStatus(e.target.value);
                    setCatPage(1);
                  }}
                  className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#F97316] focus:outline-none"
                >
                  <option value="">All statuses</option>
                  {CATEGORY_STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>

                <select
                  value={catLevelFilter}
                  onChange={(e) => {
                    setCatLevelFilter(e.target.value);
                    setCatPage(1);
                  }}
                  className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#F97316] focus:outline-none"
                >
                  <option value="All">All levels</option>
                  <option value="Top-Level">Top-Level Only</option>
                  <option value="Subcategories">Subcategories Only</option>
                </select>

                {(catSearch || catStatus || catLevelFilter !== "All") && (
                  <button
                    type="button"
                    onClick={handleResetCategoryFilters}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#FFF7ED] px-3 py-2 text-sm font-medium text-[#EA580C] hover:bg-[#FFEDD5]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset
                  </button>
                )}
              </div>

              {/* Categories Table */}
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-[#E2E8F0] text-left text-sm">
                  <thead className="bg-[#FFF7ED]/60 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                    <tr>
                      <th className="px-6 py-3">Category</th>
                      <th className="px-4 py-3">Parent Category</th>
                      <th className="px-4 py-3">Services</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Updated</th>
                      <th className="px-6 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {loading ? (
                      <tr>
                        <td colSpan={6} className="px-6 py-10 text-center text-[#64748B]">
                          Loading categories...
                        </td>
                      </tr>
                    ) : visibleCategories.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-6 py-10 text-center text-[#64748B]">
                          {catSummary.total === 0
                            ? "Create your first service category to populate the marketplace catalogue."
                            : "No service categories found matching the selected filters."}
                        </td>
                      </tr>
                    ) : (
                      visibleCategories.map((cat) => {
                        const badge = STATUS_BADGE[cat.status] || STATUS_BADGE.Inactive;
                        const isActive = cat.status === "Active";
                        return (
                          <tr key={cat._id} className="hover:bg-[#FFF7ED]/40">
                            <td className="px-6 py-3.5">
                              <p className="font-semibold text-[#0F172A]">{cat.name}</p>
                              <p className="mt-0.5 line-clamp-1 text-xs text-[#64748B]">
                                {cat.description || (cat.slug ? `/${cat.slug}` : "—")}
                              </p>
                            </td>
                            <td className="px-4 py-3.5 text-sm text-[#0F172A]">
                              {cat.parentCategoryName ? (
                                <span className="rounded-md bg-[#F1F5F9] px-2 py-1 text-xs font-medium text-[#334155]">
                                  {cat.parentCategoryName}
                                </span>
                              ) : (
                                <span className="text-xs text-[#94A3B8]">Top-level</span>
                              )}
                            </td>
                            <td className="px-4 py-3.5 text-sm font-medium text-[#0F172A]">
                              {cat.servicesCount ?? 0}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3.5">
                              <span
                                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${badge.pill}`}
                              >
                                <span className={`h-1.5 w-1.5 rounded-full ${badge.dot}`} />
                                {cat.status}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3.5 text-xs text-[#64748B]">
                              {formatDate(cat.updated_at || cat.created_at)}
                            </td>
                            <td className="whitespace-nowrap px-6 py-3.5 text-right">
                              <div className="inline-flex items-center gap-2">
                                <Link
                                  href={`/admin/categories/${cat._id}/edit`}
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#334155] hover:border-[#F97316] hover:text-[#EA580C]"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                  Edit
                                </Link>
                                <button
                                  type="button"
                                  onClick={() => openStatusModal("category", cat)}
                                  className="rounded-lg bg-[#FFEDD5] px-3 py-1.5 text-xs font-semibold text-[#EA580C] hover:bg-[#FDBA74]/50"
                                >
                                  {isActive ? "Deactivate" : "Activate"}
                                </button>
                                <button
                                  type="button"
                                  disabled={deletingId === cat._id}
                                  onClick={() => handleDeleteCategory(cat)}
                                  title="Delete unused category"
                                  className="inline-flex items-center rounded-lg border border-[#E2E8F0] bg-white p-1.5 text-[#64748B] hover:border-[#FCA5A5] hover:text-[#DC2626] disabled:opacity-50"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] px-6 py-3 text-xs text-[#64748B]">
                <span>
                  Showing {visibleCategories.length} of {effectiveCatPagination.total} categories
                </span>
                <nav aria-label="Category pages" className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={loading || effectiveCatPagination.page <= 1}
                    onClick={() => setCatPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 font-medium text-[#0F172A] hover:bg-[#FFF7ED] disabled:opacity-50"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Previous
                  </button>
                  <span>
                    Page {effectiveCatPagination.page} of {effectiveCatPagination.totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={
                      loading || effectiveCatPagination.page >= effectiveCatPagination.totalPages
                    }
                    onClick={() =>
                      setCatPage((p) => Math.min(effectiveCatPagination.totalPages, p + 1))
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 font-medium text-[#0F172A] hover:bg-[#FFF7ED] disabled:opacity-50"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </nav>
              </div>
            </div>
          )}

          {/* SERVICES TAB */}
          {activeTab === "services" && (
            <div>
              {/* Filter Bar */}
              <div className="flex flex-col gap-3 border-b border-[#E2E8F0] p-4 md:flex-row md:items-center">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setSvcPage(1);
                    setSvcSearch(svcSearchInput);
                  }}
                  className="relative flex-1"
                >
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                  <input
                    type="text"
                    value={svcSearchInput}
                    onChange={(e) => setSvcSearchInput(e.target.value)}
                    placeholder="Search services..."
                    className="w-full rounded-lg border border-[#E2E8F0] bg-white py-2 pl-9 pr-3 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:border-[#F97316] focus:outline-none"
                  />
                </form>

                <select
                  value={svcCategoryId}
                  onChange={(e) => {
                    setSvcCategoryId(e.target.value);
                    setSvcPage(1);
                  }}
                  className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#F97316] focus:outline-none"
                >
                  <option value="">All categories</option>
                  {allCategories.map((cat) => (
                    <option key={cat._id} value={cat._id}>
                      {cat.name}
                    </option>
                  ))}
                </select>

                <select
                  value={svcStatus}
                  onChange={(e) => {
                    setSvcStatus(e.target.value);
                    setSvcPage(1);
                  }}
                  className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#F97316] focus:outline-none"
                >
                  <option value="">All statuses</option>
                  {SERVICE_STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>

                {(svcSearch || svcCategoryId || svcStatus) && (
                  <button
                    type="button"
                    onClick={handleResetServiceFilters}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#FFF7ED] px-3 py-2 text-sm font-medium text-[#EA580C] hover:bg-[#FFEDD5]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset
                  </button>
                )}

                <Link
                  href="/admin/services/new"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#F97316] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#EA580C]"
                >
                  <Plus className="h-4 w-4" />
                  Add Service
                </Link>
              </div>

              {/* Services Table */}
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-[#E2E8F0] text-left text-sm">
                  <thead className="bg-[#FFF7ED]/60 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                    <tr>
                      <th className="px-6 py-3">Service</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3">Provider</th>
                      <th className="px-4 py-3">Price</th>
                      <th className="px-4 py-3">Bookings</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-6 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {loading ? (
                      <tr>
                        <td colSpan={7} className="px-6 py-10 text-center text-[#64748B]">
                          Loading services...
                        </td>
                      </tr>
                    ) : services.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-6 py-10 text-center text-[#64748B]">
                          No services found matching the selected filters.
                        </td>
                      </tr>
                    ) : (
                      services.map((svc) => {
                        const badge = STATUS_BADGE[svc.status] || STATUS_BADGE.Inactive;
                        const isActive = svc.status === "Active";
                        return (
                          <tr key={svc._id} className="hover:bg-[#FFF7ED]/40">
                            <td className="px-6 py-3.5">
                              <p className="font-semibold text-[#0F172A]">{svc.name}</p>
                              <p className="mt-0.5 font-mono text-xs text-[#64748B]">
                                {shortId(svc._id)}
                              </p>
                            </td>
                            <td className="px-4 py-3.5 text-sm text-[#0F172A]">
                              {svc.categoryName || "Uncategorized"}
                            </td>
                            <td className="px-4 py-3.5 text-sm text-[#0F172A]">
                              {svc.is_catalog_template
                                ? "Platform Catalogue"
                                : svc.providerName || "Provider"}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3.5 text-sm text-[#0F172A]">
                              {formatPrice(svc.price)}
                            </td>
                            <td className="px-4 py-3.5 text-sm font-medium text-[#0F172A]">
                              {svc.bookingsCount ?? 0}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3.5">
                              <span
                                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${badge.pill}`}
                              >
                                <span className={`h-1.5 w-1.5 rounded-full ${badge.dot}`} />
                                {svc.status}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-6 py-3.5 text-right">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setInspectService(svc)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-[#FFF7ED]"
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                  Inspect
                                </button>
                                <Link
                                  href={`/admin/services/${svc._id}/edit`}
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#334155] hover:border-[#F97316] hover:text-[#EA580C]"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                  Edit
                                </Link>
                                <button
                                  type="button"
                                  onClick={() => openStatusModal("service", svc)}
                                  className="rounded-lg bg-[#FFEDD5] px-3 py-1.5 text-xs font-semibold text-[#EA580C] transition hover:bg-[#FDBA74]/50"
                                >
                                  {isActive ? "Deactivate" : "Activate / Status"}
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Footer / Pagination */}
              <div className="flex flex-col items-center justify-between gap-3 border-t border-[#E2E8F0] px-6 py-3 text-xs text-[#64748B] sm:flex-row">
                <span>
                  Showing {services.length} of {svcPagination.total} services
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSvcPage((p) => Math.max(1, p - 1))}
                    disabled={svcPagination.page <= 1 || loading}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 font-medium text-[#0F172A] hover:bg-[#FFF7ED] disabled:opacity-50"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Prev
                  </button>
                  <span>
                    Page {svcPagination.page} of {svcPagination.totalPages}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSvcPage((p) => Math.min(svcPagination.totalPages, p + 1))}
                    disabled={svcPagination.page >= svcPagination.totalPages || loading}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 font-medium text-[#0F172A] hover:bg-[#FFF7ED] disabled:opacity-50"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Inspect Service Modal */}
        {inspectService && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 p-4"
            onClick={() => setInspectService(null)}
            role="dialog"
            aria-modal="true"
          >
            <div
              className="w-full max-w-lg rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] pb-4">
                <div>
                  <h2 className="text-lg font-bold text-[#0F172A]">{inspectService.name}</h2>
                  <p className="font-mono text-xs text-[#64748B]">{inspectService._id}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectService(null)}
                  className="rounded-lg p-1 text-[#64748B] hover:bg-[#FFF7ED]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mt-4 space-y-3 text-xs">
                <p className="text-sm text-[#0F172A]">
                  {inspectService.description || "No description provided."}
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg bg-[#FFF7ED] p-3">
                    <span className="font-semibold text-[#64748B]">Provider</span>
                    <p className="mt-0.5 font-medium text-[#0F172A]">
                      {inspectService.is_catalog_template
                        ? "Platform Catalogue"
                        : inspectService.providerName}
                    </p>
                  </div>
                  <div className="rounded-lg bg-[#FFF7ED] p-3">
                    <span className="font-semibold text-[#64748B]">Category</span>
                    <p className="mt-0.5 font-medium text-[#0F172A]">{inspectService.categoryName}</p>
                  </div>
                  <div className="rounded-lg bg-[#FFF7ED] p-3">
                    <span className="font-semibold text-[#64748B]">Price</span>
                    <p className="mt-0.5 font-medium text-[#0F172A]">
                      {formatPrice(inspectService.price)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-[#FFF7ED] p-3">
                    <span className="font-semibold text-[#64748B]">Duration</span>
                    <p className="mt-0.5 font-medium text-[#0F172A]">
                      {inspectService.duration_minutes ? `${inspectService.duration_minutes} mins` : "—"}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-5 flex justify-end gap-2">
                <Link
                  href={`/admin/services/${inspectService._id}/edit`}
                  className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-sm font-medium text-[#0F172A] hover:bg-[#FFF7ED]"
                >
                  Edit Service
                </Link>
                <button
                  type="button"
                  onClick={() => setInspectService(null)}
                  className="rounded-lg bg-[#F97316] px-4 py-2 text-sm font-medium text-white hover:bg-[#EA580C]"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Status Change Modal */}
        {statusModal && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 p-4"
            onClick={() => setStatusModal(null)}
            role="dialog"
            aria-modal="true"
          >
            <form
              onSubmit={handleConfirmStatusChange}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xl"
            >
              <div className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] pb-3">
                <div>
                  <h2 className="text-base font-bold text-[#0F172A]">
                    Update {statusModal.type === "service" ? "Service" : "Category"} Status
                  </h2>
                  <p className="mt-0.5 text-xs text-[#64748B]">{statusModal.item.name}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setStatusModal(null)}
                  className="rounded-lg p-1 text-[#64748B] hover:bg-[#FFF7ED]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mt-4 space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#64748B]">
                    New Status
                  </label>
                  <select
                    value={statusModal.nextStatus}
                    onChange={(e) =>
                      setStatusModal((prev) => ({ ...prev, nextStatus: e.target.value }))
                    }
                    className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#F97316] focus:outline-none"
                  >
                    {(statusModal.type === "service"
                      ? SERVICE_STATUS_OPTIONS
                      : CATEGORY_STATUS_OPTIONS
                    ).map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#64748B]">
                    Administrative Reason (Required)
                  </label>
                  <textarea
                    rows={3}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Provide a clear reason for this status change..."
                    className="w-full rounded-lg border border-[#E2E8F0] bg-white p-3 text-sm text-[#0F172A] focus:border-[#F97316] focus:outline-none"
                  />
                </div>

                {modalError && (
                  <p className="text-xs font-medium text-[#DC2626]">{modalError}</p>
                )}
              </div>

              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setStatusModal(null)}
                  className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-sm font-medium text-[#0F172A] hover:bg-[#FFF7ED]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-[#F97316] px-4 py-2 text-sm font-medium text-white hover:bg-[#EA580C] disabled:opacity-60"
                >
                  {submitting ? "Updating..." : "Confirm Update"}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
      );
}
