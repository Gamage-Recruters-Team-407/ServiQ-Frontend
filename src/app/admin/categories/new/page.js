"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { serviceService } from "@/services/serviceService";
import CategoryForm from "@/components/services/CategoryForm";

export default function AddAdminCategoryPage() {
  const router = useRouter();

  return (
    <div className="max-w-3xl space-y-5">
      <div>
        <p className="text-xs font-medium text-[#64748B]">
          <Link href="/admin/categories" className="hover:text-[#EA580C] hover:underline">
            Service Category Management
          </Link>{" "}
          &rsaquo; Add Category
        </p>
        <h1 className="mt-1 text-2xl font-bold text-[#0F172A]">Add Service Category</h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Create a new marketplace category or subcategory for services (SRS §9.2).
        </p>
      </div>

      <CategoryForm
        submitLabel="Create Category"
        onCancel={() => router.push("/admin/categories")}
        onSubmit={async (payload) => {
          await serviceService.createCategory(payload);
          router.push("/admin/categories");
        }}
      />
    </div>
  );
}
