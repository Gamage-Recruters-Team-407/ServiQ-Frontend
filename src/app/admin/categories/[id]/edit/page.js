"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { serviceService } from "@/services/serviceService";
import CategoryForm from "@/components/services/CategoryForm";

export default function EditAdminCategoryPage() {
  const params = useParams();
  const router = useRouter();
  const categoryId = typeof params?.id === "string" ? params.id : "";

  const [category, setCategory] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!categoryId) return;
    let mounted = true;
    serviceService
      .getCategoryById(categoryId)
      .then((res) => {
        if (mounted) setCategory(res?.data || null);
      })
      .catch((err) => {
        if (mounted) setError(err.message || "Failed to load category details.");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [categoryId]);

  return (
      <div className="w-full space-y-5 pb-14">
        <div>
          <p className="text-xs font-medium text-[#64748B]">
            <Link href="/admin/categories" className="hover:text-[#EA580C] hover:underline">
              Service Category Management
            </Link>{" "}
            &rsaquo; Edit Category
          </p>
          <h1 className="mt-1 text-2xl font-bold text-[#0F172A]">Edit Service Category</h1>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-sm text-[#DC2626]"
          >
            {error}
          </div>
        )}

        {loading && <p className="text-sm text-[#64748B]">Loading category...</p>}

        {!loading && category && (
          <CategoryForm
            initialData={category}
            submitLabel="Save Changes"
            onCancel={() => router.push("/admin/categories")}
            onSubmit={async (payload) => {
              await serviceService.updateCategory(categoryId, payload);
              router.push("/admin/categories");
            }}
          />
        )}
      </div>
      );
}
