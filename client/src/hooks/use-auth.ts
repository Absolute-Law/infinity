import { useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { User } from "@shared/models/auth";

async function fetchUser(): Promise<User | null> {
  const response = await fetch("/api/auth/user", {
    credentials: "include",
  });

  if (response.status === 401) {
    return null;
  }

  if (!response.ok) {
    throw new Error(`${response.status}: ${response.statusText}`);
  }

  return response.json();
}

async function sendAnalytics() {
  try {
    const locale = navigator.language || "en-US";
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "";

    let country = "";
    let city = "";
    try {
      const geo = await fetch("https://ipapi.co/json/", { signal: AbortSignal.timeout(3000) });
      if (geo.ok) {
        const data = await geo.json();
        country = data.country_name || "";
        city = data.city || "";
      }
    } catch {
    }

    await fetch("/api/auth/analytics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ locale, timezone, country, city }),
    });
  } catch {
  }
}

async function logout(): Promise<void> {
  window.location.href = "/api/logout";
}

export function useAuth() {
  const queryClient = useQueryClient();
  const analyticsSent = useRef(false);

  const { data: user, isLoading } = useQuery<User | null>({
    queryKey: ["/api/auth/user"],
    queryFn: fetchUser,
    retry: false,
    staleTime: 1000 * 60 * 5,
    refetchInterval: (query) => {
      const u = query.state.data;
      if (u && (u.status === "pending" || u.status === "approved_pending_code")) {
        return 5000;
      }
      return false;
    },
  });

  useEffect(() => {
    if (user && !analyticsSent.current) {
      analyticsSent.current = true;
      sendAnalytics();
    }
  }, [user]);

  const logoutMutation = useMutation({
    mutationFn: logout,
    onSuccess: () => {
      queryClient.setQueryData(["/api/auth/user"], null);
    },
  });

  return {
    user,
    isLoading,
    isAuthenticated: !!user,
    isApproved: !!user && user.status === "approved",
    isPending: !!user && (user.status === "pending" || user.status === "approved_pending_code"),
    isRejected: !!user && user.status === "rejected",
    isAdmin: !!user && !!user.isAdmin,
    needsCode: !!user && user.status === "approved_pending_code",
    logout: logoutMutation.mutate,
    isLoggingOut: logoutMutation.isPending,
  };
}
