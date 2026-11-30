"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { catalogueService } from "@/services/catalogueService";
import CatalogueHeader from "@/components/customer/CatalogueHeader";
// import ServiceCard from "@/components/customer/ServiceCard";
import CatalogueServiceCard from "@/components/customer/CatalogueServiceCard";
import { EmptyState, ErrorState, SkeletonGrid } from "@/components/customer/StateBlocks";

export default function CategoryPage() {
  const { slug } = useParams();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({ status: "loading", category: null, services: [], error: "" });

  useEffect(() => {
    let cancelled = false;

    catalogueService
      .getCategoryWithServices(slug)
      .then(({ category, services }) => {
        if (!cancelled) setState({ status: "success", category, services, error: "" });
      })
      .catch((err) => {
        if (!cancelled) {
          setState({
            status: "error",
            category: null,
            services: [],
            error: err?.message || "Could not reach the server.",
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [slug, attempt]);

  const retry = () => {
    setState((prev) => ({ ...prev, status: "loading" }));
    setAttempt((n) => n + 1);
  };

  const { status, category, services } = state;

  return (
    <div className="min-h-screen bg-white">
      <CatalogueHeader />

      <div className="bg-[#FFF7ED] px-5 py-10 sm:px-8">
        <div className="mx-auto max-w-6xl">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-1 text-sm text-[#64748B]"
          >
            <Link href="/categories" className="hover:text-[#F97316]">
              Categories
            </Link>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
            <span className="font-semibold text-[#0F172A]">
              {category ? category.name : "…"}
            </span>
          </nav>

          {category && (
            <>
              <h1 className="mt-4 text-3xl font-extrabold text-[#0F172A] sm:text-4xl">
                <span className="text-[#F97316]">{category.name}</span> services
              </h1>
              {category.description && (
                <p className="mt-2 max-w-2xl text-[#64748B]">{category.description}</p>
              )}
            </>
          )}
        </div>
      </div>

      <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
        {status === "success" && category && services.length > 0 && (
          <p className="mb-5 text-sm text-[#64748B]">
            {services.length} {services.length === 1 ? "service" : "services"} available
          </p>
        )}

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {status === "loading" && <SkeletonGrid />}

          {status === "error" && (
            <ErrorState title="Couldn't load this category" message={state.error} onRetry={retry} />
          )}

          {status === "success" && !category && (
            <EmptyState
              title="Category not found"
              text="This category does not exist or is no longer available."
              actionLabel="Back to all categories"
              href="/categories"
            />
          )}

          {status === "success" && category && services.length === 0 && (
            <EmptyState
              title="No services in this category yet"
              text="Check back soon, or browse another category."
              actionLabel="Browse all categories"
              href="/categories"
            />
          )}

          {status === "success" &&
            services.map((service) =><CatalogueServiceCard key={service.id} service={service} />
        </div>
      </main>
    </div>
  );
}