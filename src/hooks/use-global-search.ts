import { useEffect, useState } from "react";
import { normalizeApiError, searchSocTelemetry } from "@/services";
import type { ApiErrorShape, GlobalSearchResult } from "@/types";

/**
 * Queries SOC telemetry search via the service layer so TopNavbar does not
 * depend directly on mock datasets.
 */
export function useGlobalSearch(limit = 8) {
  const [query, setQuery] = useState<string>("");
  const [results, setResults] = useState<GlobalSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [error, setError] = useState<ApiErrorShape | null>(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setIsSearching(false);
      setError(null);
      return;
    }

    const controller = new AbortController();
    setIsSearching(true);
    setError(null);

    void searchSocTelemetry({ query: trimmed, limit }, { signal: controller.signal })
      .then((matches) => {
        if (!controller.signal.aborted) {
          setResults(matches);
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setResults([]);
          setError(normalizeApiError(err));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsSearching(false);
        }
      });

    return () => controller.abort();
  }, [query, limit]);

  return {
    query,
    setQuery,
    results,
    isSearching,
    error,
  };
}
