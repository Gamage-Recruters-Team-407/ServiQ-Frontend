
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getCustomerProviderList } from "@/services/publicProviderService";

export default function CustomerProvidersPage() {
  const [providers, setProviders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchProviders();
  }, []);

  const fetchProviders = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await getCustomerProviderList();

      if (response.success) {
        setProviders(response.data || []);
      } else {
        setError(response.message || "Unable to load providers");
      }
    } catch (err) {
      console.error("Provider loading error:", err);
      setError(
        err.response?.data?.message ||
        "Unable to load providers. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <p className="text-gray-600">Loading providers...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-5xl px-6 py-16 text-center">
        <p className="text-red-600 mb-4">{error}</p>

        <button
          onClick={fetchProviders}
          className="rounded-lg bg-blue-600 px-5 py-2 text-white hover:bg-blue-700"
        >
          Try Again
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-10 sm:px-8">

      <div className="mx-auto max-w-7xl">

        {/* Page Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-800">
            Find Service Providers
          </h1>

          <p className="mt-2 text-gray-500">
            Explore verified service providers and their services.
          </p>

          <p className="mt-3 text-sm font-medium text-blue-600">
            {providers.length} providers available
          </p>
        </div>

        {/* Empty State */}
        {providers.length === 0 ? (
          <div className="rounded-xl bg-white p-12 text-center shadow-sm">
            <h2 className="text-xl font-semibold text-gray-700">
              No Providers Available
            </h2>

            <p className="mt-2 text-gray-500">
              There are currently no verified providers available.
            </p>
          </div>
        ) : (

          /* Provider Cards */
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">

            {providers.map((provider) => (

              <div
                key={provider.provider_id}
                className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
              >

                {/* Provider Header */}
                <div className="p-6">

                  <div className="flex items-center gap-4">
<img
  src={provider.profile_image || "/images/default-avatar.svg"}
  alt={provider.name}
  className="h-20 w-20 rounded-full border object-cover"
  onError={(e) => {
    e.currentTarget.onerror = null;
    e.currentTarget.src = "/images/default-avatar.svg";
  }}
/>

                    <div className="min-w-0 flex-1">

                      <h2 className="truncate text-lg font-bold text-gray-800">
                        {provider.name}
                      </h2>

                      <p className="text-sm text-blue-600">
                        {provider.provider_type}
                      </p>

                      <p className="mt-1 text-sm text-gray-500">
                        {provider.experience?.years || 0} years experience
                      </p>

                    </div>

                  </div>

                  {/* Rating */}
                  <div className="mt-4 flex items-center gap-2">

                    <span className="text-yellow-500">★</span>

                    <span className="font-semibold text-gray-800">
                      {Number(provider.rating_average || 0).toFixed(1)}
                    </span>

                    <span className="text-sm text-gray-500">
                      ({provider.rating_count || 0} reviews)
                    </span>

                  </div>

                  {/* Bio */}
                  <div className="mt-5">

                    <h3 className="mb-1 font-semibold text-gray-700">
                      About Provider
                    </h3>

                    <p className="text-sm leading-6 text-gray-600">
                      {provider.experience?.bio ||
                        "No description available."}
                    </p>

                  </div>


                  

                  {/* Service Categories */}
                  <div className="mt-4">

                    <h3 className="mb-2 font-semibold text-gray-700">
                      Service Categories
                    </h3>

                    <div className="flex flex-wrap gap-2">

                      {provider.service_categories?.length > 0 ? (
                        provider.service_categories.map((category) => (
                          <span
                            key={category.id}
                            className="rounded-md bg-green-50 px-3 py-1 text-xs text-green-700"
                          >
                            {category.name}
                          </span>
                        ))
                      ) : (
                        <span className="text-sm text-gray-400">
                          Not provided
                        </span>
                      )}

                    </div>

                  </div>

                  {/* Coverage Areas */}
                  <div className="mt-4">

                    <h3 className="mb-2 font-semibold text-gray-700">
                      Coverage Areas
                    </h3>

                    <p className="text-sm text-gray-600">
                      <span className="font-medium">Cities:</span>{" "}
                      {provider.coverage_areas?.cities?.join(", ") ||
                        "Not provided"}
                    </p>

                    <p className="mt-1 text-sm text-gray-600">
                      <span className="font-medium">Regions:</span>{" "}
                      {provider.coverage_areas?.regions?.join(", ") ||
                        "Not provided"}
                    </p>

                    <p className="mt-1 text-sm text-gray-600">
                      <span className="font-medium">Areas:</span>{" "}
                      {provider.coverage_areas?.areas?.join(", ") ||
                        "Not provided"}
                    </p>

                    <p className="mt-1 text-sm text-gray-600">
                      <span className="font-medium">Service radius:</span>{" "}
                      {provider.coverage_areas?.radius_km || 25} km
                    </p>

                  </div>

                </div>

                {/* Availability Button */}
                <div className="border-t bg-gray-50 p-4">
<Link
  href={ `/customer/availability/${provider.user_id}`}
  className="block w-full rounded-lg bg-blue-600 px-4 py-3 text-center font-semibold text-white transition hover:bg-blue-700"
>
  Check Availability
</Link>

                </div>

              </div>

            ))}

          </div>
        )}

      </div>
    </div>
  );
}
