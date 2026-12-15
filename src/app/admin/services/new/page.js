"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { serviceService } from "@/services/serviceService";
import ServiceForm from "@/components/services/ServiceForm";

export default function AddAdminServicePage() {
  const router = useRouter();

  return (
      <div className="w-full space-y-5 pb-14">
        <div>
          <p className="text-xs font-medium text-[#64748B]">
            <Link href="/admin/services" className="hover:text-[#EA580C] hover:underline">
              Service Management
            </Link>{" "}
            &rsaquo; Add Service
          </p>
          <h1 className="mt-1 text-2xl font-bold text-[#0F172A]">Add Catalogue Service</h1>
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
