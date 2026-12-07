import styles from "./earnings.module.css";

// tone: "primary" | "success" | "warning" | "neutral"
// trend: optional number (percent change) shown as a badge
export default function EarningsStatCard({ title, value, hint, tone = "neutral", icon, trend }) {
  const hasTrend = typeof trend === "number";
  return (
    <div className={`glass-panel ${styles.statCard} ${styles[`tone_${tone}`]}`}>
      <div className={styles.statTop}>
        <span className={styles.statTitle}>{title}</span>
        {icon && <span className={styles.statIcon} aria-hidden="true">{icon}</span>}
      </div>
      <div className={styles.statValue}>{value}</div>
      <div className={styles.statFoot}>
        {hasTrend && (
          <span className={`${styles.trend} ${trend >= 0 ? styles.trendUp : styles.trendDown}`}>
            {trend >= 0 ? "↗" : "↘"} {Math.abs(trend)}%
          </span>
        )}
        {hint && <span className={styles.statHint}>{hint}</span>}
      </div>
    </div>
  );
}
