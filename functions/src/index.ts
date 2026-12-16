/**
 * Cloud Functions de la app de la liga.
 * Requieren el plan Blaze. Despliegue: `firebase deploy --only functions`.
 *
 * - onTeamMessage: push a todo el equipo cuando el profe publica un mensaje.
 * - onEventCreated: push a jugadores y profe cuando el admin o el profe crea un partido.
 * - onTournamentMatchCreated: push a jugadores y profes de los dos equipos de un partido de torneo.
 * - eventReminders: cada hora avisa a quien no ha confirmado un evento de las próximas 24 h,
 *   y manda la motivación ~2 h antes de cada partido.
 * - sendTestPush: el usuario se manda una notificación de prueba a sí mismo (botón en Perfil).
 */
import { initializeApp } from "firebase-admin/app";
import { FieldValue, getFirestore, Timestamp } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";
import { setGlobalOptions } from "firebase-functions/v2";
import { onDocumentCreated } from "firebase-functions/v2/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { onSchedule } from "firebase-functions/v2/scheduler";
import * as logger from "firebase-functions/logger";

initializeApp();
const db = getFirestore();

// Cambia la región si tu base de datos Firestore está en otra ubicación.
setGlobalOptions({ region: "europe-west1", maxInstances: 5 });

interface UserDoc {
  name: string;
  role: string;
  teamId?: string | null;
  fcmTokens?: string[];
}

const MOTIVATION = [
  "Hoy se sale a ganar cada balón. ¡Vamos!",
  "Cabeza fría, corazón caliente. Te esperamos en el campo.",
  "Juega para el de al lado y el de al lado jugará para ti.",
  "Hoy alguien hace la jugada del partido. ¿Por qué no tú?",
];

/** Envía una notificación a varios usuarios y limpia los tokens caducados. */
async function notifyUsers(users: { id: string; data: UserDoc }[], title: string, body: string, url: string) {
  const owners = new Map<string, string>(); // token -> uid
  for (const u of users) for (const t of u.data.fcmTokens ?? []) owners.set(t, u.id);
  const tokens = [...owners.keys()];
  logger.info(`notifyUsers: ${users.length} usuarios, ${tokens.length} dispositivos`);
  if (!tokens.length) return 0;

  let sent = 0;
  for (let i = 0; i < tokens.length; i += 500) {
    const chunk = tokens.slice(i, i + 500);
    const res = await getMessaging().sendEachForMulticast({
      tokens: chunk,
      notification: { title, body },
      data: { url },
      webpush: { fcmOptions: { link: url } },
    });
    sent += res.successCount;
    res.responses.forEach((r, k) => {
      if (!r.success) logger.warn(`Fallo al enviar a ${owners.get(chunk[k])}: ${r.error?.code} ${r.error?.message}`);
    });
    const dead = res.responses
      .map((r, k) => (!r.success && r.error?.code === "messaging/registration-token-not-registered" ? chunk[k] : null))
      .filter((t): t is string => !!t);
    await Promise.all(
      dead.map((t) => db.doc(`users/${owners.get(t)}`).update({ fcmTokens: FieldValue.arrayRemove(t) })),
    );
  }
  return sent;
}

async function teamMembers(teamId: string) {
  const snap = await db.collection("users").where("teamId", "==", teamId).get();
  return snap.docs.map((d) => ({ id: d.id, data: d.data() as UserDoc }));
}

async function teamPlayers(teamId: string) {
  return (await teamMembers(teamId)).filter((u) => u.data.role === "player");
}

/** Jugadores y profes de uno o varios equipos (sin repetir y sin quien hizo el cambio). */
async function playersAndCoaches(teamIds: string[], excludeUid?: string | null) {
  const lists = await Promise.all(teamIds.map(teamMembers));
  const seen = new Set<string>();
  return lists
    .flat()
    .filter((u) => ["player", "coach", "director"].includes(u.data.role) && u.id !== excludeUid)
    .filter((u) => !seen.has(u.id) && !!seen.add(u.id));
}

function formatWhen(t: Timestamp) {
  return t.toDate().toLocaleString("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Madrid",
  });
}

/** Push al equipo cuando el profe publica un aviso o un mensaje motivador. */
export const onTeamMessage = onDocumentCreated("teams/{teamId}/messages/{messageId}", async (event) => {
  const msg = event.data?.data();
  if (!msg) return;
  const players = await teamPlayers(event.params.teamId);
  const title = msg.type === "motivation" ? "🔥 Mensaje del entrenador" : "📣 Aviso del equipo";
  const sent = await notifyUsers(players, title, String(msg.text).slice(0, 180), "/mensajes");
  logger.info(`Mensaje ${event.params.messageId}: ${sent} notificaciones`);
});

/**
 * Push cuando se crea un PARTIDO en el calendario (lo cree el admin o el profe):
 * avisa a los jugadores y al profe del equipo, menos a quien lo ha creado.
 * Los entrenamientos no avisan al crearse (los recurrentes llegarían de golpe);
 * para ellos está el recordatorio de 24 h.
 */
export const onEventCreated = onDocumentCreated("events/{eventId}", async (event) => {
  const e = event.data?.data();
  if (!e || e.type !== "match" || e.status === "cancelled") return;
  const people = await playersAndCoaches([e.teamId], e.createdBy);
  const sent = await notifyUsers(
    people,
    `⚽ Nuevo partido${e.opponent ? ` vs ${e.opponent}` : ""}`,
    `${formatWhen(e.startsAt as Timestamp)} · ${e.location}. ¿Vienes? Confírmalo en la app.`,
    `/eventos/${event.params.eventId}`,
  );
  logger.info(`Evento ${event.params.eventId}: ${sent} notificaciones`);
});

/** Push cuando el admin crea un partido de torneo: jugadores y profes de los dos equipos. */
export const onTournamentMatchCreated = onDocumentCreated(
  "tournaments/{tournamentId}/matches/{matchId}",
  async (event) => {
    const m = event.data?.data();
    if (!m || m.played) return; // si se carga un resultado ya jugado, no avisa
    const [tournament, home, away] = await Promise.all([
      db.doc(`tournaments/${event.params.tournamentId}`).get(),
      db.doc(`teams/${m.homeTeamId}`).get(),
      db.doc(`teams/${m.awayTeamId}`).get(),
    ]);
    const people = await playersAndCoaches([m.homeTeamId, m.awayTeamId]);
    const sent = await notifyUsers(
      people,
      `🏆 ${tournament.get("name") ?? "Torneo"}: ${home.get("name") ?? "Local"} vs ${away.get("name") ?? "Visitante"}`,
      `${formatWhen(m.date as Timestamp)}. Mira la clasificación en la app.`,
      `/torneos/${event.params.tournamentId}`,
    );
    logger.info(`Partido de torneo ${event.params.matchId}: ${sent} notificaciones`);
  },
);

/** Notificación de prueba al propio usuario (para comprobar que su móvil recibe avisos). */
export const sendTestPush = onCall(async (req) => {
  if (!req.auth) throw new HttpsError("unauthenticated", "Inicia sesión.");
  const snap = await db.doc(`users/${req.auth.uid}`).get();
  const data = snap.data() as UserDoc | undefined;
  if (!data?.fcmTokens?.length) {
    throw new HttpsError("failed-precondition", "Este usuario no tiene ningún dispositivo con notificaciones activadas.");
  }
  const sent = await notifyUsers(
    [{ id: snap.id, data }],
    "🔔 Prueba de notificación",
    "Si ves esto, las notificaciones funcionan en este dispositivo.",
    "/perfil",
  );
  return { sent, devices: data.fcmTokens.length };
});

/** Recordatorios de asistencia y motivación previa a los partidos. */
export const eventReminders = onSchedule({ schedule: "every 60 minutes", timeZone: "Europe/Madrid" }, async () => {
  const now = Date.now();
  const hour = 3_600_000;

  // 1) Eventos que empiezan dentro de 23-24 h: recordar a quien no ha respondido.
  const soon = await db
    .collection("events")
    .where("startsAt", ">=", Timestamp.fromMillis(now + 23 * hour))
    .where("startsAt", "<", Timestamp.fromMillis(now + 24 * hour))
    .get();

  for (const ev of soon.docs) {
    const e = ev.data();
    if (e.status === "cancelled") continue;
    const [players, att] = await Promise.all([teamPlayers(e.teamId), ev.ref.collection("attendance").get()]);
    const answered = new Set(att.docs.map((d) => d.id));
    const pending = players.filter((p) => !answered.has(p.id));
    const what = e.type === "match" ? `Partido${e.opponent ? ` vs ${e.opponent}` : ""}` : e.title || "Entrenamiento";
    await notifyUsers(pending, "¿Vienes mañana?", `${what}. Confirma tu asistencia con un toque.`, `/eventos/${ev.id}`);
  }

  // 2) Partidos que empiezan dentro de 2-3 h: motivación a los que van.
  const matches = await db
    .collection("events")
    .where("startsAt", ">=", Timestamp.fromMillis(now + 2 * hour))
    .where("startsAt", "<", Timestamp.fromMillis(now + 3 * hour))
    .get();

  for (const ev of matches.docs) {
    const e = ev.data();
    if (e.type !== "match" || e.status === "cancelled") continue;
    const [players, att] = await Promise.all([teamPlayers(e.teamId), ev.ref.collection("attendance").get()]);
    const going = new Set(att.docs.filter((d) => d.data().status === "yes").map((d) => d.id));
    const phrase = MOTIVATION[Math.floor(Math.random() * MOTIVATION.length)];
    await notifyUsers(players.filter((p) => going.has(p.id)), "Hoy hay partido ⚽", phrase, `/eventos/${ev.id}`);
  }

  logger.info(`Recordatorios: ${soon.size} eventos en 24 h, ${matches.size} partidos en 2 h`);
});
