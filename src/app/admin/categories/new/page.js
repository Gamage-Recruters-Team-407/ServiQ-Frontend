"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { serviceService } from "@/services/serviceService";
import CategoryForm from "@/components/services/CategoryForm";

export default function AddAdminCategoryPage() {
  const router = useRouter();

  return (
      <div className="w-full space-y-5 pb-14">
        <div>
          <p className="text-xs font-medium text-[#64748B]">
            <Link href="/admin/categories" className="hover:text-[#EA580C] hover:underline">
              Service Category Management
            </Link>{" "}
            &rsaquo; Add Category
          </p>
          <h1 className="mt-1 text-2xl font-bold text-[#0F172A]">Add Service Category</h1>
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
