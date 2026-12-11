"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Search,
  Eye,
  X,
  Star,
  Clock,
  CheckCircle2,
  AlertTriangle,
  FileText,
  ArrowLeft
} from "lucide-react";
import StatCard from "@/components/admin/StatCard";
import ChangeStatusModal from "@/components/admin/ChangeStatusModal";
import ProviderActivitySection from "@/components/admin/ProviderActivitySection";
import { apiClient } from "@/services/api";
import { providerService } from "@/services/providerService";
import { formatProviderCode } from "@/utils/adminResourceCode";

const VERIFICATION_BADGE = {
  "Not Submitted": { pill: "bg-[#F1F5F9] text-[#64748B]", dot: "bg-[#64748B]" },
  Pending: { pill: "bg-[#FFEDD5] text-[#B45309]", dot: "bg-[#F97316]" },
  "Under Review": { pill: "bg-[#FFEDD5] text-[#B45309]", dot: "bg-[#F97316]" },
  Verified: { pill: "bg-[#DCFCE7] text-[#15803D]", dot: "bg-[#15803D]" },
  Rejected: { pill: "bg-[#FEE2E2] text-[#DC2626]", dot: "bg-[#DC2626]" }
};

const STATUS_BADGE = {
  Active: { pill: "bg-[#DCFCE7] text-[#15803D]", dot: "bg-[#15803D]" },
  Pending: { pill: "bg-[#FFEDD5] text-[#EA580C]", dot: "bg-[#F97316]" },
  Inactive: { pill: "bg-[#F1F5F9] text-[#64748B]", dot: "bg-[#64748B]" },
  Restricted: { pill: "bg-[#FFEDD5] text-[#B45309]", dot: "bg-[#B45309]" },
  Suspended: { pill: "bg-[#FEE2E2] text-[#DC2626]", dot: "bg-[#DC2626]" }
};

function getInitials(firstName = "", lastName = "") {
  return `${firstName[0] || ""}${lastName[0] || ""}`.toUpperCase() || "PR";
}

const PAGE_SIZE = 12;
const EMPTY_PROVIDER_LIST = { total: 0, totalPages: 1, counts: {} };

function toProviderRow(item, legacyNames) {
  const names = Array.isArray(item.service_categories)
    ? item.service_categories.map((category) => category.name)
    : legacyNames?.[item.id] ?? [];

  return {
    id: item.id,
    code: formatProviderCode(item.id) || item.id,
    initials: getInitials(...(item.name || "").split(/\s+/, 2)),
    name: item.name || item.email || "Provider",
    city: item.city || "\u2014",
    type: item.provider_type,
    category: names.join(", ") || "\u2014",
    categoryNames: names,
    rating: item.rating_average ?? "\u2014",
    verification: item.verification_status,
    status: item.account_status,
    profileLoaded: false,
    experience: "\u2014",
    email: item.email,
    phone: "\u2014",
    skills: [],
    bio: "",
    documents: []
  };
}

async function readProviderPages(firstPage, params, isActive) {
  const items = [...firstPage.items];
  for (let nextPage = 2; isActive() && nextPage <= firstPage.total_pages; nextPage += 1) {
    const result = await providerService.listProviders({ ...params, page: nextPage });
    items.push(...result.items);
  }
  return Array.from(new Map(items.map((item) => [item.id, item])).values());
}

async function loadProviderList(params, { categoryName, isQueue, isActive }) {
  const result = await providerService.listProviders(params);
  const usesLegacyRows = result.items.some((item) => !Array.isArray(item.service_categories));
  if (!isActive()) return null;

  if (usesLegacyRows && params.category) {
    const legacyParams = { ...params, page: 1, limit: 50 };
    const [firstPage, { data: legacyNames }] = await Promise.all([
      providerService.listProviders(legacyParams),
      apiClient("/admin/provider-category-names")
    ]);
    const items = await readProviderPages(firstPage, legacyParams, isActive);
    const matching = items.map((item) => toProviderRow(item, legacyNames))
      .filter((provider) => provider.categoryNames.includes(categoryName));
    const offset = (params.page - 1) * params.limit;
    return {
      rows: matching.slice(offset, offset + params.limit),
      total: matching.length,
      totalPages: Math.max(1, Math.ceil(matching.length / params.limit)),
      counts: result.counts
    };
  }

  const names = usesLegacyRows ? await apiClient("/admin/provider-category-names") : null;
  const items = isQueue ? await readProviderPages(result, params, isActive) : result.items;
  return {
    rows: items.map((item) => toProviderRow(item, names?.data)),
    total: result.total,
    totalPages: result.total_pages,
    counts: result.counts
  };
}

export default function ManageProvidersSection({ onToast, openVerificationQueue = false }) {
  const [providerRecords, setProviderRecords] = useState([]);
  const [categories, setCategories] = useState([]);
  const [categoryError, setCategoryError] = useState("");
  const [list, setList] = useState(EMPTY_PROVIDER_LIST);
  const [reload, setReload] = useState(0);
  const [bookingCounts, setBookingCounts] = useState(null);
  const [bookingCountsError, setBookingCountsError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [subTab, setSubTab] = useState(openVerificationQueue ? "Pending verification" : "All");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [page, setPage] = useState(1);
  const isQueue = subTab === "Pending verification";
  const categoryName = categories.find((category) => category.id === categoryFilter)?.name;
  const providerType = subTab === "Individual" || subTab === "Business" ? subTab : "";
  const listPage = isQueue ? 1 : page;
  const listCategory = isQueue ? "" : categoryFilter;
  const listStatus = isQueue || statusFilter === "All" ? "" : statusFilter;
  const listSearch = isQueue ? "" : search.trim();

  const [viewingProvider, setViewingProvider] = useState(null);
  const [statusModalProvider, setStatusModalProvider] = useState(null);
  const [submittingStatus, setSubmittingStatus] = useState(false);

  const [queueSearch, setQueueSearch] = useState("");
  const [queueTypeFilter, setQueueTypeFilter] = useState("All");
  const [queueSort, setQueueSort] = useState("oldest");
  const [selectedQueueId, setSelectedQueueId] = useState(null);
  const [docDecisions, setDocDecisions] = useState({});
  const [checklist, setChecklist] = useState({
    identity: false,
    qualification: false,
    contact: false
  });
  const [internalNote, setInternalNote] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadProviders() {
      setLoading(true);
      setError("");
      try {
        const params = {
          type: providerType,
          status: listStatus,
          category: listCategory,
          search: listSearch,
          page: listPage,
          limit: isQueue ? 50 : PAGE_SIZE
        };
        const result = await loadProviderList(params, { categoryName, isQueue, isActive: () => active });
        if (!active || !result) return;
        if (!isQueue && listPage > result.totalPages) {
          setPage(result.totalPages);
          return;
        }
        const { rows, total, totalPages, counts } = result;
        setProviderRecords(rows);
        setList({ total, totalPages, counts: counts ?? {} });
      } catch (err) {
        if (active) {
          setError(err.message || "Failed to load providers.");
          setProviderRecords([]);
          setList(EMPTY_PROVIDER_LIST);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    const timer = setTimeout(loadProviders, listSearch ? 250 : 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [categoryName, isQueue, listCategory, listPage, listSearch, listStatus, providerType, reload]);

  useEffect(() => {
    let active = true;
    apiClient("/admin/provider-booking-counts")
      .then(({ data }) => {
        if (active) setBookingCounts(data);
      })
      .catch(() => {
        if (active) setBookingCountsError(true);
      });

    apiClient("/providers/categories")
      .then(({ data }) => {
        if (!Array.isArray(data)) throw new Error("Provider categories were not returned.");
        if (active) setCategories(data);
      })
      .catch((err) => {
        if (active) setCategoryError(err.message || "Unable to load active categories.");
      });

    return () => {
      active = false;
    };
  }, []);

  const counts = {
    All: list.counts.all,
    Individual: list.counts.individual,
    Business: list.counts.business,
    "Pending verification": isQueue
      ? providerRecords.filter((provider) => ["Pending", "Under Review"].includes(provider.verification)).length
      : list.counts.pending_verification
  };

  const pendingQueue = useMemo(() => {
    const q = queueSearch.trim().toLowerCase();
    const queue = providerRecords
      .filter((p) => p.verification === "Pending" || p.verification === "Under Review")
      .filter((p) => (queueTypeFilter === "All" ? true : p.type === queueTypeFilter))
      .filter((p) => {
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.city.toLowerCase().includes(q)
        );
      });
    return queueSort === "oldest" ? queue.reverse() : queue;
  }, [providerRecords, queueSearch, queueTypeFilter, queueSort]);

  const selectedPending =
    pendingQueue.find((p) => p.id === selectedQueueId) || pendingQueue[0] || null;

  const profileTarget = viewingProvider || (subTab === "Pending verification" ? selectedPending : null);
  const profileTargetId = profileTarget?.id;
  const profileLoaded = profileTarget?.profileLoaded;

  useEffect(() => {
    if (!profileTargetId || profileLoaded) return;

    let active = true;
    providerService
      .getProviderDetail(profileTargetId)
      .then((profile) => {
        if (!active) return;
        const years = profile.years_of_experience;
        const patch = {
          profileLoaded: true,
          type: profile.provider_type,
          city: profile.city || "\u2014",
          experience: years == null ? "\u2014" : `${years} ${years === 1 ? "year" : "years"}`,
          bio: profile.bio || "",
          phone: profile.phone_number || "\u2014",
          verification: profile.verification_status,
          status: profile.account_status,
          rating: profile.rating_average ?? "\u2014",
          documents: (profile.documents || []).map((doc) => ({
            id: doc.id,
            name: doc.label || doc.document_type,
            uploaded: doc.uploaded_at
              ? new Date(doc.uploaded_at).toLocaleDateString("en-GB")
              : "\u2014",
            state: "pending"
          }))
        };

        setProviderRecords((prev) =>
          prev.map((p) => (p.id === profileTargetId ? { ...p, ...patch } : p))
        );
        setViewingProvider((prev) =>
          prev && prev.id === profileTargetId ? { ...prev, ...patch } : prev
        );
      })
      .catch((err) => {
        if (!active) return;
        const message = err.message || "Failed to load provider details.";
        setError(message);
        setViewingProvider((prev) =>
          prev?.id === profileTargetId ? { ...prev, documentError: message } : prev
        );
      });

    return () => {
      active = false;
    };
  }, [profileTargetId, profileLoaded]);

  const handleOpenDocument = async (providerId, documentId) => {
    try {
      await providerService.openDocument(providerId, documentId);
    } catch (err) {
      onToast(err.message || "Unable to open document.");
    }
  };

  const handleSelectQueueProvider = (prov) => {
    setSelectedQueueId(prov?.id ?? null);
    setDocDecisions({});
    setChecklist({ identity: false, qualification: false, contact: false });
    setInternalNote("");
  };

  const handleSetDocState = (docId, state) => {
    setDocDecisions((prev) => ({ ...prev, [docId]: state }));
  };

  const canReview = Boolean(selectedPending?.profileLoaded && selectedPending.documents.length > 0);
  const allDocsMarkedValid = selectedPending
    ? selectedPending.documents.every(
        (d) => (docDecisions[d.id] ?? d.state) === "valid"
      )
    : false;
  const allChecksTicked = checklist.identity && checklist.qualification && checklist.contact;
  const canApprove = Boolean(canReview && allDocsMarkedValid && allChecksTicked);

  const handleVerificationDecision = async (action) => {
    if (!canReview || submittingReview || (action === "approve" && !canApprove)) return;
    const reason = internalNote.trim();
    if (action === "reject" && reason.length < 3) {
      onToast("Enter a reason of at least 3 characters so the provider knows what to fix.");
      return;
    }

    setSubmittingReview(true);
    try {
      const result = await providerService.reviewVerification(selectedPending.id, { action, reason });
      setProviderRecords((prev) =>
        prev.map((provider) => provider.id === selectedPending.id
          ? { ...provider, verification: result.verification_status, status: result.account_status }
          : provider)
      );

      onToast(action === "approve"
        ? `${selectedPending.name} verified.`
        : `${selectedPending.name} verification rejected.`);
      setDocDecisions({});
      setChecklist({ identity: false, qualification: false, contact: false });
      setInternalNote("");
    } catch (err) {
      onToast(err.message || "Failed to submit verification decision.");
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleConfirmProviderStatus = async ({ status, reason }) => {
    if (!statusModalProvider || submittingStatus) return;

    const providerId = statusModalProvider.id;
    setSubmittingStatus(true);
    try {
      const updatedProvider = await providerService.changeProviderStatus(providerId, { status, reason });
      setProviderRecords((prev) =>
        prev.map((provider) => provider.id === providerId
          ? { ...provider, status: updatedProvider.account_status }
          : provider)
      );
      setStatusModalProvider(null);
      setReload((value) => value + 1);
      onToast(`Provider status updated to ${updatedProvider.account_status}.`);
    } catch (err) {
      onToast(err.message || "Failed to update provider status.");
    } finally {
      setSubmittingStatus(false);
    }
  };

  const approvedCount = providerRecords.filter((p) => p.verification === "Verified").length;
  const rejectedCount = providerRecords.filter((p) => p.verification === "Rejected").length;

  if (subTab === "Pending verification") {
    return (
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <button
              type="button"
              onClick={() => { handleSelectQueueProvider(null); setSubTab("All"); }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F97316] hover:text-[#EA580C] cursor-pointer mb-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Manage Providers
            </button>
            <h2 className="text-xl font-bold text-[#0F172A]">
              Pending <span className="text-[#F97316]">Verification</span>
            </h2>
            <p className="text-xs text-[#64748B]">
              Review newly registered providers before they can appear in the marketplace.
            </p>
          </div>

          <select
            aria-label="Sort verification queue"
            value={queueSort}
            onChange={(e) => setQueueSort(e.target.value)}
            className="rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] focus:outline-none focus:border-[#F97316]"
          >
            <option value="oldest">Oldest first</option>
            <option value="newest">Newest first</option>
          </select>
        </div>

        {error && <p role="alert" className="text-sm text-[#DC2626]">{error}</p>}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Awaiting review"
            value={loading ? "\u2014" : counts["Pending verification"]}
            change="In the queue now"
            changeTone="neutral"
            icon={Clock}
          />
          <StatCard
            title="Total providers"
            value={counts.All ?? "\u2014"}
            change="Registered accounts"
            changeTone="neutral"
            icon={Clock}
          />
          <StatCard
            title="Approved"
            value={loading ? "\u2014" : approvedCount}
            change="Providers verified"
            icon={CheckCircle2}
          />
          <StatCard
            title="Rejected"
            value={loading ? "\u2014" : rejectedCount}
            change="Did not pass review"
            changeTone="danger"
            icon={AlertTriangle}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 bg-white border border-[#E2E8F0] rounded-2xl p-4 shadow-sm flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0F172A]">Verification queue</h3>
              <span className="px-2 py-0.5 rounded-full bg-[#FFEDD5] text-[#EA580C] text-[11px] font-semibold">
                {pendingQueue.length} pending
              </span>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={queueSearch}
                onChange={(e) => setQueueSearch(e.target.value)}
                placeholder="Search provider..."
                className="w-full rounded-xl border border-[#E2E8F0] pl-8 pr-3 py-2 text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#F97316]"
              />
            </div>

            <div className="flex items-center gap-1.5">
              {["All", "Individual", "Business"].map((typeKey) => (
                <button
                  key={typeKey}
                  type="button"
                  onClick={() => setQueueTypeFilter(typeKey)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                    queueTypeFilter === typeKey
                      ? "bg-[#F97316] text-white"
                      : "bg-[#FFF7ED] text-[#64748B] hover:text-[#0F172A]"
                  }`}
                >
                  {typeKey}
                </button>
              ))}
            </div>

            <div className="divide-y divide-[#E2E8F0] -mx-1">
              {pendingQueue.length === 0 ? (
                <p className="py-8 text-center text-xs text-[#64748B]">
                  No providers awaiting verification.
                </p>
              ) : (
                pendingQueue.map((prov) => {
                  const isSelected = selectedPending?.id === prov.id;
                  return (
                    <button
                      key={prov.id}
                      type="button"
                      onClick={() => handleSelectQueueProvider(prov)}
                      className={`w-full text-left px-3 py-3 rounded-xl flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        isSelected ? "bg-[#FFF7ED]" : "hover:bg-[#FFF7ED]/50"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-8 h-8 rounded-full bg-[#FFEDD5] text-[#EA580C] text-xs font-bold flex items-center justify-center shrink-0">
                          {prov.initials}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#0F172A] truncate">
                            {prov.name}
                          </p>
                          <p className="text-[11px] text-[#64748B] truncate">
                            {prov.category} · {prov.type} · {prov.city}
                          </p>
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div className="lg:col-span-8 bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-sm">
            {!selectedPending ? (
              <p className="py-16 text-center text-sm text-[#64748B]">
                Select a provider from the queue to review their profile and documents.
              </p>
            ) : (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-5 border-b border-[#E2E8F0]">
                  <div className="flex items-start gap-3">
                    <span className="w-11 h-11 rounded-full bg-[#FFEDD5] text-[#EA580C] text-sm font-bold flex items-center justify-center shrink-0">
                      {selectedPending.initials}
                    </span>
                    <div>
                      <h3 className="text-lg font-bold text-[#0F172A]">
                        {selectedPending.name}
                      </h3>
                      <p className="text-xs text-[#64748B]">
                        {selectedPending.code} · {selectedPending.type} provider
                      </p>
                      <span className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FFEDD5] text-[#B45309] text-[11px] font-semibold">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#F97316]" />
                        {selectedPending.verification === "Under Review"
                          ? "Under Review"
                          : "Pending Verification"}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={!canReview || submittingReview}
                      onClick={() => handleVerificationDecision("reject")}
                      className="px-3.5 py-2 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                    >
                      Reject
                    </button>
                    <button
                      type="button"
                      disabled={!canApprove || submittingReview}
                      onClick={() => handleVerificationDecision("approve")}
                      className="px-4 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-xs font-semibold text-white cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      Approve
                    </button>
                  </div>
                </div>

                <div className="space-y-3">
                  <h4 className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                    Profile
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-2 gap-x-6 text-sm">
                    <div className="flex justify-between sm:justify-start sm:gap-4">
                      <span className="text-[#64748B] w-28">Category</span>
                      <span className="font-medium text-[#0F172A]">{selectedPending.category}</span>
                    </div>
                    <div className="flex justify-between sm:justify-start sm:gap-4">
                      <span className="text-[#64748B] w-28">Service area</span>
                      <span className="font-medium text-[#0F172A]">
                        {selectedPending.city} &amp; surrounding areas
                      </span>
                    </div>
                    <div className="flex justify-between sm:justify-start sm:gap-4">
                      <span className="text-[#64748B] w-28">Experience</span>
                      <span className="font-medium text-[#0F172A]">{selectedPending.experience}</span>
                    </div>
                    <div className="flex justify-between sm:justify-start sm:gap-4">
                      <span className="text-[#64748B] w-28">Email</span>
                      <span className="font-medium text-[#0F172A]">{selectedPending.email}</span>
                    </div>
                    <div className="flex justify-between sm:justify-start sm:gap-4">
                      <span className="text-[#64748B] w-28">Phone</span>
                      <span className="font-medium text-[#0F172A]">{selectedPending.phone}</span>
                    </div>
                  </div>
                  {selectedPending.skills.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {selectedPending.skills.map((skill) => (
                        <span
                          key={skill}
                          className="px-2.5 py-1 rounded-full bg-[#FFF7ED] border border-[#FFEDD5] text-xs font-medium text-[#EA580C]"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  )}
                  {selectedPending.bio && (
                    <p className="text-xs text-[#64748B]">{selectedPending.bio}</p>
                  )}
                </div>

                <div className="space-y-3 pt-4 border-t border-[#E2E8F0]">
                  <h4 className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                    Uploaded Documents
                  </h4>
                  {selectedPending.documents.length === 0 ? (
                    <p className="text-xs text-[#64748B]">No documents uploaded yet.</p>
                  ) : (
                    <div className="space-y-2.5">
                      {selectedPending.documents.map((doc) => {
                        const decision = docDecisions[doc.id] ?? doc.state;
                        return (
                          <div
                            key={doc.id}
                            className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl border border-[#E2E8F0] bg-[#FFF7ED]/30"
                          >
                            <div className="flex items-center gap-3">
                              <span className="w-8 h-8 rounded-lg bg-[#FFEDD5] text-[#EA580C] flex items-center justify-center">
                                <FileText className="w-4 h-4" />
                              </span>
                              <div>
                                <p className="text-sm font-semibold text-[#0F172A]">{doc.name}</p>
                                <p className="text-[11px] text-[#64748B]">
                                  Uploaded {doc.uploaded}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleOpenDocument(selectedPending.id, doc.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#FFF7ED] text-xs font-semibold text-[#0F172A] cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5 text-[#64748B]" />
                                View
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSetDocState(doc.id, "valid")}
                                className={`px-2.5 py-1 rounded-lg border text-xs font-semibold cursor-pointer ${
                                  decision === "valid"
                                    ? "bg-[#DCFCE7] border-[#15803D] text-[#15803D]"
                                    : "bg-white border-[#E2E8F0] text-[#0F172A]"
                                }`}
                              >
                                Valid
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSetDocState(doc.id, "invalid")}
                                className={`px-2.5 py-1 rounded-lg border text-xs font-semibold cursor-pointer ${
                                  decision === "invalid"
                                    ? "bg-[#FEE2E2] border-[#DC2626] text-[#DC2626]"
                                    : "bg-white border-[#E2E8F0] text-[#0F172A]"
                                }`}
                              >
                                Invalid
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="space-y-2.5 pt-4 border-t border-[#E2E8F0]">
                  <h4 className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                    Verification Checklist
                  </h4>
                  <label className="flex items-center gap-2.5 text-sm text-[#0F172A] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checklist.identity}
                      onChange={(e) =>
                        setChecklist((c) => ({ ...c, identity: e.target.checked }))
                      }
                      className="w-4 h-4 accent-[#F97316] rounded"
                    />
                    Identity matches the submitted ID
                  </label>
                  <label className="flex items-center gap-2.5 text-sm text-[#0F172A] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checklist.qualification}
                      onChange={(e) =>
                        setChecklist((c) => ({ ...c, qualification: e.target.checked }))
                      }
                      className="w-4 h-4 accent-[#F97316] rounded"
                    />
                    Qualification / registration is valid
                  </label>
                  <label className="flex items-center gap-2.5 text-sm text-[#0F172A] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checklist.contact}
                      onChange={(e) =>
                        setChecklist((c) => ({ ...c, contact: e.target.checked }))
                      }
                      className="w-4 h-4 accent-[#F97316] rounded"
                    />
                    Contact details confirmed
                  </label>
                  <p className="text-[11px] text-[#64748B]">
                    Mark every document as valid and tick all checks to enable approval.
                  </p>
                </div>

                <div className="space-y-1.5 pt-4 border-t border-[#E2E8F0]">
                  <label htmlFor="provider-rejection-reason" className="block text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                    Rejection reason
                  </label>
                  <textarea
                    id="provider-rejection-reason"
                    rows={2}
                    maxLength={500}
                    value={internalNote}
                    onChange={(e) => setInternalNote(e.target.value)}
                    placeholder="Explain what the provider needs to fix..."
                    className="w-full rounded-xl border border-[#E2E8F0] px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#F97316] resize-none"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {categoryError && (
        <p role="status" className="text-sm text-[#B45309]">{categoryError}</p>
      )}
      {bookingCountsError && (
        <p role="status" className="text-sm text-[#B45309]">Booking counts are unavailable.</p>
      )}
      {error && (
        <div className="px-4 py-3 rounded-xl bg-[#FEE2E2] border border-[#FCA5A5] text-sm font-medium text-[#DC2626]">
          {error}
        </div>
      )}

      <div className="bg-white border border-[#E2E8F0] rounded-2xl shadow-sm overflow-hidden">
        <div className="px-4 pt-3 border-b border-[#E2E8F0] flex flex-wrap items-center gap-4">
          {["All", "Individual", "Business", "Pending verification"].map((tabKey) => {
            const label = tabKey === "All" ? "All providers" : tabKey;
            const active = subTab === tabKey;
            return (
              <button
                key={tabKey}
                type="button"
                onClick={() => {
                  setSubTab(tabKey);
                  setPage(1);
                }}
                className={`pb-3 text-sm font-semibold border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 ${
                  active
                    ? "border-[#F97316] text-[#0F172A]"
                    : "border-transparent text-[#64748B] hover:text-[#0F172A]"
                }`}
              >
                <span>{label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[11px] font-bold ${
                    active
                      ? "bg-[#FFEDD5] text-[#EA580C]"
                      : "bg-[#F1F5F9] text-[#64748B]"
                  }`}
                >
                  {counts[tabKey] ?? "\u2014"}
                </span>
              </button>
            );
          })}
        </div>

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
              placeholder="Search by name, email or city..."
              className="w-full rounded-xl border border-[#E2E8F0] pl-10 pr-3.5 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#F97316]"
            />
          </div>

          <select
            aria-label="Filter provider status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-sm font-medium text-[#0F172A] focus:outline-none focus:border-[#F97316]"
          >
            <option value="All">All statuses</option>
            <option value="Active">Active</option>
            <option value="Pending">Pending</option>
            <option value="Restricted">Restricted</option>
            <option value="Suspended">Suspended</option>
            <option value="Inactive">Inactive</option>
          </select>

          <select
            aria-label="Filter provider category"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-sm font-medium text-[#0F172A] focus:outline-none focus:border-[#F97316]"
          >
            <option value="">All categories</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>{category.name}</option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#FFF7ED]/40 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                <th className="py-3 px-4">Provider</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Rating</th>
                <th className="py-3 px-4">Bookings</th>
                <th className="py-3 px-4">Verification</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] text-sm">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-[#64748B]">
                    Loading providers...
                  </td>
                </tr>
              ) : providerRecords.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-[#64748B]">
                    No providers found.
                  </td>
                </tr>
              ) : (
                providerRecords.map((p) => {
                  const verBadge = VERIFICATION_BADGE[p.verification] || VERIFICATION_BADGE.Pending;
                  const stBadge = STATUS_BADGE[p.status] || STATUS_BADGE.Active;
                  return (
                    <tr key={p.id} className="hover:bg-[#FFF7ED]/40 transition-colors">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <span className="w-8 h-8 rounded-full bg-[#FFEDD5] text-[#EA580C] text-xs font-bold flex items-center justify-center shrink-0">
                            {p.initials}
                          </span>
                          <div>
                            <div className="font-semibold text-[#0F172A]">{p.name}</div>
                            <div className="text-xs text-[#64748B]">
                              {p.code} · {p.city}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-[#0F172A] whitespace-nowrap">{p.type}</td>
                      <td className="py-3 px-4 text-[#0F172A] whitespace-nowrap">{p.category}</td>
                      <td className="py-3 px-4 font-semibold text-[#0F172A] whitespace-nowrap">
                        <span className="inline-flex items-center gap-1">
                          <Star className="w-3.5 h-3.5 fill-[#F97316] text-[#F97316]" />
                          {p.rating}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-semibold text-[#0F172A] whitespace-nowrap">
                        {bookingCounts ? (bookingCounts[p.id] ?? 0) : "\u2014"}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${verBadge.pill}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${verBadge.dot}`} />
                          {p.verification}
                        </span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${stBadge.pill}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${stBadge.dot}`} />
                          {p.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setViewingProvider(p)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] hover:border-[#F97316] text-xs font-semibold text-[#0F172A] cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5 text-[#64748B]" />
                            View
                          </button>
                          <button
                            type="button"
                            onClick={() => setStatusModalProvider(p)}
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

        <div className="px-4 py-3 border-t border-[#E2E8F0] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#64748B]">
          <span>
            Showing {providerRecords.length} of {list.total} providers
          </span>
          <nav aria-label="Provider pages" className="flex items-center gap-2">
            <button type="button" disabled={loading || page <= 1} onClick={() => setPage(page - 1)} className="rounded-lg border px-2.5 py-1.5 disabled:opacity-50">
              Previous
            </button>
            <span>Page {page} of {list.totalPages}</span>
            <button type="button" disabled={loading || page >= list.totalPages} onClick={() => setPage(page + 1)} className="rounded-lg border px-2.5 py-1.5 disabled:opacity-50">
              Next
            </button>
          </nav>
        </div>
      </div>

      {viewingProvider && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md bg-white border border-[#E2E8F0] rounded-2xl shadow-xl max-h-[calc(100dvh-2rem)] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2E8F0]">
              <h2 className="text-lg font-bold text-[#0F172A]">Provider Details</h2>
              <button
                type="button"
                onClick={() => setViewingProvider(null)}
                className="w-8 h-8 rounded-lg border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-sm">
              <div className="flex items-center gap-3">
                <span className="w-11 h-11 rounded-full bg-[#FFEDD5] text-[#EA580C] text-sm font-bold flex items-center justify-center">
                  {viewingProvider.initials}
                </span>
                <div>
                  <p className="font-bold text-[#0F172A] text-base">{viewingProvider.name}</p>
                  <p className="text-xs text-[#64748B]">
                    {viewingProvider.code} · {viewingProvider.type} · {viewingProvider.city}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#E2E8F0]">
                <div>
                  <p className="text-xs text-[#64748B]">Category</p>
                  <p className="font-medium text-[#0F172A]">{viewingProvider.category}</p>
                </div>
                <div>
                  <p className="text-xs text-[#64748B]">Rating</p>
                  <p className="font-medium text-[#0F172A]">★ {viewingProvider.rating}</p>
                </div>
                <div>
                  <p className="text-xs text-[#64748B]">Email</p>
                  <p className="font-medium text-[#0F172A]">{viewingProvider.email}</p>
                </div>
                <div>
                  <p className="text-xs text-[#64748B]">Phone</p>
                  <p className="font-medium text-[#0F172A]">{viewingProvider.phone}</p>
                </div>
              </div>
              <ProviderActivitySection key={viewingProvider.id} providerId={viewingProvider.id} />
              <section className="space-y-2 border-t border-[#E2E8F0] pt-3">
                <h3 className="font-semibold text-[#0F172A]">Verification documents</h3>
                {viewingProvider.documentError ? (
                  <p role="alert" className="text-xs text-[#DC2626]">{viewingProvider.documentError}</p>
                ) : !viewingProvider.profileLoaded ? (
                  <p role="status" className="text-xs text-[#64748B]">Loading documents...</p>
                ) : viewingProvider.documents.length === 0 ? (
                  <p className="text-xs text-[#64748B]">No documents submitted yet.</p>
                ) : (
                  <ul className="space-y-2">
                    {viewingProvider.documents.map((doc) => (
                      <li key={doc.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] px-3 py-2">
                        <div>
                          <p className="text-sm font-medium text-[#0F172A]">{doc.name}</p>
                          <p className="text-xs text-[#64748B]">Uploaded {doc.uploaded}</p>
                        </div>
                        <button
                          type="button"
                          aria-label={`Open ${doc.name}`}
                          onClick={() => handleOpenDocument(viewingProvider.id, doc.id)}
                          className="rounded-lg border border-[#E2E8F0] px-2.5 py-1.5 text-xs font-semibold text-[#EA580C] hover:bg-[#FFF7ED]"
                        >
                          Open
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              <div className="pt-2 flex items-center justify-between border-t border-[#E2E8F0]">
                {["Pending", "Under Review"].includes(viewingProvider.verification) ? (
                  <button
                    type="button"
                    onClick={() => {
                      handleSelectQueueProvider(viewingProvider);
                      setViewingProvider(null);
                      setSubTab("Pending verification");
                    }}
                    className="text-xs font-semibold text-[#F97316] hover:text-[#EA580C] cursor-pointer"
                  >
                    Open verification review →
                  </button>
                ) : (
                  <span className="text-xs text-[#64748B]">
                    Verification: {viewingProvider.verification}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const target = viewingProvider;
                    setViewingProvider(null);
                    setStatusModalProvider(target);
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

      <ChangeStatusModal
        isOpen={Boolean(statusModalProvider)}
        user={statusModalProvider}
        entityType="provider"
        onClose={() => setStatusModalProvider(null)}
        onConfirm={handleConfirmProviderStatus}
        submitting={submittingStatus}
      />
    </div>
  );
}
