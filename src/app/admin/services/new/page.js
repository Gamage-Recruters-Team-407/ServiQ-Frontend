"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { serviceService } from "@/services/serviceService";
import ServiceForm from "@/components/services/ServiceForm";

export default function AddAdminServicePage() {
  const router = useRouter();

  return (
    <div className="max-w-4xl space-y-5">
      <div>
        <p className="text-xs font-medium text-[#64748B]">
          <Link href="/admin/services" className="hover:text-[#EA580C] hover:underline">
            Service Management
          </Link>{" "}
          &rsaquo; Add Service
        </p>
        <h1 className="mt-1 text-2xl font-bold text-[#0F172A]">Add Catalogue Service</h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Define a standardized marketplace service template that verified providers can adopt (SRS §9.1).
        </p>
      </div>

      <ServiceForm
        mode="admin"
        submitLabel="Create Catalogue Service"
        onCancel={() => router.push("/admin/services")}
        onSubmit={async (payload) => {
          await serviceService.createService({ ...payload, is_catalog_template: true });
          router.push("/admin/services");
        }}
      />
    </div>
  );
}
