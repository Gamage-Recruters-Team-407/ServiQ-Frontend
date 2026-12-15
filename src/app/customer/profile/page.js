// src/app/customer/profile/page.js
// http://localhost:3000/customer/profile
"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { customerService } from "@/services/customerService";
import { AuthAlert } from "@/components/auth/AuthShared";
import { assetUrl } from "@/services/providerService"; // "/uploads/..." -> full backend URL

const card = "rounded-xl border border-[#E2E8F0] bg-white p-5 sm:p-6";
const inputCls =
  "w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#F97316] disabled:bg-[#F1F5F9] disabled:text-[#64748B]";
const LANGUAGES = { en: "English", si: "Sinhala", ta: "Tamil" };
const PHOTO_TYPES = ["image/jpeg", "image/png"];
const PHOTO_MAX_BYTES = 2 * 1024 * 1024;

const EMPTY_FORM = {
  first_name: "",
  last_name: "",
  phone_number: "",
  bio: "",
  avatar_url: "",
  address: { street: "", city: "", state: "", postal_code: "", country: "Sri Lanka", location: { type: "Point", coordinates: [0, 0] } },
  preferences: { language: "en", notification_channels: ["In-App"] }
};

// API response -> form values (same mapping as before)
function toForm(data) {
  const cust = data?.customer_profile || {};
  const usr = data?.user || {};
  const pd = cust.profile_details || {};
  return {
    first_name: pd.first_name || usr.first_name || "",
    last_name: pd.last_name || usr.last_name || "",
    phone_number: pd.phone_number || usr.phone_number || "",
    bio: pd.bio || "",
    avatar_url: pd.avatar_url || usr.profile_image || "",
    address: {
      street: pd.address?.street || "",
      city: pd.address?.city || "",
      state: pd.address?.state || "",
      postal_code: pd.address?.postal_code || "",
      country: pd.address?.country || "Sri Lanka",
      location: pd.address?.location || { type: "Point", coordinates: [0, 0] }
    },
    preferences: {
      language: cust.preferences?.language || "en",
      notification_channels: cust.preferences?.notification_channels || ["In-App"]
    }
  };
}

function Row({ label, value }) {
  return (
    <div className="grid gap-1 border-b border-[#E2E8F0] py-3 text-sm last:border-0 sm:grid-cols-3 sm:gap-4">
      <dt className="text-[#64748B]">{label}</dt>
      <dd className="break-words text-[#0F172A] sm:col-span-2">{value || <span className="text-[#94A3B8]">Not provided</span>}</dd>
    </div>
  );
}

function Field({ label, hint, children }) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-semibold text-[#0F172A]">{label}</label>
      {children}
      {hint && <p className="mt-1 text-xs text-[#64748B]">{hint}</p>}
    </div>
  );
}

function statusTone(value) {
  if (value === "Active") return { box: "border-[#BBF7D0] bg-[#F0FDF4]", dot: "bg-[#15803D]", text: "text-[#15803D]" };
  if (["Suspended", "Restricted", "Deleted"].includes(value)) return { box: "border-[#FECACA] bg-[#FEF2F2]", dot: "bg-[#DC2626]", text: "text-[#DC2626]" };
  return { box: "border-[#FDE68A] bg-[#FFFBEB]", dot: "bg-[#B45309]", text: "text-[#B45309]" };
}

function StatusCard({ label, value, hint, tone }) {
  const t = tone || statusTone(value);
  return (
    <div className={`rounded-lg border px-4 py-3 ${t.box}`}>
      <p className="text-xs text-[#64748B]">{label}</p>
      <p className={`mt-1 flex items-center gap-2 text-lg font-bold ${t.text}`}>
        <span className={`h-2.5 w-2.5 rounded-full ${t.dot}`} aria-hidden="true" />
        {value || "Unknown"}
      </p>
      {hint && <p className="mt-1 text-xs text-[#64748B]">{hint}</p>}
    </div>
  );
}

function Avatar({ url, initials, size = "h-24 w-24 text-3xl" }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [url]);
  if (url && !failed) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={assetUrl(url)} alt="" onError={() => setFailed(true)} className={`${size} rounded-full border-4 border-white bg-white object-cover shadow-sm`} />;
  }
  return (
    <div className={`${size} flex items-center justify-center rounded-full border-4 border-white bg-[#FFEDD5] font-bold text-[#B45309] shadow-sm`}>
      {initials || "?"}
    </div>
  );
}

export default function CustomerProfilePage() {
  const router = useRouter();
  const { logout } = useAuth();

  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [alert, setAlert] = useState(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteText, setDeleteText] = useState("");
  const [photoBusy, setPhotoBusy] = useState(false);

  const [profile, setProfile] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [savedForm, setSavedForm] = useState(EMPTY_FORM); // last loaded values (for Cancel and "unsaved changes")

  // 1. Load profile data on mount
  useEffect(() => {
    fetchProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchProfile = async () => {
    try {
      setLoading(true);
      const response = await customerService.getProfile();
      const data = response.data || response; // apiClient return format
      setProfile(data);
      const values = toForm(data);
      setFormData(values);
      setSavedForm(values);
    } catch (err) {
      setAlert({ type: "error", message: err.message || "Failed to load profile." });
    } finally {
      setLoading(false);
    }
  };

  // 2. Input changes ("address.city" style names update nested objects)
  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name.includes(".")) {
      const [parent, child] = name.split(".");
      setFormData((prev) => ({ ...prev, [parent]: { ...prev[parent], [child]: value } }));
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }
  };

  // 3. Save profile
  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setAlert(null);
    try {
      // The photo is saved by its own upload, so it is not sent here
      const { avatar_url, ...payload } = formData; // eslint-disable-line no-unused-vars
      await customerService.updateProfile(payload);
      setAlert({ type: "success", message: "Profile updated successfully!" });
      setIsEditing(false);
      fetchProfile(); // refresh data
    } catch (err) {
      setAlert({ type: "error", message: err.message || "Failed to update profile." });
    } finally {
      setSaving(false);
    }
  };

  // Photo is uploaded and saved straight away (JPG/PNG, max 2MB)
  const handlePhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setAlert(null);
    if (!PHOTO_TYPES.includes(file.type)) return setAlert({ type: "error", message: "Upload a JPG or PNG image." });
    if (file.size > PHOTO_MAX_BYTES) return setAlert({ type: "error", message: "Photo must be 2MB or smaller." });
    setPhotoBusy(true);
    try {
      const res = await customerService.uploadPhoto(file);
      const url = res?.avatar_url || "";
      setFormData((prev) => ({ ...prev, avatar_url: url }));
      setSavedForm((prev) => ({ ...prev, avatar_url: url }));
      setAlert({ type: "success", message: "Profile photo updated." });
    } catch (err) {
      setAlert({ type: "error", message: err.message || "Could not upload the photo." });
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleCancel = () => {
    setFormData(savedForm);
    setIsEditing(false);
    setAlert(null);
  };

  // 4. Delete account
  const handleDeleteAccount = async () => {
    setDeleting(true);
    try {
      await customerService.deleteAccount();
      await logout(); // clear local auth state
      router.push("/login");
    } catch (err) {
      setAlert({ type: "error", message: err.message || "Failed to delete account." });
      setShowDeleteModal(false);
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-b-2 border-[#F97316]" />
      </div>
    );
  }

  const v = savedForm; // what is saved, shown in view mode
  const name = `${v.first_name} ${v.last_name}`.trim() || "Customer";
  const initials = `${v.first_name?.[0] || ""}${v.last_name?.[0] || ""}`.toUpperCase();
  const accountStatus = profile?.user?.account_status || "Active";
  const dirty = JSON.stringify(formData) !== JSON.stringify(savedForm);

  const checks = [
    ["Phone number", v.phone_number],
    ["Profile photo", v.avatar_url],
    ["Short bio", v.bio],
    ["Address", v.address.street && v.address.city]
  ];
  const doneCount = checks.filter(([, ok]) => ok).length;
  const percent = Math.round((doneCount / checks.length) * 100);

  return (
    <div className="w-full space-y-5 pb-24">
      <AuthAlert type={alert?.type} message={alert?.message} />

      {!isEditing ? (
        <>
          {/* Header card */}
          <section className={card}>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex flex-wrap items-center gap-4">
                <Avatar url={v.avatar_url} initials={initials} />
                <div>
                  <h1 className="text-2xl font-bold capitalize text-[#0F172A]">{name}</h1>
                  <p className="text-sm text-[#64748B]">Customer{v.address.city ? ` | ${v.address.city}` : ""}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="mt-3 rounded-lg bg-[#F97316] px-5 py-2 text-sm font-semibold text-[#0F172A] hover:bg-[#EA580C]"
              >
                Edit profile
              </button>
            </div>

            <div className="mt-5 grid gap-3 border-t border-[#E2E8F0] pt-5 sm:grid-cols-2">
              <StatusCard
                label="Account status"
                value={accountStatus}
                hint={accountStatus === "Active" ? "Your account is in good standing." : "Contact support@serviq.lk"}
              />
              <StatusCard
                label="Profile completion"
                value={`${percent}%`}
                hint={percent < 100 ? "Add your details so providers can reach you." : "Your profile is complete."}
                tone={statusTone(percent === 100 ? "Active" : "")}
              />
            </div>
          </section>

          {!(v.address.street && v.address.city) && (
            <div className="rounded-xl border border-[#FDBA74] bg-[#FFEDD5] px-4 py-3 text-sm text-[#0F172A]">
              Add your address so providers know where to come.{" "}
              <button type="button" onClick={() => setIsEditing(true)} className="font-semibold underline">Complete your profile</button>
            </div>
          )}

          <div className="grid gap-5 lg:grid-cols-3">
            <div className="grid gap-5 lg:col-span-2 lg:grid-rows-[auto_auto_1fr] 2xl:grid-cols-2 2xl:grid-rows-[auto_1fr]">
              <section className={card}>
                <h2 className="mb-2 text-base font-bold text-[#0F172A]">Contact details</h2>
                <dl>
                  <Row label="Full name" value={`${v.first_name} ${v.last_name}`.trim()} />
                  <Row label="Email" value={profile?.user?.email} />
                  <Row label="Phone" value={v.phone_number} />
                </dl>
              </section>

              <section className={card}>
                <h2 className="mb-2 text-base font-bold text-[#0F172A]">Address</h2>
                <dl>
                  <Row label="Street" value={v.address.street} />
                  <Row label="City" value={v.address.city} />
                  <Row label="State / Province" value={v.address.state} />
                  <Row label="Postal code" value={v.address.postal_code} />
                </dl>
              </section>

              <section className={`${card} 2xl:col-span-2`}>
                <h2 className="mb-2 text-base font-bold text-[#0F172A]">About</h2>
                <p className="whitespace-pre-line text-sm text-[#334155]">{v.bio || <span className="text-[#94A3B8]">Not provided</span>}</p>
              </section>
            </div>

            <aside className="flex flex-col gap-5">
              <section className={card}>
                <h2 className="mb-2 text-base font-bold text-[#0F172A]">Preferences</h2>
                <dl>
                  <Row label="Language" value={LANGUAGES[v.preferences.language] || v.preferences.language} />
                </dl>
              </section>

                <section className={`${card} flex-1`}>
                <div className="mb-2 flex items-center justify-between">
                  <h2 className="text-base font-bold text-[#0F172A]">Profile strength</h2>
                  <span className="text-sm font-semibold text-[#B45309]">{percent}%</span>
                </div>
                <div className="mb-3 h-2 rounded-full bg-[#F1F5F9]" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label="Profile strength">
                  <div className="h-2 rounded-full bg-[#F97316]" style={{ width: `${percent}%` }} />
                </div>
                <ul>
                  {checks.map(([label, ok]) => (
                    <li key={label} className="flex items-center gap-2 py-1.5 text-sm">
                      <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-bold ${ok ? "bg-[#DCFCE7] text-[#15803D]" : "bg-[#F1F5F9] text-[#64748B]"}`}>
                        {ok ? "✓" : ""}
                      </span>
                      <span className={ok ? "text-[#0F172A]" : "text-[#64748B]"}>{label}</span>
                    </li>
                  ))}
                </ul>
              </section>
            </aside>
          </div>
                    {/* Danger zone */}
          <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-5 sm:p-6">
            <div>
              <h2 className="text-base font-bold text-[#DC2626]">Delete account</h2>
              <p className="mt-1 text-sm text-[#64748B]">This permanently removes your account, bookings and history. It cannot be undone.</p>
            </div>
            <button
              type="button"
              onClick={() => { setDeleteText(""); setShowDeleteModal(true); }}
              className="rounded-lg border border-[#DC2626] bg-white px-5 py-2 text-sm font-semibold text-[#DC2626] hover:bg-[#DC2626] hover:text-white"
            >
              Delete my account
            </button>
          </section>
        </>
      ) : (
        <form onSubmit={handleSave} noValidate className="space-y-5">
          <div>
            <h1 className="text-2xl font-bold text-[#0F172A]">Edit Profile</h1>
            <p className="text-sm text-[#64748B]">
              <button type="button" onClick={handleCancel} className="hover:underline">Profile</button> &rsaquo; Edit Profile
            </p>
          </div>

          <div className="grid gap-5 xl:grid-cols-2">
            {/* Personal information */}
            <section className={card}>
              <h2 className="mb-4 text-base font-bold text-[#0F172A]">Personal Information</h2>
              <div className="mb-5 flex items-center gap-4">
                <Avatar url={formData.avatar_url} initials={initials} size="h-20 w-20 text-xl" />
                <div>
                  <label className={`inline-block rounded-lg border border-[#F97316] bg-white px-4 py-2 text-sm font-semibold text-[#0F172A] hover:bg-[#FFF7ED] ${photoBusy ? "cursor-wait opacity-60" : "cursor-pointer"}`}>
                    {photoBusy ? "Uploading..." : formData.avatar_url ? "Change photo" : "Upload photo"}
                    <input type="file" accept="image/jpeg,image/png" className="sr-only" onChange={handlePhoto} disabled={photoBusy} />
                  </label>
                  <p className="mt-1 text-xs text-[#64748B]">JPG or PNG, max 2MB. Saved as soon as you choose it.</p>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="First Name">
                  <input type="text" name="first_name" value={formData.first_name} onChange={handleChange} className={inputCls} />
                </Field>
                <Field label="Last Name">
                  <input type="text" name="last_name" value={formData.last_name} onChange={handleChange} className={inputCls} />
                </Field>
                <Field label="Email Address" hint="Email cannot be changed here.">
                  <input type="email" value={profile?.user?.email || ""} disabled className={inputCls} />
                </Field>
                <Field label="Phone Number">
                  <input type="text" name="phone_number" value={formData.phone_number} onChange={handleChange} className={inputCls} />
                </Field>
              </div>
            </section>

            {/* Address + preferences */}
            <div className="space-y-5">
              <section className={card}>
                <h2 className="mb-4 text-base font-bold text-[#0F172A]">Address Details</h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Street">
                    <input type="text" name="address.street" value={formData.address.street} onChange={handleChange} placeholder="12/4 Temple Road" className={inputCls} />
                  </Field>
                  <Field label="City">
                    <input type="text" name="address.city" value={formData.address.city} onChange={handleChange} placeholder="Colombo" className={inputCls} />
                  </Field>
                  <Field label="State / Province">
                    <input type="text" name="address.state" value={formData.address.state} onChange={handleChange} placeholder="Western" className={inputCls} />
                  </Field>
                  <Field label="Postal Code">
                    <input type="text" name="address.postal_code" value={formData.address.postal_code} onChange={handleChange} placeholder="00300" className={inputCls} />
                  </Field>
                </div>
              </section>

              <section className={card}>
                <h2 className="mb-4 text-base font-bold text-[#0F172A]">Preferences</h2>
                <div className="max-w-xs">
                  <Field label="Language">
                    <select name="preferences.language" value={formData.preferences.language} onChange={handleChange} className={inputCls}>
                      <option value="en">English</option>
                      <option value="si">Sinhala</option>
                      <option value="ta">Tamil</option>
                    </select>
                  </Field>
                </div>
              </section>
            </div>

            {/* Bio */}
            <section className={`${card} xl:col-span-2`}>
              <h2 className="mb-4 text-base font-bold text-[#0F172A]">Short Bio</h2>
              <Field label="About you">
                <textarea name="bio" rows={3} value={formData.bio} onChange={handleChange} placeholder="A few words about you..." className={inputCls} />
              </Field>
              <p className={`mt-1 text-right text-xs ${formData.bio.length > 500 ? "text-[#DC2626]" : "text-[#64748B]"}`}>{formData.bio.length}/500</p>
            </section>
          </div>

          {/* Sticky save bar */}
          <div className="mb-24 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-white px-5 py-3 shadow-sm">
            <p className={`hidden text-sm sm:block ${dirty ? "text-[#B45309]" : "text-[#64748B]"}`}>
              {dirty ? "● You have unsaved changes" : "No changes yet"}
            </p>
            <div className="flex w-full gap-3 sm:w-auto">
              <button type="button" onClick={handleCancel} className="flex-1 rounded-lg border border-[#E2E8F0] bg-white px-6 py-2.5 text-sm font-semibold text-[#0F172A] hover:bg-[#FFF7ED] sm:flex-none">
                Cancel
              </button>
              <button type="submit" disabled={saving || photoBusy} className="flex-1 rounded-lg bg-[#F97316] px-6 py-2.5 text-sm font-semibold text-[#0F172A] hover:bg-[#EA580C] disabled:opacity-60 sm:flex-none">
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Delete confirmation */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 p-4" role="dialog" aria-modal="true" aria-labelledby="delete-title">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-[#FEE2E2] text-lg font-bold text-[#DC2626]" aria-hidden="true">!</div>
            <h3 id="delete-title" className="text-lg font-bold text-[#0F172A]">Delete your account?</h3>
            <p className="mt-2 text-sm text-[#64748B]">Your profile, bookings and history will be permanently removed. This cannot be undone.</p>
            <label htmlFor="delete-confirm" className="mt-4 block text-xs font-semibold text-[#0F172A]">
              Type <span className="font-mono text-[#DC2626]">DELETE</span> to confirm
            </label>
            <input id="delete-confirm" value={deleteText} onChange={(e) => setDeleteText(e.target.value)} placeholder="DELETE" autoComplete="off" className={`${inputCls} mt-1.5`} />
            <div className="mt-5 flex justify-end gap-3">
              <button type="button" onClick={() => setShowDeleteModal(false)} disabled={deleting} className="rounded-lg border border-[#E2E8F0] bg-white px-5 py-2 text-sm font-semibold text-[#0F172A] hover:bg-[#FFF7ED]">
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteAccount}
                disabled={deleting || deleteText !== "DELETE"}
                className="flex items-center gap-2 rounded-lg bg-[#DC2626] px-5 py-2 text-sm font-semibold text-white hover:bg-[#B91C1C] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {deleting && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />}
                {deleting ? "Deleting..." : "Delete account"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}