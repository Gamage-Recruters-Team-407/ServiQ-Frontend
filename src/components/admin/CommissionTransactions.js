
"use client";

import { useEffect, useState } from "react";
import { commissionService } from "../../services/commissionService";
import styles from "./CommissionTransactions.module.css";

const PAGE_LIMIT = 10;

const STATUS_TRANSITIONS = {
  Pending: ["Calculated", "Cancelled"],
  Calculated: ["Confirmed", "Cancelled"],
  Confirmed: ["Applied", "Adjusted", "Reversed"],
  Applied: ["Adjusted", "Reversed"],
  Adjusted: ["Applied", "Reversed"],
  Reversed: [],
  Cancelled: []
};

const ADJUSTABLE_STATUSES = ["Confirmed", "Applied", "Adjusted"];

const formatAmount = (amount) =>
  Number(amount || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

const formatDate = (date) => {
  if (!date) return "—";
  return new Date(date).toLocaleString();
};

const shortId = (value) => {
  if (!value) return "—";

  const id = typeof value === "object" ? value._id : value;
  return id ? String(id).slice(-8).toUpperCase() : "—";
};

const getEffectiveAmount = (commission) =>
  commission.effective_commission_amount ??
  (Number(commission.commission_amount || 0) +
    Number(commission.adjustment_amount || 0));

export default function CommissionTransactions() {
  const [transactions, setTransactions] = useState([]);
  const [summary, setSummary] = useState(null);

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);

  const [filters, setFilters] = useState({
    status: "",
    provider_id: "",
    payment_id: "",
    booking_id: "",
    from: "",
    to: ""
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [updatingId, setUpdatingId] = useState(null);
  const [copiedId, setCopiedId] = useState(null);

  const [adjustmentTarget, setAdjustmentTarget] = useState(null);
  const [adjustmentAmount, setAdjustmentAmount] = useState("");
  const [adjustmentReason, setAdjustmentReason] = useState("");
  const [adjusting, setAdjusting] = useState(false);

  const [details, setDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);

  const handleCopyId = async (value) => {
  const fullId =
    typeof value === "object" ? value?._id : value;

  if (!fullId) return;

  try {
    await navigator.clipboard.writeText(String(fullId));
    setCopiedId(String(fullId));

    setTimeout(() => setCopiedId(null), 2000);
  } catch (error) {
    console.error("Failed to copy ID:", error);
  }
};

  // Fetch commission transactions
  useEffect(() => {
    let active = true;

    const loadTransactions = async () => {
      try {
        const params = {
          page,
          limit: PAGE_LIMIT
        };

        Object.entries(filters).forEach(([key, value]) => {
          if (value) {
            params[key] = value;
          }
        });

        const cleanFilters = Object.fromEntries(
          Object.entries(filters).filter(
            ([, value]) =>
              value !== "" && value !== null && value !== undefined
          )
        );

        const [listResponse, summaryResponse] = await Promise.all([
          commissionService.getCommissions(params),
          commissionService.getCommissionSummary(cleanFilters)
        ]);

        if (!active) return;

        const items = Array.isArray(listResponse.data)
          ? listResponse.data
          : [];

        setTransactions(items);

        const meta = listResponse.meta || {};
        const total = Number(
          meta.total ?? meta.totalItems ?? items.length
        );

        setTotalRecords(total);

        setTotalPages(
          Math.max(
            1,
            Number(
              meta.totalPages ?? Math.ceil(total / PAGE_LIMIT)
            )
          )
        );

        setSummary(summaryResponse.data || null);
        setError("");
      } catch (err) {
        if (active) {
          setError(
            err.message || "Unable to load commission transactions."
          );

          setTransactions([]);
          setSummary(null);
          setTotalRecords(0);
          setTotalPages(1);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadTransactions();

    return () => {
      active = false;
    };
  }, [page, filters, refreshKey]);

  // Handle filter changes
  const handleFilterChange = (event) => {
    const { name, value } = event.target;

    setLoading(true);
    setError("");

    setFilters((previous) => ({
      ...previous,
      [name]: value
    }));

    setPage(1);
  };

  // Clear all filters
  const clearFilters = () => {
    setLoading(true);
    setError("");

    setFilters({
      status: "",
      provider_id: "",
      payment_id: "",
      booking_id: "",
      from: "",
      to: ""
    });

    setPage(1);
  };

  // Refresh transactions
  const handleRefresh = () => {
    setLoading(true);
    setError("");
    setRefreshKey((previous) => previous + 1);
  };

  // Change commission status
  const handleStatusChange = async (commission, newStatus) => {
    if (!newStatus) return;

    let reason = "";

    if (newStatus === "Reversed") {
      reason = window.prompt(
        "Enter the reason for reversing this commission:"
      );

      if (!reason || reason.trim().length < 3) {
        window.alert(
          "A reason of at least 3 characters is required."
        );
        return;
      }
    }

    const confirmed = window.confirm(
      `Change commission status from ${commission.commission_status} to ${newStatus}?`
    );

    if (!confirmed) return;

    try {
      setUpdatingId(commission._id);
      setError("");

      await commissionService.updateCommissionStatus(
        commission._id,
        newStatus,
        reason
      );

      setLoading(true);
      setRefreshKey((previous) => previous + 1);
    } catch (err) {
      setError(
        err.message || "Unable to update commission status."
      );
    } finally {
      setUpdatingId(null);
    }
  };

  // Open adjustment modal
  const openAdjustment = (commission) => {
    setAdjustmentTarget(commission);
    setAdjustmentAmount("");
    setAdjustmentReason("");
    setError("");
  };

  // Close adjustment modal
  const closeAdjustment = () => {
    if (adjusting) return;

    setAdjustmentTarget(null);
    setAdjustmentAmount("");
    setAdjustmentReason("");
  };

  // Submit commission adjustment
  const submitAdjustment = async (event) => {
    event.preventDefault();

    const amount = Number(adjustmentAmount);

    if (!Number.isFinite(amount) || amount === 0) {
      setError("Enter a valid non-zero adjustment amount.");
      return;
    }

    if (adjustmentReason.trim().length < 3) {
      setError(
        "Adjustment reason must contain at least 3 characters."
      );
      return;
    }

    try {
      setAdjusting(true);
      setError("");

      await commissionService.adjustCommission(
        adjustmentTarget._id,
        amount,
        adjustmentReason.trim()
      );

      setAdjustmentTarget(null);
      setAdjustmentAmount("");
      setAdjustmentReason("");

      setLoading(true);
      setRefreshKey((previous) => previous + 1);
    } catch (err) {
      setError(
        err.message || "Unable to adjust commission."
      );
    } finally {
      setAdjusting(false);
    }
  };

  // Open transaction details
  const openDetails = async (commission) => {
    try {
      setDetailsLoading(true);
      setDetails(null);
      setError("");

      const response = await commissionService.getCommission(
        commission._id
      );

      setDetails(response.data);
    } catch (err) {
      setError(
        err.message || "Unable to load transaction details."
      );
    } finally {
      setDetailsLoading(false);
    }
  };

  // Close transaction details
  const closeDetails = () => {
    setDetails(null);
    setDetailsLoading(false);
  };

  const totals = summary?.totals || {};

  return (
    <section className={styles.container}>
      <div className={styles.header}>
        <div>
          <h2 className={styles.title}>
            Commission Transactions
          </h2>

          <p className={styles.subtitle}>
            Monitor, filter and manage commission transaction records.
          </p>
        </div>

        <button
          type="button"
          className={styles.refreshButton}
          onClick={handleRefresh}
          disabled={loading}
        >
          {loading ? "Loading..." : "↻ Refresh"}
        </button>
      </div>

      {/* Summary cards */}
      <div className={styles.summaryGrid}>
        <div className={styles.summaryCard}>
          <span className={styles.summaryLabel}>
            Total Transactions
          </span>

          <strong className={styles.summaryValue}>
            {totals.count ?? "—"}
          </strong>
        </div>

        <div className={styles.summaryCard}>
          <span className={styles.summaryLabel}>
            Gross Amount
          </span>

          <strong className={styles.summaryValue}>
            {totals.gross_amount !== undefined
              ? formatAmount(totals.gross_amount)
              : "—"}
          </strong>
        </div>

        <div className={styles.summaryCard}>
          <span className={styles.summaryLabel}>
            Total Commission
          </span>

          <strong className={styles.summaryValue}>
            {totals.effective_commission_amount !== undefined
              ? formatAmount(totals.effective_commission_amount)
              : "—"}
          </strong>
        </div>
      </div>

      {/* Filters */}
      <div className={styles.filterCard}>
        <div className={styles.filterHeader}>
          <h3>Search & Filters</h3>

          <button
            type="button"
            className={styles.clearButton}
            onClick={clearFilters}
          >
            Clear Filters
          </button>
        </div>

        <div className={styles.filterGrid}>
          <div className={styles.field}>
            <label htmlFor="transaction-status">
              Commission Status
            </label>

            <select
              id="transaction-status"
              name="status"
              value={filters.status}
              onChange={handleFilterChange}
            >
              <option value="">All Statuses</option>

              {Object.keys(STATUS_TRANSITIONS).map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.field}>
            <label htmlFor="provider-id">Provider ID</label>

            <input
              id="provider-id"
              name="provider_id"
              value={filters.provider_id}
              onChange={handleFilterChange}
              placeholder="Enter provider ID"
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="payment-id">Payment ID</label>

            <input
              id="payment-id"
              name="payment_id"
              value={filters.payment_id}
              onChange={handleFilterChange}
              placeholder="Enter payment ID"
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="booking-id">Booking ID</label>

            <input
              id="booking-id"
              name="booking_id"
              value={filters.booking_id}
              onChange={handleFilterChange}
              placeholder="Enter booking ID"
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="date-from">From Date</label>

            <input
              id="date-from"
              type="date"
              name="from"
              value={filters.from}
              onChange={handleFilterChange}
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="date-to">To Date</label>

            <input
              id="date-to"
              type="date"
              name="to"
              value={filters.to}
              onChange={handleFilterChange}
            />
          </div>
        </div>
      </div>

      {/* Error message */}
      {error && (
        <div className={styles.error} role="alert">
          {error}

          <button
            type="button"
            className={styles.dismissButton}
            onClick={() => setError("")}
            aria-label="Dismiss error"
          >
            ×
          </button>
        </div>
      )}

      {/* Transaction table */}
      <div className={styles.tableCard}>
        <div className={styles.tableHeader}>
          <div>
            <h3>Transaction Records</h3>
            <p>{totalRecords} records found</p>
          </div>
        </div>

        {loading ? (
          <div className={styles.stateMessage}>
            Loading commission transactions...
          </div>
        ) : transactions.length === 0 ? (
          <div className={styles.stateMessage}>
            <h3>No Commission Transactions Found</h3>
            <p>
              Try changing your filters or check again later.
            </p>
          </div>
        ) : (
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Payment ID</th>
                  <th>Booking ID</th>
                  <th>Provider ID</th>
                  <th>Gross Amount</th>
                  <th>Commission</th>
                  <th>Adjustment</th>
                  <th>Final Commission</th>
                  <th>Status</th>
                  <th>Calculated At</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {transactions.map((commission) => {
                  const allowedStatuses =
                    STATUS_TRANSITIONS[
                      commission.commission_status
                    ] || [];

                  const canAdjust = ADJUSTABLE_STATUSES.includes(
                    commission.commission_status
                  );

                  return (
                    <tr key={commission._id}>
                    <td className={styles.idCell}>
  <span>{shortId(commission.payment_id)}</span>
  <button
    type="button"
    className={styles.copyIdButton}
    onClick={() => handleCopyId(commission.payment_id)}
  >
    {copiedId === String(
      typeof commission.payment_id === "object"
        ? commission.payment_id?._id
        : commission.payment_id
    ) ? "Copied" : "Copy"}
  </button>
</td>

<td className={styles.idCell}>
  <span>{shortId(commission.booking_id)}</span>
  <button
    type="button"
    className={styles.copyIdButton}
    onClick={() => handleCopyId(commission.booking_id)}
  >
    {copiedId === String(
      typeof commission.booking_id === "object"
        ? commission.booking_id?._id
        : commission.booking_id
    ) ? "Copied" : "Copy"}
  </button>
</td>

<td className={styles.idCell}>
  <span>{shortId(commission.provider_id)}</span>
  <button
    type="button"
    className={styles.copyIdButton}
    onClick={() => handleCopyId(commission.provider_id)}
  >
    {copiedId === String(
      typeof commission.provider_id === "object"
        ? commission.provider_id?._id
        : commission.provider_id
    ) ? "Copied" : "Copy"}
  </button>
</td>

                      <td>
                        {formatAmount(commission.gross_amount)}
                      </td>

                      <td>
                        {formatAmount(commission.commission_amount)}
                      </td>

                      <td>
                        {formatAmount(commission.adjustment_amount)}
                      </td>

                      <td className={styles.finalAmount}>
                        {formatAmount(
                          getEffectiveAmount(commission)
                        )}
                      </td>

                      <td>
                        <span
                          className={`${styles.status} ${
                            styles[
                              `status${commission.commission_status}`
                            ] || ""
                          }`}
                        >
                          {commission.commission_status}
                        </span>
                      </td>

                      <td className={styles.dateCell}>
                        {formatDate(commission.calculated_at)}
                      </td>

                      <td>
                        <div className={styles.actions}>
                          <button
                            type="button"
                            className={styles.viewButton}
                            onClick={() => openDetails(commission)}
                          >
                            View
                          </button>

                          {canAdjust && (
                            <button
                              type="button"
                              className={styles.adjustButton}
                              onClick={() => openAdjustment(commission)}
                            >
                              Adjust
                            </button>
                          )}

                          {allowedStatuses.length > 0 && (
                            <select
                              className={styles.actionSelect}
                              value=""
                              disabled={updatingId === commission._id}
                              aria-label={`Change status for commission ${shortId(
                                commission._id
                              )}`}
                              onChange={(event) =>
                                handleStatusChange(
                                  commission,
                                  event.target.value
                                )
                              }
                            >
                              <option value="">
                                {updatingId === commission._id
                                  ? "Updating..."
                                  : "Change Status"}
                              </option>

                              {allowedStatuses.map((status) => (
                                <option key={status} value={status}>
                                  {status}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {!loading && transactions.length > 0 && (
          <div className={styles.pagination}>
            <span>
              Page {page} of {totalPages} · {totalRecords} transactions
            </span>

            <div className={styles.paginationActions}>
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => {
                  setLoading(true);
                  setPage((previous) => previous - 1);
                }}
              >
                Previous
              </button>

              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => {
                  setLoading(true);
                  setPage((previous) => previous + 1);
                }}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Adjustment modal */}
      {adjustmentTarget && (
        <div className={styles.modalOverlay}>
          <form
            className={styles.modal}
            onSubmit={submitAdjustment}
          >
            <div className={styles.modalHeader}>
              <h3>Adjust Commission</h3>

              <button
                type="button"
                onClick={closeAdjustment}
                disabled={adjusting}
                aria-label="Close adjustment modal"
              >
                ×
              </button>
            </div>

            <p className={styles.modalDescription}>
              Commission ID: {shortId(adjustmentTarget._id)}
            </p>

            <div className={styles.amountInfo}>
              <span>Original Commission</span>

              <strong>
                {formatAmount(adjustmentTarget.commission_amount)}
              </strong>

              <span>Current Effective Commission</span>

              <strong>
                {formatAmount(
                  getEffectiveAmount(adjustmentTarget)
                )}
              </strong>
            </div>

            <div className={styles.field}>
              <label htmlFor="adjustment-amount">
                Adjustment Amount
              </label>

              <input
                id="adjustment-amount"
                type="number"
                step="0.01"
                value={adjustmentAmount}
                onChange={(event) =>
                  setAdjustmentAmount(event.target.value)
                }
                placeholder="Example: 100 or -50"
                required
              />

              <small>
                Use a positive amount to increase or a negative amount
                to decrease the commission.
              </small>
            </div>

            <div className={styles.field}>
              <label htmlFor="adjustment-reason">
                Adjustment Reason
              </label>

              <textarea
                id="adjustment-reason"
                rows="3"
                minLength="3"
                maxLength="500"
                value={adjustmentReason}
                onChange={(event) =>
                  setAdjustmentReason(event.target.value)
                }
                placeholder="Explain why this adjustment is required"
                required
              />
            </div>

            <div className={styles.modalActions}>
              <button
                type="button"
                className={styles.cancelButton}
                onClick={closeAdjustment}
                disabled={adjusting}
              >
                Cancel
              </button>

              <button
                type="submit"
                className={styles.submitButton}
                disabled={adjusting}
              >
                {adjusting ? "Saving..." : "Confirm Adjustment"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Transaction details modal */}
      {(detailsLoading || details) && (
        <div className={styles.modalOverlay}>
          <div className={styles.modal}>
            <div className={styles.modalHeader}>
              <h3>Transaction Details</h3>

              <button
                type="button"
                onClick={closeDetails}
                aria-label="Close details"
              >
                ×
              </button>
            </div>

            {detailsLoading ? (
              <div className={styles.stateMessage}>
                Loading transaction details...
              </div>
            ) : (
              <div className={styles.detailsGrid}>
                <span>Commission ID</span>
                <strong>{shortId(details._id)}</strong>

                <span>Payment Reference</span>
                <strong>
                  {details.payment_id?.payment_reference ||
                    shortId(details.payment_id)}
                </strong>

                <span>Payment Status</span>
                <strong>
                  {details.payment_id?.payment_status || "—"}
                </strong>

                <span>Booking Reference</span>
                <strong>
                  {details.booking_id?.booking_reference ||
                    shortId(details.booking_id)}
                </strong>

                <span>Booking Status</span>
                <strong>
                  {details.booking_id?.booking_status || "—"}
                </strong>

                <span>Commission Rule</span>
                <strong>
                  {details.rule_id?.rule_name ||
                    shortId(details.rule_id)}
                </strong>

                <span>Gross Amount</span>
                <strong>
                  {formatAmount(details.gross_amount)}
                </strong>

                <span>Commission Rate</span>
                <strong>{details.commission_rate}%</strong>

                <span>Commission Amount</span>
                <strong>
                  {formatAmount(details.commission_amount)}
                </strong>

                <span>Adjustment Amount</span>
                <strong>
                  {formatAmount(details.adjustment_amount)}
                </strong>

                <span>Effective Commission</span>
                <strong>
                  {formatAmount(getEffectiveAmount(details))}
                </strong>

                <span>Adjustment Reason</span>
                <strong>
                  {details.adjustment_reason || "—"}
                </strong>

                <span>Status</span>
                <strong>{details.commission_status}</strong>

                <span>Calculated At</span>
                <strong>
                  {formatDate(details.calculated_at)}
                </strong>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
