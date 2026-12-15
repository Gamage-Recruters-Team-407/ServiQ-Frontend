"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Search,
  Download,
  Eye,
  X,
  Users,
  Briefcase
} from "lucide-react";
import { adminService } from "@/services/adminService";
import { loadAdminPages } from "@/services/loadAdminPages";
import { formatUserCode } from "@/utils/adminResourceCode";
import ChangeStatusModal from "@/components/admin/ChangeStatusModal";
import ManageProvidersSection from "@/components/admin/ManageProvidersSection";

const STATUS_BADGE = {
  Active: { pill: "bg-[#DCFCE7] text-[#15803D]", dot: "bg-[#15803D]" },
  Inactive: { pill: "bg-[#F1F5F9] text-[#64748B]", dot: "bg-[#64748B]" },
  Restricted: { pill: "bg-[#FFEDD5] text-[#B45309]", dot: "bg-[#B45309]" },
  Suspended: { pill: "bg-[#FEE2E2] text-[#DC2626]", dot: "bg-[#DC2626]" },
  "Pending Verification": { pill: "bg-[#FFEDD5] text-[#EA580C]", dot: "bg-[#F97316]" }
};

function getInitials(firstName = "", lastName = "") {
  return `${firstName[0] || ""}${lastName[0] || ""}`.toUpperCase() || "US";
}

function formatDate(dateVal) {
  if (!dateVal) return "—";
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return String(dateVal);
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export default function AdminUsersPage() {
  return (
    <Suspense fallback={<p role="status" className="text-sm text-[#64748B]">Loading user management...</p>}>
      <AdminUsersContent />
    </Suspense>
  );
}

function AdminUsersContent() {
  const searchParams = useSearchParams();
  const activeTab = searchParams.get("tab") === "providers" ? "providers" : "customers";
  const openVerificationQueue = searchParams.get("view") === "verification";
  const verificationProviderId = openVerificationQueue ? searchParams.get("providerId") : null;
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [locationFilter, setLocationFilter] = useState("All");
  const [page, setPage] = useState(1);
  const pageSize = 12;

  const [viewingUser, setViewingUser] = useState(null);
  const [statusModalUser, setStatusModalUser] = useState(null);
  const [submittingStatus, setSubmittingStatus] = useState(false);
  const [toast, setToast] = useState("");

  useEffect(() => {
    let active = true;
    async function loadUsers() {
      setLoading(true);
      setError("");
      try {
        const users = await loadAdminPages(
          (params) => adminService.getUsers({ ...params, role: "Customer" }),
          () => active
        );
        if (!active) return;
        const mapped = users.map((u) => ({
          id: u._id || u.id,
          code: formatUserCode(u._id || u.id) || u._id || u.id,
          initials: getInitials(u.first_name, u.last_name),
          name: u.full_name || `${u.first_name || ""} ${u.last_name || ""}`.trim(),
          email: u.email,
          phone: u.phone_number || "—",
          location: u.city || "Sri Lanka",
          bookings: u.bookings_count ?? null,
          joined: formatDate(u.created_at),
          status: u.account_status || "Active"
        }));
        setCustomers(mapped);
      } catch (err) {
        if (active) {
          setError(err.message || "Failed to load customers.");
          setCustomers([]);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadUsers();
    return () => {
      active = false;
    };
  }, []);

  const statusCounts = useMemo(() => {
    const counts = {
      All: customers.length,
      Active: 0,
      Inactive: 0,
      Restricted: 0,
      Suspended: 0,
      "Pending Verification": 0
    };
    customers.forEach((c) => {
      if (counts[c.status] !== undefined) counts[c.status] += 1;
    });
    return counts;
  }, [customers]);

  const locations = useMemo(() => {
    const set = new Set(customers.map((c) => c.location).filter(Boolean));
    return ["All", ...Array.from(set)];
  }, [customers]);

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      if (statusFilter !== "All" && c.status !== statusFilter) return false;
      if (locationFilter !== "All" && c.location !== locationFilter) return false;
      if (q) {
        const match =
          c.name.toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [customers, search, statusFilter, locationFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredCustomers.length / pageSize));
  const paginatedCustomers = filteredCustomers.slice((page - 1) * pageSize, page * pageSize);

  const handleExportCsv = () => {
    const headers = ["Name", "Email", "Phone", "Location", "Bookings", "Joined", "Status"];
    const rows = filteredCustomers.map((c) => [
      c.name,
      c.email,
      c.phone,
      c.location,
      c.bookings ?? "",
      c.joined,
      c.status
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "serviq-customers.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleViewUser = async (customer) => {
    const pending = { ...customer, detailsLoading: true };
    setViewingUser(pending);
    let details = { ...pending, detailsLoading: false };
    try {
      const res = await adminService.getUserById(customer.id);
      const profile = res?.data?.profile?.profile_details;
      const bookings = res?.data?.bookings_count ?? null;
      details = {
        ...details,
        bookings,
        location: profile?.address?.city || customer.location,
        bio: profile?.bio || ""
      };
      setCustomers((prev) => prev.map((row) => row.id === customer.id ? { ...row, bookings } : row));
    } catch {
      // Keep basic row info if detail fetch fails
    }
    setViewingUser((prev) => prev === pending ? details : prev);
  };

  const handleConfirmStatusChange = async ({ userId, status, reason }) => {
    setSubmittingStatus(true);
    try {
      await adminService.updateUserStatus(userId, status, reason);
      setCustomers((prev) =>
        prev.map((c) => (c.id === userId ? { ...c, status } : c))
      );
      setStatusModalUser(null);
      setToast(`Customer status updated to ${status}.`);
      setTimeout(() => setToast(""), 3500);
    } catch (err) {
      setToast(err.message || "Failed to update customer status.");
      setTimeout(() => setToast(""), 4000);
    } finally {
      setSubmittingStatus(false);
    }
  };

  const statusTabs = [
    { key: "All", label: "All customers" },
    { key: "Active", label: "Active" },
    { key: "Inactive", label: "Inactive" },
    { key: "Restricted", label: "Restricted" },
    { key: "Suspended", label: "Suspended" },
    { key: "Pending Verification", label: "Pending Verification" }
  ];

  return (
    <div className="space-y-6 pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-[#64748B] mb-1">
            <span>Administration</span>
            <span>/</span>
            <span className="text-[#0F172A]">
              {activeTab === "customers" ? "Manage Customers" : "Manage Providers"}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A]">
            {activeTab === "customers" ? (
              <>
                Manage <span className="text-[#F97316]">Customers</span>
              </>
            ) : (
              <>
                Manage <span className="text-[#F97316]">Providers</span>
              </>
            )}
          </h1>
          <p className="text-sm text-[#64748B] mt-1">
            {activeTab === "customers"
              ? "View, search and manage customer accounts. Booking and financial history is always preserved."
              : "Review provider profiles, verify new providers and control their marketplace participation."}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="inline-flex rounded-xl border border-[#E2E8F0] bg-white p-1">
            <Link
              href="/admin/users"
              aria-current={activeTab === "customers" ? "page" : undefined}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === "customers"
                  ? "bg-[#F97316] text-white"
                  : "text-[#64748B] hover:text-[#0F172A]"
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              Customers
            </Link>
            <Link
              href="/admin/users?tab=providers"
              aria-current={activeTab === "providers" ? "page" : undefined}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === "providers"
                  ? "bg-[#F97316] text-white"
                  : "text-[#64748B] hover:text-[#0F172A]"
              }`}
            >
              <Briefcase className="w-3.5 h-3.5" />
              Providers
            </Link>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 bg-white hover:bg-[#FFF7ED] border border-[#E2E8F0] text-[#0F172A] text-sm font-semibold rounded-xl px-4 py-2 shadow-sm transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#64748B]" />
            Export
          </button>
        </div>
      </div>

      {toast && (
        <div className="px-4 py-2.5 rounded-xl bg-[#FFEDD5] border border-[#FDBA74] text-sm font-medium text-[#9A3412]">
          {toast}
        </div>
      )}

      {error && activeTab === "customers" && (
        <div className="px-4 py-3 rounded-xl bg-[#FEE2E2] border border-[#FCA5A5] text-sm font-medium text-[#DC2626]">
          {error}
        </div>
      )}

      {activeTab === "providers" ? (
        <ManageProvidersSection
          key={openVerificationQueue ? `verification-${verificationProviderId || "queue"}` : "all"}
          openVerificationQueue={openVerificationQueue}
          initialVerificationProviderId={verificationProviderId}
          onToast={(msg) => {
            setToast(msg);
            setTimeout(() => setToast(""), 3500);
          }}
        />
      ) : (
        <>
          {/* 6 Status Summary Cards */}
          <div className="flex flex-wrap gap-3">
            {statusTabs.map((tab) => {
              const selected = statusFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    setStatusFilter(tab.key);
                    setPage(1);
                  }}
                  className={`min-w-[118px] text-left px-4 py-3 rounded-xl border transition-all cursor-pointer ${
                    selected
                      ? "bg-[#FFF7ED] border-[#F97316] shadow-xs"
                      : "bg-white border-[#E2E8F0] hover:border-[#FDBA74]"
                  }`}
                >
                  <div className="text-lg font-bold text-[#0F172A]">
                    {statusCounts[tab.key]}
                  </div>
                  <div className="text-xs font-medium text-[#64748B] mt-0.5">
                    {tab.label}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Search, Filters & Customers Table */}
          <div className="bg-white border border-[#E2E8F0] rounded-2xl shadow-sm overflow-hidden">
            {/* Filter Toolbar */}
            <div className="p-4 border-b border-[#E2E8F0] flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search by name, email or phone..."
                  className="w-full rounded-xl border border-[#E2E8F0] pl-10 pr-3.5 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#F97316]"
                />
              </div>

              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-sm font-medium text-[#0F172A] focus:outline-none focus:border-[#F97316]"
              >
                <option value="All">All statuses</option>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
                <option value="Restricted">Restricted</option>
                <option value="Suspended">Suspended</option>
                <option value="Pending Verification">Pending Verification</option>
              </select>

              <select
                aria-label="Filter by location"
                value={locationFilter}
                onChange={(e) => {
                  setLocationFilter(e.target.value);
                  setPage(1);
                }}
                className="rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-sm font-medium text-[#0F172A] focus:outline-none focus:border-[#F97316]"
              >
                {locations.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc === "All" ? "All locations" : loc}
                  </option>
                ))}
              </select>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#FFF7ED]/40 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">Phone</th>
                    <th className="py-3 px-4">Location</th>
                    <th className="py-3 px-4">Bookings</th>
                    <th className="py-3 px-4">Joined</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] text-sm">
                  {loading ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-[#64748B]">
                        Loading customers...
                      </td>
                    </tr>
                  ) : paginatedCustomers.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-[#64748B]">
                        No customers found.
                      </td>
                    </tr>
                  ) : (
                    paginatedCustomers.map((c) => {
                      const badge = STATUS_BADGE[c.status] || STATUS_BADGE.Active;
                      return (
                        <tr key={c.id} className="hover:bg-[#FFF7ED]/40 transition-colors">
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="flex items-center gap-3">
                              <span className="w-8 h-8 rounded-full bg-[#FFEDD5] text-[#EA580C] text-xs font-bold flex items-center justify-center shrink-0">
                                {c.initials}
                              </span>
                              <div>
                                <div className="font-semibold text-[#0F172A]">{c.name}</div>
                                <div className="text-xs text-[#64748B]">{c.email}</div>
                                <div className="font-mono text-xs text-[#64748B]">{c.code}</div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-[#0F172A] whitespace-nowrap">{c.phone}</td>
                          <td className="py-3 px-4 text-[#0F172A] whitespace-nowrap">{c.location}</td>
                          <td className="py-3 px-4 font-semibold text-[#0F172A] whitespace-nowrap">
                            {c.bookings ?? "Unavailable"}
                          </td>
                          <td className="py-3 px-4 text-[#64748B] whitespace-nowrap">{c.joined}</td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${badge.pill}`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`} />
                              {c.status}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleViewUser(c)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] hover:border-[#F97316] text-xs font-semibold text-[#0F172A] cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5 text-[#64748B]" />
                                View
                              </button>
                              <button
                                type="button"
                                onClick={() => setStatusModalUser(c)}
                                className="px-2.5 py-1.5 rounded-lg bg-[#FFEDD5] hover:bg-[#FDBA74]/60 text-xs font-semibold text-[#EA580C] cursor-pointer transition-colors"
                              >
                                Change status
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
            <div className="px-4 py-3 border-t border-[#E2E8F0] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#64748B]">
              <span>
                Showing {paginatedCustomers.length} of {filteredCustomers.length} customers
              </span>
              <div className="flex items-center gap-1.5">
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setPage(num)}
                    className={`w-7 h-7 rounded-lg font-semibold cursor-pointer transition-colors ${
                      page === num
                        ? "bg-[#F97316] text-white"
                        : "bg-white border border-[#E2E8F0] text-[#0F172A] hover:bg-[#FFF7ED]"
                    }`}
                  >
                    {num}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </>
      )}

      {/* View Customer Modal */}
      {viewingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md bg-white border border-[#E2E8F0] rounded-2xl shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2E8F0]">
              <h2 className="text-lg font-bold text-[#0F172A]">Customer Details</h2>
              <button
                type="button"
                onClick={() => setViewingUser(null)}
                className="w-8 h-8 rounded-lg border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-sm">
              <div className="flex items-center gap-3">
                <span className="w-11 h-11 rounded-full bg-[#FFEDD5] text-[#EA580C] text-sm font-bold flex items-center justify-center">
                  {viewingUser.initials}
                </span>
                <div>
                  <p className="font-bold text-[#0F172A] text-base">{viewingUser.name}</p>
                  <p className="text-xs text-[#64748B]">{viewingUser.email}</p>
                  <p className="font-mono text-xs text-[#64748B]">{viewingUser.code}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#E2E8F0]">
                <div>
                  <p className="text-xs text-[#64748B]">Phone</p>
                  <p className="font-medium text-[#0F172A]">{viewingUser.phone}</p>
                </div>
                <div>
                  <p className="text-xs text-[#64748B]">Location</p>
                  <p className="font-medium text-[#0F172A]">{viewingUser.location}</p>
                </div>
                <div>
                  <p className="text-xs text-[#64748B]">Bookings</p>
                  <p className="font-medium text-[#0F172A]" aria-live="polite">
                    {viewingUser.detailsLoading ? "Loading…" : viewingUser.bookings ?? "Unavailable"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#64748B]">Joined</p>
                  <p className="font-medium text-[#0F172A]">{viewingUser.joined}</p>
                </div>
              </div>
              <div className="pt-2 flex items-center justify-between border-t border-[#E2E8F0]">
                <Link
                  href="/admin/bookings"
                  className="text-xs font-semibold text-[#F97316] hover:text-[#EA580C]"
                >
                  View booking history →
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    const target = viewingUser;
                    setViewingUser(null);
                    setStatusModalUser(target);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-semibold cursor-pointer"
                >
                  Change status
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Change Customer Status Modal */}
      <ChangeStatusModal
        isOpen={Boolean(statusModalUser)}
        user={statusModalUser}
        onClose={() => setStatusModalUser(null)}
        onConfirm={handleConfirmStatusChange}
        submitting={submittingStatus}
      />
    </div>
  );
}
