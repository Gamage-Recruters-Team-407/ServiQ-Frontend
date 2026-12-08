"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { serviceService } from "@/services/serviceService";
import ServiceForm from "@/components/services/ServiceForm";

export default function AddProviderServicePage() {
  const router = useRouter();
  const [eligible, setEligible] = useState(false);
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;
    serviceService
      .getMyServices({ limit: 1 })
      .then((res) => {
        if (!mounted) return;
        setEligible(Boolean(res?.provider_eligibility?.is_eligible));
      })
      .catch((err) => {
        if (mounted) {
          setError(err.message || "Unable to verify provider eligibility. Check that the backend server is running.");
        }
      })
      .finally(() => {
        if (mounted) setChecked(true);
      });
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <div className="max-w-4xl space-y-5">
      <div>
        <p className="text-xs font-medium text-[#64748B]">
          <Link href="/provider/services" className="hover:text-[#EA580C] hover:underline">
            My Services
          </Link>{" "}
          &rsaquo; Add Service
        </p>
        <h1 className="mt-1 text-2xl font-bold text-[#0F172A]">Add Provider Service Offering</h1>
        <p className="mt-1 text-sm text-[#64748B]">
          List a new service with your pricing, estimated duration, and service area (SRS §12.2–12.3).
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-sm text-[#DC2626]"
        >
          {error}
        </div>
      )}

      {!checked ? (
        <p className="text-sm text-[#64748B]">Checking provider eligibility...</p>
      ) : (
        <ServiceForm
          mode="provider"
          providerEligible={eligible}
          submitLabel={eligible ? "Publish Service Offering" : "Save Service as Draft"}
          onCancel={() => router.push("/provider/services")}
          onSubmit={async (payload) => {
            await serviceService.createService(payload);
            router.push("/provider/services");
          }}
        />
      )}
    </div>
  );
}
