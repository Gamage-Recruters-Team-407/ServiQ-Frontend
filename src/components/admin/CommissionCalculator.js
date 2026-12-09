
"use client";

import { useState } from "react";
import { commissionService } from "../../services/commissionService";
import styles from "./CommissionCalculator.module.css";

export default function CommissionCalculator() {
  const [paymentId, setPaymentId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  const handleCalculate = async (event) => {
    event.preventDefault();

    const id = paymentId.trim();

    if (!/^[a-fA-F0-9]{24}$/.test(id)) {
      setError("Please enter a valid 24-character Payment ID.");
      setResult(null);
      return;
    }

    try {
      setLoading(true);
      setError("");
      setResult(null);

      const response = await commissionService.calculateCommission({
        payment_id: id
      });

      if (response.success && response.data) {
        setResult(response.data);
        setPaymentId("");
      } else {
        setError(response.message || "Commission calculation failed.");
      }
    } catch (err) {
      setError(err.message || "Unable to calculate commission.");
    } finally {
      setLoading(false);
    }
  };

  const formatAmount = (amount) => {
    if (amount === undefined || amount === null) return "—";

    return Number(amount).toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  };

  return (
    <section className={styles.card}>
      <div className={styles.header}>
        <div>
          <h2 className={styles.title}>Commission Calculation</h2>
          <p className={styles.subtitle}>
            Calculate commission for a successful payment.
          </p>
        </div>
        <span className={styles.icon}>%</span>
      </div>

      <form onSubmit={handleCalculate} className={styles.form}>
        <label htmlFor="payment-id" className={styles.label}>
          Payment ID
        </label>

        <input
          id="payment-id"
          type="text"
          className={styles.input}
          placeholder="Enter 24-character Payment ID"
          value={paymentId}
          onChange={(event) => setPaymentId(event.target.value)}
          maxLength={24}
          required
          disabled={loading}
        />

        <p className={styles.helpText}>
          Only successful payments with completed bookings can be
          processed under the current backend configuration.
        </p>

        <button
          type="submit"
          className={styles.calculateButton}
          disabled={loading || !paymentId.trim()}
        >
          {loading ? "Calculating..." : "Calculate Commission"}
        </button>
      </form>

      {error && (
        <div className={styles.error} role="alert">
          {error}
        </div>
      )}

      {result && (
        <div className={styles.result}>
          <h3 className={styles.resultTitle}>
            Commission Calculated Successfully
          </h3>

          <div className={styles.resultGrid}>
            <div className={styles.resultItem}>
              <span>Gross Amount</span>
              <strong>{formatAmount(result.gross_amount)}</strong>
            </div>

            <div className={styles.resultItem}>
              <span>Commission Rate</span>
              <strong>
                {result.commission_rate ?? "—"}
                {result.commission_rate !== undefined ? "%" : ""}
              </strong>
            </div>

            <div className={styles.resultItem}>
              <span>Commission Amount</span>
              <strong>
                {formatAmount(result.commission_amount)}
              </strong>
            </div>

            <div className={styles.resultItem}>
              <span>Status</span>
              <strong>{result.commission_status || "—"}</strong>
            </div>
          </div>

          <p className={styles.recordId}>
            Transaction ID: {result._id}
          </p>
        </div>
      )}
    </section>
  );
}
