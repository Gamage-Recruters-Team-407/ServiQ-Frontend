
"use client";

import { useEffect, useState } from "react";
import { commissionService } from "../../../services/commissionService";
import CommissionRuleModal from "../../../components/admin/CommissionRuleModal";
import CommissionCalculator from "../../../components/admin/CommissionCalculator";
import CommissionTransactions from "../../../components/admin/CommissionTransactions";
import styles from "./CommissionManagement.module.css";

const PAGE_LIMIT = 10;

export default function AdminCommissionsPage() {
  const [rules, setRules] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRules, setTotalRules] = useState(0);
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [updatingId, setUpdatingId] = useState(null);

  useEffect(() => {
    let active = true;

    const fetchRules = async () => {
      try {
        setError("");

        const params = {
          page,
          limit: PAGE_LIMIT
        };

        if (statusFilter) {
          params.status = statusFilter;
        }

        const response = await commissionService.getRules(params);

        if (!active) return;

        const items = Array.isArray(response.data)
          ? response.data
          : [];

        setRules(items);

        const meta = response.meta || {};
        const total = Number(
          meta.total ?? meta.totalItems ?? items.length
        );

        setTotalRules(total);

        setTotalPages(
          Math.max(
            1,
            Number(
              meta.totalPages ?? Math.ceil(total / PAGE_LIMIT)
            )
          )
        );
      } catch (err) {
        if (active) {
          setError(
            err.message || "Unable to load commission rules."
          );
          setRules([]);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    fetchRules();

    return () => {
      active = false;
    };
  }, [page, statusFilter, refreshKey]);

  const openCreateModal = () => {
    setEditingRule(null);
    setModalOpen(true);
  };

  const openEditModal = (rule) => {
    setEditingRule(rule);
    setModalOpen(true);
  };

  const handleModalSuccess = async () => {
    setRefreshKey((previous) => previous + 1);
  };

  const handleStatusChange = async (rule) => {
    const newStatus =
      rule.rule_status === "Active" ? "Inactive" : "Active";

    const confirmed = window.confirm(
      `Are you sure you want to ${newStatus.toLowerCase()} this commission rule?`
    );

    if (!confirmed) return;

    try {
      setUpdatingId(rule._id);
      setError("");

      await commissionService.updateRuleStatus(
        rule._id,
        newStatus
      );

      setRefreshKey((previous) => previous + 1);
    } catch (err) {
      setError(
        err.message || "Unable to update rule status."
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const formatDate = (date) => {
    if (!date) return "No end date";

    return new Date(date).toLocaleDateString();
  };

  const getCategoryName = (category) => {
    if (!category) return "All Categories";

    if (typeof category === "object") {
      return category.name || "Category";
    }

    return "Specific Category";
  };

  const getStatusClass = (status) => {
    const statusClasses = {
      Active: styles.active,
      Inactive: styles.inactive,
      Draft: styles.draft,
      Archived: styles.archived
    };

    return statusClasses[status] || styles.draft;
  };

  return (
    <div className={styles.page}>
      {/* Page Header */}
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>
            Commission Rule Management
          </h1>

          <p className={styles.subtitle}>
            Configure and manage marketplace commission rules (SRS §17.3).
          </p>
        </div>

        <button
          type="button"
          className={styles.primaryButton}
          onClick={openCreateModal}
        >
          + Create Commission Rule
        </button>
      </div>

      {/* Commission Calculation */}
      <CommissionCalculator />

      {/* Commission Transaction Records */}
      <CommissionTransactions />

      {/* Summary and Filter */}
      <div className={styles.summaryCard}>
        <div>
          <p className={styles.summaryLabel}>
            Total Commission Rules
          </p>

          <h2 className={styles.totalCount}>
            {totalRules}
          </h2>
        </div>

        <div>
          <label
            htmlFor="commission-status-filter"
            className={styles.filterLabel}
          >
            Filter by Status
          </label>

          <select
            id="commission-status-filter"
            className={styles.filterSelect}
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value);
              setPage(1);
              setLoading(true);
            }}
          >
            <option value="">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
            <option value="Draft">Draft</option>
            <option value="Archived">Archived</option>
          </select>
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className={styles.error} role="alert">
          {error}
        </div>
      )}

      {/* Commission Rules Table */}
      <div className={styles.tableCard}>
        <h3 className={styles.sectionTitle}>
          Commission Rules
        </h3>

        {loading ? (
          <div className={styles.loadingState}>
            Loading commission rules...
          </div>
        ) : rules.length === 0 ? (
          <div className={styles.emptyState}>
            <h3 className={styles.emptyTitle}>
              No Commission Rules Found
            </h3>

            <p>
              Create a commission rule to get started.
            </p>
          </div>
        ) : (
          <table className={styles.table}>
            <thead>
              <tr>
                {[
                  "Rule Name",
                  "Type",
                  "Rate / Amount",
                  "Category",
                  "Effective Period",
                  "Status",
                  "Actions"
                ].map((heading) => (
                  <th key={heading}>
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {rules.map((rule) => (
                <tr key={rule._id}>
                  <td>
                    <div className={styles.ruleName}>
                      {rule.rule_name}
                    </div>

                    {rule.description && (
                      <p className={styles.description}>
                        {rule.description}
                      </p>
                    )}
                  </td>

                  <td>
                    {rule.commission_type}
                  </td>

                  <td>
                    {rule.commission_type === "Percentage"
                      ? `${rule.rate_or_fixed_amount}%`
                      : rule.rate_or_fixed_amount}
                  </td>

                  <td>
                    {getCategoryName(rule.category_id)}
                  </td>

                  <td>
                    <div>
                      {formatDate(rule.effective_start)}
                    </div>

                    <small className={styles.dateSubtext}>
                      To: {formatDate(rule.effective_end)}
                    </small>
                  </td>

                  <td>
                    <span
                      className={`${styles.status} ${getStatusClass(
                        rule.rule_status
                      )}`}
                    >
                      {rule.rule_status}
                    </span>
                  </td>

                  <td>
                    <div className={styles.actions}>
                      {rule.rule_status !== "Archived" && (
                        <button
                          type="button"
                          className={styles.secondaryButton}
                          onClick={() => openEditModal(rule)}
                        >
                          Edit
                        </button>
                      )}

                      {rule.rule_status !== "Archived" && (
                        <button
                          type="button"
                          className={styles.secondaryButton}
                          disabled={updatingId === rule._id}
                          onClick={() => handleStatusChange(rule)}
                        >
                          {updatingId === rule._id
                            ? "Updating..."
                            : rule.rule_status === "Active"
                              ? "Deactivate"
                              : "Activate"}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {/* Pagination */}
        {!loading && rules.length > 0 && (
          <div className={styles.pagination}>
            <span>
              Page {page} of {totalPages}
            </span>

            <div className={styles.paginationActions}>
              <button
                type="button"
                className={styles.secondaryButton}
                disabled={page <= 1}
                onClick={() => {
                  setPage((previous) => previous - 1);
                  setLoading(true);
                }}
              >
                Previous
              </button>

              <button
                type="button"
                className={styles.secondaryButton}
                disabled={page >= totalPages}
                onClick={() => {
                  setPage((previous) => previous + 1);
                  setLoading(true);
                }}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      <CommissionRuleModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSuccess={handleModalSuccess}
        editingRule={editingRule}
      />
    </div>
  );
}
