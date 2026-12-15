"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { providerService } from "@/services/providerService";
import ProviderProfileForm from "@/components/provider/ProviderProfileForm";

export default function EditProviderProfilePage() {
  const router = useRouter();
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    providerService.getMyProfile().then(setProfile).catch((e) => setError(e.message));
  }, []);

  return (
          <div className="w-full pb-10">
      <h1 className="text-2xl font-bold text-[#0F172A]">Edit Profile</h1>
      <p className="mb-6 text-sm text-[#64748B]">
        <Link href="/provider/profile" className="hover:underline">Profile</Link> &rsaquo; Edit Profile
      </p>
      {error && <p role="alert" className="rounded-lg bg-[#FEF2F2] px-4 py-3 text-sm text-[#DC2626]">{error}</p>}
      {!profile && !error && <p className="text-sm text-[#64748B]">Loading...</p>}
      {profile && (
        <ProviderProfileForm
          profile={profile}
          submitLabel="Save Changes"
          onCancel={() => router.push("/provider/profile")}
          onSubmit={async (payload) => {
            await providerService.updateMyProfile(payload);
            router.push("/provider/profile");
          }}
        />
      )}
    </div>
  );
}