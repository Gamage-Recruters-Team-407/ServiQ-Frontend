"use client";

import { useEffect, useState } from "react";
import { serviceService } from "@/services/serviceService";
import { CATEGORY_STATUSES } from "@/utils/constants";

const inputCls =
  "w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#F97316] disabled:bg-[#F1F5F9] disabled:text-[#64748B]";

function Field({ label, required, error, hint, children }) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-semibold text-[#0F172A]">
        {label}
        {required && <span className="ml-0.5 text-[#DC2626]">*</span>}
      </label>
      {children}
      {hint && !error && <p className="mt-1 text-xs text-[#64748B]">{hint}</p>}
      {error && (
        <p role="alert" className="mt-1 text-xs text-[#DC2626]">
          {error}
        </p>
      )}
    </div>
  );
}

export default function CategoryForm({
  initialData = null,
  submitLabel = "Save Category",
  onSubmit,
  onCancel
}) {
  const [form, setForm] = useState({
    name: initialData?.name || "",
    description: initialData?.description || "",
    parent_category_id: initialData?.parent_category_id || "",
    status: initialData?.status || CATEGORY_STATUSES.ACTIVE,
    icon_url: initialData?.icon_url || "",
    image_url: initialData?.image_url || ""
  });
  const [parentOptions, setParentOptions] = useState([]);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const currentId = initialData?.id || initialData?._id || null;

  useEffect(() => {
    let mounted = true;
    serviceService
      .getCategories({ status: CATEGORY_STATUSES.ACTIVE, limit: 100 })
      .then((res) => {
        if (!mounted) return;
        const list = Array.isArray(res?.data) ? res.data : [];
        setParentOptions(list.filter((c) => String(c.id || c._id) !== String(currentId || "")));
      })
      .catch(() => {
        if (mounted) setParentOptions([]);
      });
    return () => {
      mounted = false;
    };
  }, [currentId]);

  const setField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: "" }));
  };

  const validate = () => {
    const nextErrors = {};
    if (!form.name.trim() || form.name.trim().length < 2) {
      nextErrors.name = "Category name must be at least 2 characters.";
    } else if (form.name.trim().length > 100) {
      nextErrors.name = "Category name must be at most 100 characters.";
    }
    if (form.description.length > 500) {
      nextErrors.description = "Description cannot exceed 500 characters.";
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");
    if (!validate()) return;

    const payload = {
      name: form.name.trim(),
      description: form.description.trim(),
      parent_category_id: form.parent_category_id || null,
      status: form.status,
      icon_url: form.icon_url.trim() || null,
      image_url: form.image_url.trim() || null
    };

    setSaving(true);
    try {
      await onSubmit(payload);
    } catch (err) {
      setFormError(err.message || "Failed to save category. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {formError && (
        <div
          role="alert"
          className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-sm text-[#DC2626]"
        >
          {formError}
        </div>
      )}

      <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 sm:p-6 space-y-4">
        <h2 className="text-base font-bold text-[#0F172A]">Category Details</h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Category Name" required error={errors.name}>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setField("name", e.target.value)}
              placeholder="e.g., Home Maintenance, Plumbing"
              className={inputCls}
            />
          </Field>

          <Field
            label="Parent Category"
            hint="Optional — leave blank to create a top-level category."
          >
            <select
              value={form.parent_category_id}
              onChange={(e) => setField("parent_category_id", e.target.value)}
              className={inputCls}
            >
              <option value="">None (Top-Level Category)</option>
              {parentOptions.map((cat) => (
                <option key={cat.id || cat._id} value={cat.id || cat._id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <Field
          label="Description"
          error={errors.description}
          hint={`${form.description.length}/500 characters`}
        >
          <textarea
            rows={3}
            value={form.description}
            onChange={(e) => setField("description", e.target.value)}
            placeholder="Describe the types of services grouped under this category..."
            className={inputCls}
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Status" required>
            <select
              value={form.status}
              onChange={(e) => setField("status", e.target.value)}
              className={inputCls}
            >
              <option value={CATEGORY_STATUSES.ACTIVE}>Active</option>
              <option value={CATEGORY_STATUSES.INACTIVE}>Inactive</option>
            </select>
          </Field>

          <Field label="Icon URL (Optional)" hint="Icon image path or URL">
            <input
              type="text"
              value={form.icon_url}
              onChange={(e) => setField("icon_url", e.target.value)}
              placeholder="https://..."
              className={inputCls}
            />
          </Field>

          <Field label="Banner / Image URL (Optional)" hint="Category cover image URL">
            <input
              type="text"
              value={form.image_url}
              onChange={(e) => setField("image_url", e.target.value)}
              placeholder="https://..."
              className={inputCls}
            />
          </Field>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-end gap-3">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            className="rounded-lg border border-[#E2E8F0] bg-white px-5 py-2.5 text-sm font-semibold text-[#475569] hover:bg-[#F8FAFC] disabled:opacity-60"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-[#F97316] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#EA580C] disabled:opacity-60"
        >
          {saving ? "Saving..." : submitLabel}
        </button>
      </div>
    </form>
  );
}
