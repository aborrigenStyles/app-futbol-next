import type { Timestamp } from "firebase/firestore";

export type Role = "player" | "coach" | "director" | "admin" | "store";

export const ROLE_LABEL: Record<Role, string> = {
  player: "Jugador",
  coach: "Profesor / entrenador",
  director: "Director de equipo",
  admin: "Administrador",
  store: "Tienda aliada",
};

/** Valoraciones de la carta (0-99). */
export interface Ratings {
  /** Ritmo (se muestra como RIT). */
  vel: number;
  tir: number;
  pas: number;
  reg: number;
  def: number;
  fis: number;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: Role;
  teamId?: string | null;
  joinCode?: string | null;
  storeId?: string | null;
  number?: number | null;
  position?: string | null;
  /** Código ISO de país en minúsculas (es, co, ar…). */
  nationality?: string | null;
  photoUrl?: string | null;
  ratings?: Ratings | null;
  fcmTokens?: string[];
  createdAt?: Timestamp;
}

export interface Team {
  id: string;
  name: string;
  joinCode: string;
  crestUrl?: string | null;
  createdAt?: Timestamp;
}

export type EventType = "match" | "training";
export type EventStatus = "scheduled" | "cancelled" | "played";

export interface TeamEvent {
  id: string;
  teamId: string;
  type: EventType;
  title?: string | null;
  opponent?: string | null;
  /** Si el rival es un equipo de la app, su id (el nombre se guarda igualmente en opponent). */
  opponentTeamId?: string | null;
  location: string;
  startsAt: Timestamp;
  durationMin?: number;
  notes?: string | null;
  status: EventStatus;
  result?: { for: number; against: number } | null;
  createdBy: string;
}

export type AttendanceStatus = "yes" | "no" | "maybe";

export interface Attendance {
  id: string; // uid del jugador
  status: AttendanceStatus;
  reason?: string | null;
  updatedAt?: Timestamp;
}

/** Origen de las estadísticas. Hoy "manual"; mañana el proveedor de cámara. */
export type StatsSource = "manual" | "veo" | "pixellot" | "custom";

export interface PlayerStat {
  id: string; // `${eventId}_${uid}`
  eventId: string;
  teamId: string;
  uid: string;
  date: Timestamp;
  minutes: number;
  goals: number;
  assists: number;
  shotsOnTarget: number;
  yellowCards: number;
  redCards: number;
  rating?: number | null; // 1-10
  // Datos que llegarán con la cámara (Plan Pro)
  distanceKm?: number | null;
  heatmap?: number[] | null; // rejilla aplanada 12x8
  source: StatsSource;
}

export interface Highlight {
  id: string;
  teamId: string;
  eventId?: string | null;
  title: string;
  url: string;
  playerIds: string[];
  createdAt?: Timestamp;
}

export type MessageType = "notice" | "motivation";

export interface TeamMessage {
  id: string;
  authorId: string;
  authorName: string;
  text: string;
  type: MessageType;
  createdAt?: Timestamp;
}

export interface Tournament {
  id: string;
  name: string;
  season?: string | null;
  prize?: string | null;
  teamIds: string[];
  status: "active" | "finished";
  createdAt?: Timestamp;
}

export interface TournamentMatch {
  id: string;
  homeTeamId: string;
  awayTeamId: string;
  date: Timestamp;
  homeGoals?: number | null;
  awayGoals?: number | null;
  played: boolean;
}

export interface Store {
  id: string;
  name: string;
  website?: string | null;
  logoUrl?: string | null;
  createdAt?: Timestamp;
}

export interface Product {
  id: string;
  storeId: string;
  name: string;
  description?: string | null;
  price: number;
  discountPct: number;
  imageUrl?: string | null;
  couponCode?: string | null;
  link?: string | null;
  active: boolean;
  createdAt?: Timestamp;
}
