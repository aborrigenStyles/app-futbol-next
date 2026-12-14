/**
 * Punto de conexión para el proveedor de cámara/IA (fase 2: Veo u otro).
 *
 * Cada proveedor implementa StatsProvider y una Cloud Function lo usa para importar
 * los datos de un partido a la colección `playerStats` con su `source`.
 * La app ya muestra cualquier estadística venga de donde venga, así que conectar
 * un proveedor no requiere cambiar pantallas.
 */
import type { PlayerStat, StatsSource } from "../types";

export type ImportedStat = Omit<PlayerStat, "id" | "eventId" | "teamId" | "uid" | "date" | "source"> & {
  /** Dorsal del jugador en el vídeo; se cruza con users.number del equipo. */
  shirtNumber: number;
};

export interface StatsProvider {
  id: Exclude<StatsSource, "manual">;
  /** Devuelve las estadísticas por jugador de un partido del proveedor. */
  importMatch(externalMatchId: string): Promise<ImportedStat[]>;
}

/**
 * Integración con la app madre de la liga (pendiente de saber si tiene API).
 * Idea: una Function sincroniza equipos y jugadores hacia `teams` y `users`.
 */
export interface LeagueAppSync {
  fetchTeams(): Promise<{ externalId: string; name: string }[]>;
  fetchPlayers(teamExternalId: string): Promise<{ externalId: string; name: string; number?: number }[]>;
}
