"use client";

import { collection, doc, orderBy, query, where } from "firebase/firestore";
import { db } from "./firebase";
import { useCollection, useDoc, useNow } from "./hooks";
import type { Store, Team, TeamEvent, UserProfile } from "./types";
import { toDate } from "./utils";

/** Todos los equipos (para nombres, selects y clasificaciones). */
export function useTeams() {
  return useCollection<Team>(query(collection(db, "teams"), orderBy("name")), "teams");
}

export function useTeam(teamId?: string | null) {
  return useDoc<Team>(teamId ? doc(db, "teams", teamId) : null, `team:${teamId}`);
}

/** Jugadores (y profe) de un equipo. */
export function useTeamMembers(teamId?: string | null) {
  const res = useCollection<UserProfile>(
    teamId ? query(collection(db, "users"), where("teamId", "==", teamId)) : null,
    `members:${teamId}`,
  );
  const sorted = [...res.data].sort((a, b) => (a.number ?? 999) - (b.number ?? 999) || a.name.localeCompare(b.name));
  return { ...res, data: sorted, players: sorted.filter((u) => u.role === "player") };
}

/** Eventos de un equipo ordenados por fecha. Filtra en cliente para no depender de índices compuestos. */
export function useTeamEvents(teamId?: string | null) {
  const res = useCollection<TeamEvent>(
    teamId ? query(collection(db, "events"), where("teamId", "==", teamId)) : null,
    `events:${teamId}`,
  );
  const sorted = [...res.data].sort(
    (a, b) => (toDate(a.startsAt)?.getTime() ?? 0) - (toDate(b.startsAt)?.getTime() ?? 0),
  );
  const now = useNow();
  const upcoming = sorted.filter(
    (e) => (toDate(e.startsAt)?.getTime() ?? 0) + (e.durationMin ?? 90) * 60_000 >= now,
  );
  const past = sorted.filter((e) => !upcoming.includes(e)).reverse();
  return { ...res, data: sorted, upcoming, past };
}

export function useStores() {
  return useCollection<Store>(query(collection(db, "stores"), orderBy("name")), "stores");
}

export function teamName(teams: Team[], id?: string | null) {
  return teams.find((t) => t.id === id)?.name ?? "—";
}

export function eventTitle(e: TeamEvent) {
  if (e.type === "match") return e.opponent ? `vs ${e.opponent}` : e.title || "Partido";
  return e.title || "Entrenamiento";
}
