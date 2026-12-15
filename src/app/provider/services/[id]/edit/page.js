"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { serviceService } from "@/services/serviceService";
import ServiceForm from "@/components/services/ServiceForm";
import { SERVICE_STATUSES } from "@/utils/constants";

export default function EditProviderServicePage() {
  const params = useParams();
  const router = useRouter();
  const serviceId = typeof params?.id === "string" ? params.id : "";

  const [service, setService] = useState(null);
  const [eligible, setEligible] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!serviceId) return;
    let mounted = true;
    Promise.all([
      serviceService.getServiceById(serviceId),
      serviceService.getMyServices({ limit: 1 }).catch(() => null)
    ])
      .then(([svcRes, mineRes]) => {
        if (!mounted) return;
        setService(svcRes?.data || null);
        if (mineRes?.provider_eligibility) {
          setEligible(Boolean(mineRes.provider_eligibility.is_eligible));
        }
      })
      .catch((err) => {
        if (mounted) setError(err.message || "Failed to load service details.");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [serviceId]);

  const isArchived = service?.status === SERVICE_STATUSES.ARCHIVED;

  return (
      <div className="w-full space-y-5 pb-14">
        <div>
          <p className="text-xs font-medium text-[#64748B]">
            <Link href="/provider/services" className="hover:text-[#EA580C] hover:underline">
              My Services
            </Link>{" "}
            &rsaquo; Edit Service
          </p>
          <h1 className="mt-1 text-2xl font-bold text-[#0F172A]">Edit Provider Service</h1>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-sm text-[#DC2626]"
          >
            {error}
          </div>
        )}

        {loading && <p className="text-sm text-[#64748B]">Loading service...</p>}

        {!loading && isArchived && (
          <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-5 text-sm text-[#991B1B] space-y-2">
            <p className="font-semibold">This service is Archived and cannot be edited.</p>
            <p className="text-xs">
              Contact a platform administrator if you need this service restored.
            </p>
            <Link
              href="/provider/services"
              className="inline-block pt-1 text-xs font-semibold underline"
            >
              &larr; Back to My Services
            </Link>
          </div>
        )}

        {!loading && service && !isArchived && (
          <ServiceForm
            mode="provider"
            initialData={service}
            providerEligible={eligible}
            submitLabel="Save Changes"
            onCancel={() => router.push("/provider/services")}
            onSubmit={async (payload) => {
              await serviceService.updateService(serviceId, payload);
              router.push("/provider/services");
            }}
          />
        )}
      </div>
      );
}
