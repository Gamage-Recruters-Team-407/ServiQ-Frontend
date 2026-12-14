"use client";

import { useEffect, useState } from "react";
import { serviceService } from "@/services/serviceService";
import { PRICING_TYPES, SERVICE_STATUSES, CATEGORY_STATUSES } from "@/utils/constants";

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

export default function ServiceForm({
  mode = "provider", // "admin" | "provider"
  initialData = null,
  providerEligible = true,
  submitLabel = "Save Service",
  onSubmit,
  onCancel
}) {
  const isAdmin = mode === "admin";
  const isEditing = Boolean(initialData?.id || initialData?._id);

  const defaultStatus =
    initialData?.status ||
    (!isAdmin && !providerEligible ? SERVICE_STATUSES.INACTIVE : SERVICE_STATUSES.ACTIVE);

  const [form, setForm] = useState({
    catalog_service_id: initialData?.catalog_service_id || "",
    name: initialData?.name || "",
    category_id: initialData?.category_id || "",
    description: initialData?.description || "",
    amount: initialData?.price?.amount ?? "",
    currency: initialData?.price?.currency || "LKR",
    pricing_type: initialData?.price?.pricing_type || PRICING_TYPES.FIXED,
    duration_minutes: initialData?.duration_minutes ?? 60,
    coverage_area: initialData?.coverage?.coverage_area || "",
    supported_locations: (initialData?.coverage?.supported_locations || []).join(", "),
    radius_km: initialData?.coverage?.radius_km ?? 10,
    availability_info: initialData?.availability_info || "",
    images_text: (initialData?.images || []).join("\n"),
    status: defaultStatus
  });

  const [categories, setCategories] = useState([]);
  const [catalogTemplates, setCatalogTemplates] = useState([]);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let mounted = true;
    serviceService
      .getCategories({ status: CATEGORY_STATUSES.ACTIVE, limit: 100 })
      .then((res) => {
        if (!mounted) return;
        setCategories(Array.isArray(res?.data) ? res.data : []);
      })
      .catch(() => {
        if (mounted) setCategories([]);
      });

    if (!isAdmin && !isEditing) {
      serviceService
        .getServices({ catalog_only: true, limit: 100 })
        .then((res) => {
          if (!mounted) return;
          setCatalogTemplates(Array.isArray(res?.data) ? res.data : []);
        })
        .catch(() => {
          if (mounted) setCatalogTemplates([]);
        });
    }

    return () => {
      mounted = false;
    };
  }, [isAdmin, isEditing]);

  const setField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: "" }));
  };

  const handleSelectCatalogTemplate = (templateId) => {
    setField("catalog_service_id", templateId);
    if (!templateId) return;
    const tpl = catalogTemplates.find((s) => String(s.id || s._id) === String(templateId));
    if (!tpl) return;
    setForm((prev) => ({
      ...prev,
      catalog_service_id: templateId,
      name: tpl.name || prev.name,
      category_id: tpl.category_id || prev.category_id,
      description: tpl.description || prev.description,
      amount: tpl.price?.amount ?? prev.amount,
      pricing_type: tpl.price?.pricing_type || prev.pricing_type,
      duration_minutes: tpl.duration_minutes ?? prev.duration_minutes
    }));
  };

  const validate = () => {
    const next = {};
    if (!form.name.trim() || form.name.trim().length < 2) {
      next.name = "Service name must be at least 2 characters.";
    }
    if (!form.category_id) {
      next.category_id = "Please select an active service category.";
    }
    if (!form.description.trim() || form.description.trim().length < 10) {
      next.description = "Description must be at least 10 characters.";
    }
    const amt = Number(form.amount);
    if (form.amount === "" || Number.isNaN(amt) || amt < 0) {
      next.amount = "Enter a valid non-negative price.";
    }
    const dur = Number(form.duration_minutes);
    if (!Number.isInteger(dur) || dur < 15 || dur > 1440) {
      next.duration_minutes = "Duration must be between 15 and 1440 minutes.";
    }
    const rad = Number(form.radius_km);
    if (Number.isNaN(rad) || rad < 0 || rad > 500) {
      next.radius_km = "Coverage radius must be between 0 and 500 km.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");
    if (!validate()) return;

    const locations = form.supported_locations
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const images = form.images_text
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      name: form.name.trim(),
      category_id: form.category_id,
      description: form.description.trim(),
      price: {
        amount: Number(form.amount),
        currency: form.currency || "LKR",
        pricing_type: form.pricing_type
      },
      duration_minutes: Number(form.duration_minutes),
      coverage: {
        coverage_area: form.coverage_area.trim(),
        supported_locations: locations,
        radius_km: Number(form.radius_km) || 0
      },
      availability_info: form.availability_info.trim(),
      images,
      status: form.status,
      ...(form.catalog_service_id ? { catalog_service_id: form.catalog_service_id } : {})
    };

    setSaving(true);
    try {
      await onSubmit(payload);
    } catch (err) {
      setFormError(err.message || "Failed to save service. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const statusOptions = isAdmin
    ? Object.values(SERVICE_STATUSES)
    : Array.from(
        new Set([
          ...(providerEligible || initialData?.status === SERVICE_STATUSES.ACTIVE
            ? [SERVICE_STATUSES.ACTIVE]
            : []),
          SERVICE_STATUSES.INACTIVE,
          SERVICE_STATUSES.TEMPORARILY_UNAVAILABLE,
          ...(isEditing ? [SERVICE_STATUSES.ARCHIVED] : [])
        ])
      );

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

      {!isAdmin && !providerEligible && (
        <div className="rounded-xl border border-[#FDBA74] bg-[#FFEDD5] px-4 py-3 text-sm text-[#9A3412]">
          Your provider account is not yet <strong>Active &amp; Verified</strong>. You can save this
          service as <strong>Inactive</strong> and activate it once verification is complete.
        </div>
      )}

      {!isAdmin && !isEditing && catalogTemplates.length > 0 && (
        <section className="rounded-xl border border-[#FDBA74] bg-[#FFF7ED] p-5 space-y-2">
          <h2 className="text-sm font-bold text-[#9A3412]">
            Select from Marketplace Service Catalogue (Optional)
          </h2>
          <p className="text-xs text-[#7C2D12]">
            Choose an approved marketplace service to pre-fill details, then customize your own
            pricing and coverage.
          </p>
          <select
            value={form.catalog_service_id}
            onChange={(e) => handleSelectCatalogTemplate(e.target.value)}
            className={inputCls}
          >
            <option value="">— Create a custom offering or select a catalogue service —</option>
            {catalogTemplates.map((tpl) => (
              <option key={tpl.id || tpl._id} value={tpl.id || tpl._id}>
                {tpl.name} {tpl.category?.name ? `(${tpl.category.name})` : ""}
              </option>
            ))}
          </select>
        </section>
      )}

      <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 sm:p-6 space-y-4">
        <h2 className="text-base font-bold text-[#0F172A]">Basic Service Information</h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Service Name" required error={errors.name}>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setField("name", e.target.value)}
              placeholder="e.g., Residential AC Servicing"
              className={inputCls}
            />
          </Field>

          <Field
            label="Service Category"
            required
            error={errors.category_id}
            hint={
              categories.length === 0
                ? "No active categories found yet. An administrator must create at least one Active category first."
                : undefined
            }
          >
            <select
              value={form.category_id}
              onChange={(e) => setField("category_id", e.target.value)}
              className={inputCls}
            >
              <option value="">Select an active category</option>
              {categories.map((cat) => (
                <option key={cat.id || cat._id} value={cat.id || cat._id}>
                  {cat.parent_category?.name ? `${cat.parent_category.name} › ` : ""}
                  {cat.name}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <Field
          label="Service Description"
          required
          error={errors.description}
          hint={`${form.description.length}/2000 characters — clearly state what is included.`}
        >
          <textarea
            rows={4}
            value={form.description}
            onChange={(e) => setField("description", e.target.value)}
            placeholder="Describe the scope of work, equipment used, and what customers can expect..."
            className={inputCls}
          />
        </Field>
      </section>

      <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 sm:p-6 space-y-4">
        <h2 className="text-base font-bold text-[#0F172A]">Pricing &amp; Duration</h2>

        <div className="grid gap-4 sm:grid-cols-4">
          <Field label="Price Amount" required error={errors.amount}>
            <input
              type="number"
              min="0"
              step="any"
              value={form.amount}
              onChange={(e) => setField("amount", e.target.value)}
              placeholder="2500"
              className={inputCls}
            />
          </Field>

          <Field label="Currency">
            <select
              value={form.currency}
              onChange={(e) => setField("currency", e.target.value)}
              className={inputCls}
            >
              <option value="LKR">LKR</option>
              <option value="USD">USD</option>
            </select>
          </Field>

          <Field label="Pricing Model" required>
            <select
              value={form.pricing_type}
              onChange={(e) => setField("pricing_type", e.target.value)}
              className={inputCls}
            >
              {Object.values(PRICING_TYPES).map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </Field>

          <Field
            label="Duration (Minutes)"
            required
            error={errors.duration_minutes}
            hint="15 to 1440 mins"
          >
            <input
              type="number"
              min="15"
              max="1440"
              step="15"
              value={form.duration_minutes}
              onChange={(e) => setField("duration_minutes", e.target.value)}
              className={inputCls}
            />
          </Field>
        </div>
      </section>

      <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 sm:p-6 space-y-4">
        <h2 className="text-base font-bold text-[#0F172A]">Coverage, Availability &amp; Status</h2>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Primary Coverage Area" hint="e.g., Kandy District">
            <input
              type="text"
              value={form.coverage_area}
              onChange={(e) => setField("coverage_area", e.target.value)}
              placeholder="e.g., Colombo & Suburbs"
              className={inputCls}
            />
          </Field>

          <Field
            label="Supported Locations"
            hint="Comma-separated cities or towns"
          >
            <input
              type="text"
              value={form.supported_locations}
              onChange={(e) => setField("supported_locations", e.target.value)}
              placeholder="Kandy, Peradeniya, Katugastota"
              className={inputCls}
            />
          </Field>

          <Field label="Service Radius (km)" error={errors.radius_km}>
            <input
              type="number"
              min="0"
              max="500"
              value={form.radius_km}
              onChange={(e) => setField("radius_km", e.target.value)}
              className={inputCls}
            />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Availability Summary"
            hint="Shown on service details (detailed slots are managed in Availability)."
          >
            <input
              type="text"
              value={form.availability_info}
              onChange={(e) => setField("availability_info", e.target.value)}
              placeholder="e.g., Mon–Sat, 8:00 AM – 6:00 PM"
              className={inputCls}
            />
          </Field>

          <Field label="Service Status" required>
            <select
              value={form.status}
              onChange={(e) => setField("status", e.target.value)}
              className={inputCls}
            >
              {statusOptions.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <Field label="Image URLs (Optional)" hint="One image URL per line (up to 10)">
          <textarea
            rows={2}
            value={form.images_text}
            onChange={(e) => setField("images_text", e.target.value)}
            placeholder="https://example.com/service-photo-1.jpg"
            className={inputCls}
          />
        </Field>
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
