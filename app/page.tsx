"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import { usePreferences } from "@/components/PreferencesProvider";
import { getDefaultRouteForRole } from "@/components/RoleLayoutFrame";

export default function HomePage() {
  const { user, loading } = useAuth();
  const { t } = usePreferences();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    router.replace(getDefaultRouteForRole(user.role));
  }, [user, loading, router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-(--background) text-sm text-zinc-500">
      {t("Loading workspace...")}
    </div>
  );
}
