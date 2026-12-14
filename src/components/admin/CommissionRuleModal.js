
"use client";

import { useState } from "react";
import { commissionService } from "../../services/commissionService";
import styles from "./CommissionRuleModal.module.css";

const initialForm = {
  rule_name: "",
  commission_type: "Percentage",
  rate_or_fixed_amount: "",
  effective_start: "",
  effective_end: "",
  category_id: "",
  description: "",
  rule_status: "Draft"
};

function getInitialForm(editingRule) {
  if (!editingRule) {
    return {
      ...initialForm,
      effective_start: new Date().toISOString().slice(0, 10)
    };
  }

  return {
    rule_name: editingRule.rule_name || "",
    commission_type: editingRule.commission_type || "Percentage",
    rate_or_fixed_amount: String(
      editingRule.rate_or_fixed_amount ?? ""
    ),
    effective_start: editingRule.effective_start
      ? new Date(editingRule.effective_start).toISOString().slice(0, 10)
      : "",
    effective_end: editingRule.effective_end
      ? new Date(editingRule.effective_end).toISOString().slice(0, 10)
      : "",
    category_id:
      typeof editingRule.category_id === "object"
        ? editingRule.category_id?._id || ""
        : editingRule.category_id || "",
    description: editingRule.description || "",
    rule_status: editingRule.rule_status || "Draft"
  };
}

export default function CommissionRuleModal(props) {
  if (!props.isOpen) return null;

  return (
    <CommissionRuleModalForm
      key={props.editingRule?._id || "new"}
      {...props}
    />
  );
}

function CommissionRuleModalForm({
  onClose,
  onSuccess,
  editingRule = null
}) {
  const [form, setForm] = useState(() => getInitialForm(editingRule));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    const amount = Number(form.rate_or_fixed_amount);

    if (!form.rule_name.trim()) {
      setError("Please enter a rule name.");
      return;
    }

    if (
      form.rule_name.trim().length > 120 ||
      form.rate_or_fixed_amount === "" ||
      !Number.isFinite(amount) ||
      amount < 0
    ) {
      setError("Please enter valid rule details and commission amount.");
      return;
    }

    if (form.commission_type === "Percentage" && amount > 100) {
      setError("Percentage must be between 0 and 100.");
      return;
    }

    if (!form.effective_start) {
      setError("Please select an effective start date.");
      return;
    }

    if (
      form.effective_end &&
      form.effective_end < form.effective_start
    ) {
      setError("End date cannot be before start date.");
      return;
    }

    const categoryId = form.category_id.trim();

    if (categoryId && !/^[a-fA-F0-9]{24}$/.test(categoryId)) {
      setError("Category ID must be a valid 24-character MongoDB ObjectId.");
      return;
    }

    const payload = {
      rule_name: form.rule_name.trim(),
      commission_type: form.commission_type,
      rate_or_fixed_amount: amount,
      effective_start: form.effective_start,
      effective_end: form.effective_end || null,
      category_id: categoryId || null,
      description: form.description.trim()
    };

    if (!editingRule) {
      payload.rule_status = form.rule_status;
    }

    try {
      setLoading(true);

      if (editingRule) {
        await commissionService.updateRule(editingRule._id, payload);
      } else {
        await commissionService.createRule(payload);
      }

      await onSuccess?.();
      onClose();
    } catch (err) {
      setError(err.message || "Unable to save commission rule.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.overlay}>
      <div className={styles.modal}>
        <h2 className={styles.title}>
          {editingRule ? "Edit Commission Rule" : "Create Commission Rule"}
        </h2>

        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}

        <form onSubmit={handleSubmit} className={styles.form}>
          <label className={styles.field}>
            Rule Name *
            <input
              className={styles.input}
              name="rule_name"
              value={form.rule_name}
              onChange={handleChange}
              maxLength={120}
              required
            />
          </label>

          <label className={styles.field}>
            Commission Type *
            <select
              className={styles.select}
              name="commission_type"
              value={form.commission_type}
              onChange={handleChange}
              disabled={Boolean(editingRule)}
            >
              <option value="Percentage">Percentage</option>
              <option value="Fixed">Fixed</option>
            </select>
          </label>

          <label className={styles.field}>
            {form.commission_type === "Percentage"
              ? "Commission Rate (%) *"
              : "Fixed Amount *"}

            <input
              className={styles.input}
              type="number"
              name="rate_or_fixed_amount"
              value={form.rate_or_fixed_amount}
              onChange={handleChange}
              min="0"
              max={
                form.commission_type === "Percentage"
                  ? "100"
                  : undefined
              }
              step="0.01"
              required
            />
          </label>

          <label className={styles.field}>
            Effective Start *
            <input
              className={styles.input}
              type="date"
              name="effective_start"
              value={form.effective_start}
              onChange={handleChange}
              required
            />
          </label>

          <label className={styles.field}>
            Effective End
            <input
              className={styles.input}
              type="date"
              name="effective_end"
              value={form.effective_end}
              onChange={handleChange}
              min={form.effective_start || undefined}
            />
          </label>

          <label className={styles.field}>
            Category ID (optional)
            <input
              className={styles.input}
              name="category_id"
              value={form.category_id}
              onChange={handleChange}
              placeholder="24-character MongoDB ObjectId"
              maxLength={24}
            />
          </label>

          <label className={styles.field}>
            Description
            <textarea
              className={styles.textarea}
              name="description"
              value={form.description}
              onChange={handleChange}
              maxLength={500}
              rows={3}
            />
          </label>

          {!editingRule && (
            <label className={styles.field}>
              Initial Status
              <select
                className={styles.select}
                name="rule_status"
                value={form.rule_status}
                onChange={handleChange}
              >
                <option value="Draft">Draft</option>
                <option value="Active">Active</option>
              </select>
            </label>
          )}

          <div className={styles.actions}>
            <button
              type="button"
              className={styles.cancelButton}
              onClick={onClose}
              disabled={loading}
            >
              Cancel
            </button>

            <button
              type="submit"
              className={styles.submitButton}
              disabled={loading}
            >
              {loading
                ? "Saving..."
                : editingRule
                  ? "Update Rule"
                  : "Create Rule"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
