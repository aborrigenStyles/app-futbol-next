"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loading } from "@/components/ui";
import { useAuth } from "@/lib/auth";

/** Redirige según la sesión y el rol. */
export default function Home() {
  const { user, profile, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user) return router.replace("/login");
    if (profile?.role === "admin") return router.replace("/admin");
    if (profile?.role === "store") return router.replace("/mercado/mi-tienda");
    router.replace("/inicio");
  }, [user, profile, loading, router]);

  return <Loading />;
}
