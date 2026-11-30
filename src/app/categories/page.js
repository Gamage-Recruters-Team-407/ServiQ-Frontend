"use client";

import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { categoryService } from "@/services/categoryService";
import CatalogueHeader from "@/components/customer/CatalogueHeader";
import CategoryCard from "@/components/customer/CategoryCard";
import { EmptyState, ErrorState, SkeletonGrid } from "@/components/customer/StateBlocks";

export default function CategoriesPage() {
  const [search, setSearch] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({ status: "loading", categories: [], error: "" });

  // Calls GET /api/categories through categoryService
  useEffect(() => {
    let cancelled = false;

    categoryService
      .getActiveCategories()
      .then((categories) => {
        if (!cancelled) setState({ status: "success", categories, error: "" });
      })
      .catch((err) => {
        if (!cancelled) {
          setState({
            status: "error",
            categories: [],
            error: err?.message || "Could not reach the server.",
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const retry = () => {
    setState((prev) => ({ ...prev, status: "loading" }));
    setAttempt((n) => n + 1);
  };

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return state.categories;
    return state.categories.filter(
      (c) =>
        c.name.toLowerCase().includes(term) ||
        c.description.toLowerCase().includes(term)
    );
  }, [state.categories, search]);

  const { status } = state;
  const hasSearch = search.trim().length > 0;

  return (
    <div className="min-h-screen bg-white">
      <CatalogueHeader />

      {/* Hero */}
      <section className="bg-[#FFF7ED] px-5 py-14 text-center sm:px-8">
        <span className="text-xs font-bold tracking-widest text-[#F97316]">
          SERVICE CATEGORIES
        </span>
        <h1 className="mx-auto mt-3 max-w-2xl text-3xl font-extrabold text-[#0F172A] sm:text-4xl">
          Find the right <span className="text-[#F97316]">service</span> for you
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-[#64748B]">
          Browse categories to discover trusted local professionals near you.
        </p>

        <div className="relative mx-auto mt-8 max-w-md">
          <Search
            className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search categories (e.g. plumbing)"
            aria-label="Search categories"
            className="w-full rounded-xl border border-[#E2E8F0] bg-white py-3 pl-11 pr-4 text-sm text-[#0F172A] outline-none transition focus:border-[#F97316] focus:ring-2 focus:ring-[#FDBA74]"
          />
        </div>
      </section>

      {/* Category grid */}
      <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
        {status === "success" && filtered.length > 0 && (
          <p className="mb-5 text-sm text-[#64748B]">
            Showing {filtered.length} {filtered.length === 1 ? "category" : "categories"}
          </p>
        )}

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {status === "loading" && <SkeletonGrid />}

          {status === "error" && (
            <ErrorState
              title="Couldn't load categories"
              message={state.error}
              onRetry={retry}
            />
          )}

          {status === "success" && filtered.length === 0 && (
            <EmptyState
              title={hasSearch ? "No matching categories" : "No categories available yet"}
              text={
                hasSearch
                  ? "Try a different keyword or clear the search."
                  : "Service categories will appear here once they are added."
              }
              actionLabel={hasSearch ? "Clear search" : undefined}
              onAction={hasSearch ? () => setSearch("") : undefined}
            />
          )}

          {status === "success" &&
            filtered.map((category) => (
              <CategoryCard key={category.id} category={category} />
            ))}
        </div>
      </main>
    </div>
  );
}