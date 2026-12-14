"use client";

import type { ReactNode } from "react";
import { useAuth } from "@/lib/auth";
import type { Role } from "@/lib/types";
import { EmptyState } from "./ui";

/** Muestra el contenido solo a los roles indicados. */
export function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { profile } = useAuth();
  if (!profile || !roles.includes(profile.role)) {
    return <EmptyState title="Sin acceso" text="Esta sección no está disponible para tu rol." />;
  }
  return <>{children}</>;
}

/** Aviso para jugadores/profes sin equipo asignado. */
export function NeedsTeam() {
  return (
    <EmptyState
      title="Aún no tienes equipo"
      text="Pide a tu entrenador el código de equipo y añádelo en tu perfil, o espera a que el administrador te asigne uno."
    />
  );
}
