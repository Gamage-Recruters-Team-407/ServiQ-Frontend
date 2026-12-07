import Link from "next/link";
import StatusBadge from "@/components/common/StatusBadge";
import { formatCurrency, formatDate } from "@/utils/formatters";
import styles from "./earnings.module.css";

/**
 * variant="recent" -> Date | Booking ID | Service | Net Earnings | Status | Action   (dashboard)
 * variant="full"   -> Date | Booking ID | Service | Gross | Commission | Net | Status | Details (history)
 */
export default function EarningsTable({ rows = [], variant = "full", loading = false, emptyTitle, emptyText }) {
  const full = variant === "full";
  const cols = full ? 8 : 6;

  return (
    <div className="table-container">
      <table className="data-table">
        <thead>
          <tr>
            <th className={styles.nowrap}>Date</th>
            <th className={styles.nowrap}>Booking ID</th>
            <th>Service</th>
            {full && <th className={styles.num}>Gross Amount</th>}
            {full && <th className={styles.num}>Commission</th>}
            <th className={styles.num}>{full ? "Net Amount" : "Net Earnings"}</th>
            <th>Status</th>
            <th>{full ? "Details" : "Action"}</th>
          </tr>
        </thead>
        <tbody>
          {loading ? (
            [0, 1, 2, 3].map((i) => (
              <tr key={i}><td colSpan={cols}><div className={`${styles.skeleton} ${styles.skelRow}`} /></td></tr>
            ))
          ) : rows.length === 0 ? (
            <tr>
              <td colSpan={cols}>
                <div className={styles.empty}>
                  <strong>{emptyTitle || "No earnings yet"}</strong>
                  {emptyText || "Earnings appear here once a customer payment is completed and commission is calculated."}
                </div>
              </td>
            </tr>
          ) : (
            rows.map((r) => (
              <tr key={r.id}>
                <td className={styles.nowrap}>{formatDate(r.calculated_at)}</td>
                <td className={styles.nowrap}>
                  <Link href={`/provider/earnings/${r.id}`} className={styles.bookingLink}>
                    {r.booking?.reference || "—"}
                  </Link>
                </td>
                <td>
                  <span className={styles.serviceName}>{r.booking?.service_name || "—"}</span>
                  {r.booking?.city && <span className={styles.cellSub}>{r.booking.city}</span>}
                </td>
                {full && <td className={styles.num}>{formatCurrency(r.transaction_amount, r.currency)}</td>}
                {full && (
                  <td className={`${styles.num} ${styles.negative}`}>− {formatCurrency(r.commission_amount, r.currency)}</td>
                )}
                <td className={`${styles.num} ${styles.net}`}>{formatCurrency(r.net_earnings, r.currency)}</td>
                <td><StatusBadge status={r.earnings_status} /></td>
                <td>
                  <Link href={`/provider/earnings/${r.id}`} className={styles.detailsLink}>Details ›</Link>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
