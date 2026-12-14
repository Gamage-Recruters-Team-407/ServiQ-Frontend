"use client";

import { useEffect, useState } from "react";
import { providerService, ApiError, assetUrl } from "@/services/providerService";

const inputCls =
  "w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#F97316] disabled:bg-[#F1F5F9] disabled:text-[#64748B]";
const cardCls = "rounded-xl border border-[#E2E8F0] bg-white p-5 sm:p-6";

// Defined outside the form so inputs keep focus while typing
function Field({ label, error, hint, children }) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-semibold text-[#0F172A]">{label}</label>
      {children}
      {hint && !error && <p className="mt-1 text-xs text-[#64748B]">{hint}</p>}
      {error && <p role="alert" className="mt-1 text-xs text-[#DC2626]">{error}</p>}
    </div>
  );
}

function toForm(p) {
  return {
    provider_type: p?.provider_type || "Individual",
    business_name: p?.business_name || "",
    registration_number: p?.registration_number || "",
    years_of_experience: p?.years_of_experience ?? "",
    bio: p?.bio || "",
    city: p?.city || "",
    district: p?.district || "",
    area: p?.area || "",
    service_category_ids: p?.service_category_ids || []
  };
}

export default function ProviderProfileForm({ profile, submitLabel = "Save Changes", onSubmit, onCancel }) {
  const [initial] = useState(() => JSON.stringify(toForm(profile)));
  const [form, setForm] = useState(() => toForm(profile));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [categories, setCategories] = useState([]);
  const [photo, setPhoto] = useState(profile?.profile_image || null);
  const [photoBusy, setPhotoBusy] = useState(false);

  useEffect(() => {
    providerService.getServiceCategories().then(setCategories);
  }, []);

  const isBusiness = form.provider_type === "Business";
  const dirty = JSON.stringify(form) !== initial;

  const set = (key, value) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: "" }));
  };
  const toggleCategory = (id) =>
    set("service_category_ids", form.service_category_ids.includes(id)
      ? form.service_category_ids.filter((x) => x !== id)
      : [...form.service_category_ids, id]);

  const validate = () => {
    const e = {};
    if (isBusiness && !form.business_name.trim()) e.business_name = "Business name is required.";
    if (isBusiness && !form.registration_number.trim()) e.registration_number = "Registration number is required.";
    const years = Number(form.years_of_experience);
    if (form.years_of_experience === "" || !Number.isInteger(years) || years < 0 || years > 60)
      e.years_of_experience = "Enter your years of experience (0 to 60).";
    if (!form.bio.trim()) e.bio = "Short bio is required.";
    else if (form.bio.length > 500) e.bio = "Bio cannot exceed 500 characters.";
    if (!form.city.trim()) e.city = "City is required.";
    if (!form.district.trim()) e.district = "District is required.";
    if (!form.area.trim()) e.area = "Area is required.";
    if (categories.length > 0 && form.service_category_ids.length === 0)
      e.service_category_ids = "Select at least one service category.";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (ev) => {
    ev.preventDefault();
    setFormError("");
    if (!validate()) {
      setFormError("Please fix the highlighted fields.");
      return;
    }
    const payload = {
      provider_type: form.provider_type,
      years_of_experience: Number(form.years_of_experience),
      bio: form.bio.trim(),
      city: form.city.trim(),
      district: form.district.trim(),
      area: form.area.trim(),
      service_category_ids: form.service_category_ids,
      ...(isBusiness ? { business_name: form.business_name.trim(), registration_number: form.registration_number.trim() } : {})
    };
    setSaving(true);
    try {
      await onSubmit(payload);
    } catch (err) {
      if (err instanceof ApiError) {
        const fe = {};
        err.fieldErrors.forEach((f) => { if (f.field) fe[f.field] = f.message; });
        setErrors((prev) => ({ ...prev, ...fe }));
        setFormError(err.message);
      } else setFormError("Something went wrong. Try again.");
    } finally {
      setSaving(false);
    }
  };

  const handlePhoto = async (ev) => {
    const file = ev.target.files?.[0];
    ev.target.value = "";
    if (!file) return;
    setFormError("");
    if (!["image/jpeg", "image/png"].includes(file.type)) return setFormError("Upload a JPG or PNG image.");
    if (file.size > 2 * 1024 * 1024) return setFormError("Photo must be 2MB or smaller.");
    setPhotoBusy(true);
    try {
      const res = await providerService.uploadPhoto(file);
      setPhoto(res.profile_image);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setPhotoBusy(false);
    }
  };

  const initials = `${profile?.first_name?.[0] || ""}${profile?.last_name?.[0] || ""}`.toUpperCase();

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {formError && (
        <p role="alert" className="rounded-lg border border-[#DC2626] bg-[#FEF2F2] px-4 py-3 text-sm text-[#DC2626]">{formError}</p>
      )}

      <div className="grid gap-5 xl:grid-cols-2">
        {/* Left: Personal information */}
        <section className={cardCls}>
          <h2 className="mb-4 text-base font-bold text-[#0F172A]">Personal Information</h2>
          <div className="mb-5 flex items-center gap-4">
            {photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={assetUrl(photo)} alt="Profile" className="h-20 w-20 rounded-full object-cover" />
            ) : (
              <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[#FFEDD5] text-lg font-bold text-[#B45309]">{initials || "?"}</div>
            )}
            <div>
              <label className="cursor-pointer text-sm font-semibold text-[#EA580C] underline">
                {photoBusy ? "Uploading..." : "Change Photo"}
                <input type="file" accept="image/jpeg,image/png" className="hidden" onChange={handlePhoto} disabled={photoBusy} />
              </label>
              <p className="text-xs text-[#64748B]">JPG, PNG (Max 2MB)</p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full Name"><input className={inputCls} disabled value={`${profile?.first_name || ""} ${profile?.last_name || ""}`.trim()} readOnly /></Field>
            <Field label="Email Address"><input className={inputCls} disabled value={profile?.email || ""} readOnly /></Field>
            <Field label="Phone Number"><input className={inputCls} disabled value={profile?.phone_number || ""} readOnly /></Field>
          </div>
          <p className="mt-3 text-xs text-[#64748B]">Name, email and phone come from your account and cannot be changed here.</p>
        </section>

        {/* Right: Business information + Service area */}
        <div className="space-y-5">
          <section className={cardCls}>
            <h2 className="mb-4 text-base font-bold text-[#0F172A]">Business Information</h2>
            <div className="mb-4 inline-flex rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-1" role="group" aria-label="Provider type">
              {["Individual", "Business"].map((t) => (
                <button key={t} type="button" onClick={() => set("provider_type", t)} aria-pressed={form.provider_type === t}
                  className={`rounded-md px-5 py-2 text-sm font-semibold ${form.provider_type === t ? "bg-[#F97316] text-[#0F172A]" : "text-[#64748B] hover:text-[#0F172A]"}`}>
                  {t}
                </button>
              ))}
            </div>
            {isBusiness ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Business Name *" error={errors.business_name}>
                  <input className={inputCls} value={form.business_name} onChange={(e) => set("business_name", e.target.value)} placeholder="Enter business name" />
                </Field>
                <Field label="Business Registration No. *" error={errors.registration_number}>
                  <input className={inputCls} value={form.registration_number} onChange={(e) => set("registration_number", e.target.value)} placeholder="Enter registration number" />
                </Field>
              </div>
            ) : (
              <p className="text-sm text-[#64748B]">You are registered as an individual provider. Choose Business to add business details.</p>
            )}
          </section>

          <section className={cardCls}>
            <h2 className="mb-4 text-base font-bold text-[#0F172A]">Service Area</h2>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="City *" error={errors.city}><input className={inputCls} value={form.city} onChange={(e) => set("city", e.target.value)} placeholder="Colombo" /></Field>
              <Field label="District *" error={errors.district}><input className={inputCls} value={form.district} onChange={(e) => set("district", e.target.value)} placeholder="Colombo" /></Field>
              <Field label="Area / Sub Area *" error={errors.area}><input className={inputCls} value={form.area} onChange={(e) => set("area", e.target.value)} placeholder="Wellawatte" /></Field>
            </div>
          </section>
        </div>

        {/* Left: Professional details */}
        <section className={cardCls}>
          <h2 className="mb-4 text-base font-bold text-[#0F172A]">Professional Details</h2>
          <div className="max-w-xs">
            <Field label="Years of Experience *" error={errors.years_of_experience}>
              <input type="number" min="0" max="60" className={inputCls} value={form.years_of_experience} onChange={(e) => set("years_of_experience", e.target.value)} placeholder="e.g. 5" />
            </Field>
          </div>
          <div className="mt-4">
            <Field label="Service Category *" error={errors.service_category_ids}>
              {categories.length === 0 ? (
                <p className="text-sm text-[#64748B]">Service categories are not available yet.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {categories.map((c) => {
                    const on = form.service_category_ids.includes(c.id);
                    return (
                      <button key={c.id} type="button" onClick={() => toggleCategory(c.id)} aria-pressed={on}
                        className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${on ? "border-[#F97316] bg-[#FFEDD5] text-[#B45309]" : "border-[#E2E8F0] bg-white text-[#64748B] hover:bg-[#FFF7ED]"}`}>
                        {on ? "✓ " : ""}{c.name}
                      </button>
                    );
                  })}
                </div>
              )}
            </Field>
          </div>
        </section>

        {/* Right: Short bio */}
        <section className={cardCls}>
          <h2 className="mb-4 text-base font-bold text-[#0F172A]">Short Bio</h2>
          <Field label="About you and your services *" error={errors.bio}>
            <textarea rows={4} className={inputCls} value={form.bio} onChange={(e) => set("bio", e.target.value)} placeholder="Tell us about yourself and your services..." />
          </Field>
          <p className={`mt-1 text-right text-xs ${form.bio.length > 500 ? "text-[#DC2626]" : "text-[#64748B]"}`}>{form.bio.length}/500</p>
        </section>
      </div>

      {/* Sticky save bar */}
      <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-white/95 px-5 py-3 shadow-sm backdrop-blur">
        <p className={`hidden text-sm sm:block ${dirty ? "text-[#B45309]" : "text-[#64748B]"}`}>
          {dirty ? "● You have unsaved changes" : "No changes yet"}
        </p>
        <div className="flex w-full gap-3 sm:w-auto">
          {onCancel && (
            <button type="button" onClick={onCancel} className="flex-1 rounded-lg border border-[#E2E8F0] bg-white px-6 py-2.5 sm:flex-none text-sm font-semibold text-[#0F172A] hover:bg-[#FFF7ED]">Cancel</button>
          )}
          <button type="submit" disabled={saving || photoBusy} className="flex-1 rounded-lg sm:flex-none bg-[#F97316] px-6 py-2.5 text-sm font-semibold text-[#0F172A] hover:bg-[#EA580C] disabled:opacity-60">
            {saving ? "Saving..." : submitLabel}
          </button>
        </div>
      </div>
    </form>
  );
}