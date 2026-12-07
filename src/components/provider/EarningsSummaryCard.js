import { formatCurrency } from "@/utils/formatters";
import styles from "./earnings.module.css";

/**
 * Gross − Commission = Net Earnings (SRS §17, §21)
 * Props keep the original signature so other pages (e.g. provider dashboard) can reuse it.
 */
export default function EarningsSummaryCard({ grossAmount = 0, commissionAmount = 0, netEarnings = 0, commissionRate }) {
  return (
    <div className={`glass-panel ${styles.formulaCard}`}>
      <div className={styles.cardHeading}>
        <h4>Earnings Summary</h4>
        {commissionRate !== undefined && <span className={styles.rateChip}>{commissionRate}% avg. commission</span>}
      </div>

      <div className={styles.formula}>
        <div className={styles.formulaPart}>
          <span className={styles.formulaLabel}>Gross Amount</span>
          <strong>{formatCurrency(grossAmount)}</strong>
        </div>
        <span className={styles.operator}>−</span>
        <div className={styles.formulaPart}>
          <span className={styles.formulaLabel}>Commission</span>
          <strong className={styles.negative}>{formatCurrency(commissionAmount)}</strong>
        </div>
        <span className={styles.operator}>=</span>
        <div className={`${styles.formulaPart} ${styles.formulaResult}`}>
          <span className={styles.formulaLabel}>Net Earnings</span>
          <strong>{formatCurrency(netEarnings)}</strong>
        </div>
      </div>
    </div>
  );
}
