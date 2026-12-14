"use client";

import Link from "next/link";
import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { collection, deleteDoc, doc, query, serverTimestamp, setDoc, updateDoc, where } from "firebase/firestore";
import { ChartColumn, ChevronLeft, Clock, MapPin, Pencil, Trash2 } from "lucide-react";
import { AttendanceButtons } from "@/components/AttendanceButtons";
import { AttendanceSummary, groupAttendance, useAttendance } from "@/components/AttendanceSummary";
import { EventForm } from "@/components/EventForms";
import { MatchStatsEditor } from "@/components/MatchStatsEditor";
import { Badge, Button, Card, EmptyState, Loading, Modal } from "@/components/ui";
import { useAuth, useRole } from "@/lib/auth";
import { eventTitle, useTeamMembers } from "@/lib/data";
import { db } from "@/lib/firebase";
import { useCollection, useDoc, useNow } from "@/lib/hooks";
import type { AttendanceStatus, Highlight, PlayerStat, TeamEvent, UserProfile } from "@/lib/types";
import { cn, errorMessage, formatDateTime, toDate } from "@/lib/utils";

const GROUP_META: Record<"yes" | "maybe" | "no" | "pending", { title: string; cls: string }> = {
  yes: { title: "Vienen", cls: "text-accent" },
  maybe: { title: "En duda", cls: "text-warn" },
  no: { title: "No vienen", cls: "text-danger" },
  pending: { title: "Sin responder", cls: "text-muted" },
};

export default function EventoPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { profile } = useAuth();
  const { isPlayer, isAdmin } = useRole();
  const { data: event, loading } = useDoc<TeamEvent>(doc(db, "events", id), `event:${id}`);
  const { players } = useTeamMembers(event?.teamId);
  const { data: attendance } = useAttendance(id);
  const { data: stats } = useCollection<PlayerStat>(
    query(collection(db, "playerStats"), where("eventId", "==", id)),
    `stats-event:${id}`,
  );
  const { data: highlights } = useCollection<Highlight>(
    event ? query(collection(db, "highlights"), where("teamId", "==", event.teamId), where("eventId", "==", id)) : null,
    `hl-event:${id}:${event?.teamId}`,
  );
  const [modal, setModal] = useState<"edit" | "stats" | null>(null);
  const [error, setError] = useState("");
  const now = useNow();

  if (loading) return <Loading />;
  if (!event || !profile) return <EmptyState title="Evento no encontrado" />;

  const canManage = isAdmin || (profile.role === "coach" && profile.teamId === event.teamId);
  const { groups, byUid } = groupAttendance(players, attendance);
  const isPast = (toDate(event.startsAt)?.getTime() ?? 0) < now;
  const nameOf = (uid: string) => players.find((p) => p.id === uid)?.name ?? "Jugador";

  async function setStatusFor(p: UserProfile, status: AttendanceStatus) {
    try {
      await setDoc(doc(db, "events", id, "attendance", p.id), { status, updatedAt: serverTimestamp(), setBy: profile!.id }, { merge: true });
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  async function toggleCancel() {
    await updateDoc(doc(db, "events", id), { status: event!.status === "cancelled" ? "scheduled" : "cancelled" });
  }

  async function remove() {
    if (!confirm("¿Borrar este evento? No se puede deshacer.")) return;
    await deleteDoc(doc(db, "events", id));
    router.replace("/calendario");
  }

  return (
    <div className="flex flex-col gap-5">
      <Link href="/calendario" className="flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ChevronLeft className="size-4" /> Calendario
      </Link>

      <section className="pitch-lines rounded-3xl border border-line bg-surface p-5">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <Badge tone="accent">{event.type === "match" ? "Partido" : "Entrenamiento"}</Badge>
          {event.status === "cancelled" && <Badge tone="danger">Cancelado</Badge>}
          {event.status === "played" && <Badge>Jugado</Badge>}
        </div>
        <h1 className="font-display text-4xl font-black uppercase leading-none">{eventTitle(event)}</h1>
        {event.result && (
          <p className="mt-2 font-display text-5xl font-black text-accent">
            {event.result.for} – {event.result.against}
          </p>
        )}
        <div className="mt-3 flex flex-col gap-1 text-sm text-muted">
          <span className="flex items-center gap-2 capitalize">
            <Clock className="size-4" /> {formatDateTime(event.startsAt)} · {event.durationMin ?? 90} min
          </span>
          <span className="flex items-center gap-2">
            <MapPin className="size-4" /> {event.location}
          </span>
        </div>
        {event.notes && <p className="mt-3 whitespace-pre-line rounded-xl bg-surface-2 p-3 text-sm">{event.notes}</p>}

        {canManage && (
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => setModal("edit")}>
              <Pencil className="size-4" /> Editar
            </Button>
            {event.type === "match" && (
              <Button size="sm" onClick={() => setModal("stats")}>
                <ChartColumn className="size-4" /> {event.status === "played" ? "Editar resultado" : "Resultado y stats"}
              </Button>
            )}
            {!isPast && (
              <Button variant="secondary" size="sm" onClick={toggleCancel}>
                {event.status === "cancelled" ? "Reactivar" : "Cancelar"}
              </Button>
            )}
            <Button variant="danger" size="sm" onClick={remove}>
              <Trash2 className="size-4" />
            </Button>
          </div>
        )}
      </section>

      {isPlayer && (
        <Card>
          <p className="mb-3 font-display text-lg font-bold uppercase">¿Vas?</p>
          <AttendanceButtons event={event} uid={profile.id} />
        </Card>
      )}

      {/* Convocatoria */}
      <section>
        <h2 className="mb-3 font-display text-xl font-bold uppercase">Convocatoria</h2>
        <AttendanceSummary eventId={id} players={players} />
        {error && <p className="mt-2 text-sm text-danger">{error}</p>}
        <div className="mt-3 flex flex-col gap-3">
          {(Object.keys(GROUP_META) as (keyof typeof GROUP_META)[]).map((g) =>
            groups[g].length ? (
              <div key={g}>
                <p className={cn("mb-1 text-xs font-bold uppercase tracking-wider", GROUP_META[g].cls)}>{GROUP_META[g].title}</p>
                <div className="flex flex-col divide-y divide-line rounded-2xl border border-line bg-surface">
                  {groups[g].map((p) => (
                    <div key={p.id} className="flex items-center gap-3 px-3 py-2">
                      <span className="w-6 text-center font-display font-black text-muted">{p.number ?? "–"}</span>
                      <span className="flex-1 truncate text-sm">{p.name}</span>
                      {byUid.get(p.id)?.reason && <span className="text-xs text-muted">{byUid.get(p.id)?.reason}</span>}
                      {canManage && (
                        <div className="flex gap-1">
                          {(["yes", "maybe", "no"] as const).map((s) => (
                            <button
                              key={s}
                              onClick={() => setStatusFor(p, s)}
                              className={cn(
                                "size-7 rounded-lg text-xs font-bold",
                                byUid.get(p.id)?.status === s ? "bg-accent text-accent-ink" : "bg-surface-2 text-muted",
                              )}
                              title={GROUP_META[s].title}
                            >
                              {s === "yes" ? "✓" : s === "maybe" ? "?" : "✕"}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ) : null,
          )}
        </div>
      </section>

      {/* Estadísticas del partido */}
      {stats.length > 0 && (
        <section>
          <h2 className="mb-3 font-display text-xl font-bold uppercase">Estadísticas</h2>
          <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted">
                  <th className="p-3">Jugador</th>
                  <th className="p-3 text-center">Min</th>
                  <th className="p-3 text-center">Gol</th>
                  <th className="p-3 text-center">Asis</th>
                  <th className="p-3 text-center">Tiros</th>
                  <th className="p-3 text-center">Nota</th>
                </tr>
              </thead>
              <tbody>
                {[...stats]
                  .sort((a, b) => b.goals - a.goals || (b.rating ?? 0) - (a.rating ?? 0))
                  .map((s) => (
                    <tr key={s.id} className="border-t border-line">
                      <td className="p-3">{nameOf(s.uid)}</td>
                      <td className="p-3 text-center">{s.minutes}</td>
                      <td className="p-3 text-center font-bold text-accent">{s.goals || ""}</td>
                      <td className="p-3 text-center">{s.assists || ""}</td>
                      <td className="p-3 text-center">{s.shotsOnTarget || ""}</td>
                      <td className="p-3 text-center">{s.rating ?? "–"}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {highlights.length > 0 && (
        <section>
          <h2 className="mb-3 font-display text-xl font-bold uppercase">Jugadas destacadas</h2>
          <div className="flex flex-col gap-2">
            {highlights.map((h) => (
              <a key={h.id} href={h.url} target="_blank" rel="noreferrer" className="rounded-xl border border-line bg-surface p-3 text-sm hover:border-accent/50">
                ▶ {h.title}
              </a>
            ))}
          </div>
        </section>
      )}

      <Modal open={modal === "edit"} onClose={() => setModal(null)} title="Editar evento">
        <EventForm event={event} onDone={() => setModal(null)} />
      </Modal>
      <Modal open={modal === "stats"} onClose={() => setModal(null)} title="Resultado y estadísticas">
        <MatchStatsEditor
          event={event}
          players={players.filter((p) => p.role === "player")}
          existing={stats}
          presentIds={groups.yes.map((p) => p.id)}
          onDone={() => setModal(null)}
        />
      </Modal>
    </div>
  );
}
