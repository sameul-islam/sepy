"use client";

import { useCallback, useEffect, useState } from "react";
import {
  DashboardApiError,
  getAdminDashboardSummary,
  type AdminDashboardSummary,
} from "@/lib/admin-dashboard";

interface UseAdminDashboardReturn {
  data: AdminDashboardSummary | null;
  loading: boolean;
  error: string | null;
  retry: () => void;
}

export function useAdminDashboard(): UseAdminDashboardReturn {
  const [data, setData] = useState<AdminDashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  const retry = useCallback(() => {
    setRetryCount((current) => current + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    async function loadDashboard() {
      setLoading(true);
      setError(null);

      try {
        const result = await getAdminDashboardSummary(controller.signal);

        if (cancelled) return;

        setData(result);
      } catch (err) {
        if (cancelled) return;

        if (err instanceof Error && err.name === "AbortError") {
          return;
        }

        if (err instanceof DashboardApiError && err.status === 401) {
          window.location.replace(
            `/session/refresh?returnTo=${encodeURIComponent("/")}`,
          );

          return;
        }

        setError(
          err instanceof Error ? err.message : "Unable to load dashboard data.",
        );
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadDashboard();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [retryCount]);

  return {
    data,
    loading,
    error,
    retry,
  };
}
