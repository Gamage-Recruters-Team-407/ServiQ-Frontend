"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { serviceService } from "@/services/serviceService";
import ServiceForm from "@/components/services/ServiceForm";

export default function EditAdminServicePage() {
  const params = useParams();
  const router = useRouter();
  const serviceId = typeof params?.id === "string" ? params.id : "";

  const [service, setService] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!serviceId) return;
    let mounted = true;
    serviceService
      .getServiceById(serviceId)
      .then((res) => {
        if (mounted) setService(res?.data || null);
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

  return (
      <div className="w-full space-y-5 pb-14">
        <div>
          <p className="text-xs font-medium text-[#64748B]">
            <Link href="/admin/services" className="hover:text-[#EA580C] hover:underline">
              Service Management
            </Link>{" "}
            &rsaquo; Edit Service
          </p>
          <h1 className="mt-1 text-2xl font-bold text-[#0F172A]">Edit Service</h1>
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

        {!loading && service && (
          <ServiceForm
            mode="admin"
            initialData={service}
            submitLabel="Save Changes"
            onCancel={() => router.push("/admin/services")}
            onSubmit={async (payload) => {
              await serviceService.updateService(serviceId, payload);
              router.push("/admin/services");
            }}
          />
        )}
      </div>
      );
}
