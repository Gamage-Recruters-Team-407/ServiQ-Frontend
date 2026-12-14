"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { serviceService } from "@/services/serviceService";
import { MAX_COMPARE, withIds } from "./compareUtils";

// Keeps the selected provider ids in the URL and caches compare results per provider id.
export function useProviderComparison(initialIds, basePath) {
  const router = useRouter();
  const [selectedIds, setSelectedIds] = useState(initialIds);
  const [catalog, setCatalog] = useState([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [fetched, setFetched] = useState({});
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    serviceService
      .getPublicProviders()
      .then((response) => {
        if (!active) return;
        const list = response.data || [];
        setCatalog(list);
        const known = new Set(list.map((p) => String(p.provider_id)));
        if (known.size) setSelectedIds((ids) => ids.filter((id) => known.has(id)));
      })
      .catch((err) => active && setError(err.message || "Could not load the provider list."))
      .finally(() => active && setCatalogLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const missingKey = selectedIds.filter((id) => !fetched[id]).join(",");

  useEffect(() => {
    if (!missingKey) return;
    let active = true;
    serviceService
      .compareProviders(missingKey.split(","))
      .then((response) => {
        if (!active) return;
        const next = {};
        for (const provider of response.data?.providers || []) next[provider.id] = provider;
        setFetched((prev) => ({ ...prev, ...next }));
        const gone = new Set(response.data?.missing_ids || []);
        if (gone.size) setSelectedIds((ids) => ids.filter((id) => !gone.has(id)));
      })
      .catch((err) => active && setError(err.message || "Could not compare these providers."));
    return () => {
      active = false;
    };
  }, [missingKey]);

  useEffect(() => {
    const target = withIds(basePath, selectedIds);
    if (`${window.location.pathname}${window.location.search}` !== target) {
      router.replace(target, { scroll: false });
    }
  }, [basePath, router, selectedIds]);

  const addProvider = useCallback((id) => {
    setError("");
    setSelectedIds((ids) => (ids.includes(id) || ids.length >= MAX_COMPARE ? ids : [...ids, id]));
  }, []);

  const removeProvider = useCallback((id) => {
    setSelectedIds((ids) => ids.filter((item) => item !== id));
  }, []);

  const compared = useMemo(() => selectedIds.map((id) => fetched[id]).filter(Boolean), [fetched, selectedIds]);

  return {
    selectedIds,
    catalog,
    catalogLoading,
    compared,
    compareLoading: Boolean(missingKey) && !error,
    error,
    addProvider,
    removeProvider,
  };
}
