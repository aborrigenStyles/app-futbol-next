import { Timestamp } from "firebase/firestore";
import type { PlayerStat, Ratings } from "./types";

export function cn(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

export function toDate(t: Timestamp | Date | null | undefined): Date | null {
  if (!t) return null;
  if (t instanceof Date) return t;
  if (typeof (t as Timestamp).toDate === "function") return (t as Timestamp).toDate();
  return null;
}

const LOCALE = "es-ES";

export function formatDate(t: Timestamp | Date | null | undefined, opts?: Intl.DateTimeFormatOptions) {
  const d = toDate(t);
  if (!d) return "";
  return d.toLocaleDateString(LOCALE, opts ?? { weekday: "short", day: "numeric", month: "short" });
}

export function formatTime(t: Timestamp | Date | null | undefined) {
  const d = toDate(t);
  if (!d) return "";
  return d.toLocaleTimeString(LOCALE, { hour: "2-digit", minute: "2-digit" });
}

export function formatDateTime(t: Timestamp | Date | null | undefined) {
  return `${formatDate(t, { weekday: "long", day: "numeric", month: "long" })} · ${formatTime(t)}`;
}

/** "Hoy", "Mañana", "En 3 días", "Hace 2 días"… */
export function relativeDay(t: Timestamp | Date | null | undefined) {
  const d = toDate(t);
  if (!d) return "";
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((startOf(d) - startOf(new Date())) / 86_400_000);
  if (diff === 0) return "Hoy";
  if (diff === 1) return "Mañana";
  if (diff === -1) return "Ayer";
  if (diff > 1) return `En ${diff} días`;
  return `Hace ${-diff} días`;
}

/** Convierte "2026-12-20" + "19:30" en Timestamp. */
export function toTimestamp(date: string, time: string) {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  return Timestamp.fromDate(new Date(y, m - 1, d, hh, mm));
}

export function toInputDate(d: Date) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export const POSITIONS = ["POR", "DFC", "LD", "LI", "MCD", "MC", "MCO", "ED", "EI", "DC"] as const;

export const RATING_KEYS: { key: keyof Ratings; label: string }[] = [
  { key: "vel", label: "RIT" }, // "vel" se mantiene como clave interna; en la carta se muestra RITMO
  { key: "tir", label: "TIR" },
  { key: "pas", label: "PAS" },
  { key: "reg", label: "REG" },
  { key: "def", label: "DEF" },
  { key: "fis", label: "FÍS" },
];

export const DEFAULT_RATINGS: Ratings = { vel: 60, tir: 60, pas: 60, reg: 60, def: 60, fis: 60 };

export function overall(r?: Ratings | null) {
  const v = r ?? DEFAULT_RATINGS;
  const vals = RATING_KEYS.map(({ key }) => v[key] ?? 0);
  return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
}

export type CardTier = "bronce" | "plata" | "oro";
export function cardTier(ovr: number): CardTier {
  if (ovr >= 75) return "oro";
  if (ovr >= 65) return "plata";
  return "bronce";
}

export function randomCode(len = 6) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  const arr = new Uint32Array(len);
  crypto.getRandomValues(arr);
  for (const n of arr) out += chars[n % chars.length];
  return out;
}

export function youtubeId(url: string): string | null {
  const m = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/);
  return m ? m[1] : null;
}

export function euros(n: number) {
  return n.toLocaleString(LOCALE, { style: "currency", currency: "EUR" });
}

/** Frases propias para el "mensaje del día" cuando el profe no ha escrito uno. */
export const PHRASES = [
  "Hoy no se juega con las piernas: se juega con las ganas. Sal a ganar cada balón.",
  "El equipo que más corre para el compañero es el que más disfruta. Vamos juntos.",
  "Cada entrenamiento suma. Hoy es un día más para ser mejor que ayer.",
  "Presión alta, cabeza fría y corazón caliente. Ese es nuestro estilo.",
  "No importa el marcador del último partido. Importa el primer balón de hoy.",
  "Si fallas, pide la siguiente. Los buenos jugadores no se esconden.",
  "Habla en el campo, ayuda al de al lado y deja todo. El resto llega solo.",
  "Llegar puntual también es ganar. Te esperamos con las botas atadas.",
  "Juega sencillo, juega rápido, juega para el equipo.",
  "Hoy alguien va a hacer la jugada del partido. ¿Por qué no tú?",
];

export function phraseOfTheDay(seed = new Date()) {
  const day = Math.floor(seed.getTime() / 86_400_000);
  return PHRASES[day % PHRASES.length];
}

export interface StatTotals {
  matches: number;
  minutes: number;
  goals: number;
  assists: number;
  shotsOnTarget: number;
  yellowCards: number;
  redCards: number;
  avgRating: number | null;
}

export function sumStats(stats: PlayerStat[]): StatTotals {
  const rated = stats.filter((s) => typeof s.rating === "number");
  return {
    matches: stats.length,
    minutes: stats.reduce((a, s) => a + (s.minutes || 0), 0),
    goals: stats.reduce((a, s) => a + (s.goals || 0), 0),
    assists: stats.reduce((a, s) => a + (s.assists || 0), 0),
    shotsOnTarget: stats.reduce((a, s) => a + (s.shotsOnTarget || 0), 0),
    yellowCards: stats.reduce((a, s) => a + (s.yellowCards || 0), 0),
    redCards: stats.reduce((a, s) => a + (s.redCards || 0), 0),
    avgRating: rated.length
      ? Math.round((rated.reduce((a, s) => a + (s.rating || 0), 0) / rated.length) * 10) / 10
      : null,
  };
}

export function errorMessage(e: unknown) {
  const code = (e as { code?: string })?.code ?? "";
  const map: Record<string, string> = {
    "auth/invalid-credential": "Email o contraseña incorrectos.",
    "auth/user-not-found": "No existe una cuenta con ese email.",
    "auth/wrong-password": "Contraseña incorrecta.",
    "auth/email-already-in-use": "Ya hay una cuenta con ese email.",
    "auth/weak-password": "La contraseña debe tener al menos 6 caracteres.",
    "auth/invalid-email": "El email no es válido.",
    "auth/too-many-requests": "Demasiados intentos. Prueba en unos minutos.",
    "permission-denied": "No tienes permiso para hacer esto.",
  };
  return map[code] ?? (e instanceof Error ? e.message : "Ha ocurrido un error.");
}
