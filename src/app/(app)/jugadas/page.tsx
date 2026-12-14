"use client";

import { useState, type FormEvent } from "react";
import { addDoc, collection, deleteDoc, doc, query, serverTimestamp, where } from "firebase/firestore";
import { ExternalLink, Plus, Share2, Trash2 } from "lucide-react";
import { NeedsTeam } from "@/components/RequireRole";
import { Badge, Button, Card, EmptyState, ErrorText, Field, Input, Loading, Modal, PageHeader, Select } from "@/components/ui";
import { useAuth, useRole } from "@/lib/auth";
import { eventTitle, useTeamEvents, useTeamMembers, useTeams } from "@/lib/data";
import { db } from "@/lib/firebase";
import { useCollection } from "@/lib/hooks";
import type { Highlight } from "@/lib/types";
import { cn, errorMessage, formatDate, toDate, youtubeId } from "@/lib/utils";

export default function JugadasPage() {
  const { profile } = useAuth();
  const { isAdmin, canManageTeam } = useRole();
  const { data: teams } = useTeams();
  const [adminTeam, setAdminTeam] = useState("");
  const teamId = isAdmin ? adminTeam || profile?.teamId || teams[0]?.id : profile?.teamId;
  const { data, loading } = useCollection<Highlight>(
    teamId ? query(collection(db, "highlights"), where("teamId", "==", teamId)) : null,
    `highlights:${teamId}`,
  );
  const { players } = useTeamMembers(teamId);
  const [open, setOpen] = useState(false);
  const [onlyMine, setOnlyMine] = useState(false);

  if (!profile) return null;
  if (!teamId && !isAdmin) return <NeedsTeam />;

  const list = [...data]
    .filter((h) => !onlyMine || h.playerIds.includes(profile.id))
    .sort((a, b) => (toDate(b.createdAt)?.getTime() ?? 0) - (toDate(a.createdAt)?.getTime() ?? 0));

  async function share(h: Highlight) {
    if (navigator.share) await navigator.share({ title: h.title, url: h.url }).catch(() => {});
    else await navigator.clipboard.writeText(h.url);
  }

  return (
    <div>
      <PageHeader
        title="Jugadas"
        subtitle="Las mejores acciones de cada partido"
        action={
          canManageTeam && (
            <Button size="sm" onClick={() => setOpen(true)}>
              <Plus className="size-4" /> Añadir
            </Button>
          )
        }
      />

      {isAdmin && (
        <div className="mb-4">
          <Select value={teamId ?? ""} onChange={(e) => setAdminTeam(e.target.value)}>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </Select>
        </div>
      )}

      {profile.role === "player" && (
        <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-surface p-1">
          {[false, true].map((v) => (
            <button
              key={String(v)}
              onClick={() => setOnlyMine(v)}
              className={cn("rounded-lg py-2 text-sm font-semibold", onlyMine === v ? "bg-surface-2" : "text-muted")}
            >
              {v ? "Las mías" : "Todas"}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <Loading />
      ) : list.length === 0 ? (
        <EmptyState
          title="Aún no hay jugadas"
          text="El entrenador puede añadir enlaces a clips (YouTube, Veo, Drive…). Con la cámara de la fase 2 llegarán solas."
        />
      ) : (
        <div className="flex flex-col gap-4">
          {list.map((h) => {
            const yt = youtubeId(h.url);
            return (
              <Card key={h.id} className="overflow-hidden p-0">
                {yt ? (
                  <iframe
                    className="aspect-video w-full"
                    src={`https://www.youtube-nocookie.com/embed/${yt}`}
                    title={h.title}
                    allow="accelerometer; encrypted-media; picture-in-picture"
                    allowFullScreen
                  />
                ) : (
                  <a
                    href={h.url}
                    target="_blank"
                    rel="noreferrer"
                    className="pitch-lines grid aspect-video place-items-center bg-surface-2 text-accent"
                  >
                    <span className="flex items-center gap-2 font-semibold">
                      <ExternalLink className="size-5" /> Abrir clip
                    </span>
                  </a>
                )}
                <div className="flex items-start gap-3 p-4">
                  <div className="flex-1">
                    <p className="font-semibold">{h.title}</p>
                    <p className="text-xs text-muted">{formatDate(h.createdAt)}</p>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {h.playerIds.map((id) => (
                        <Badge key={id} tone={id === profile.id ? "accent" : "muted"}>
                          {players.find((p) => p.id === id)?.name ?? "Jugador"}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => share(h)} aria-label="Compartir">
                    <Share2 className="size-4" />
                  </Button>
                  {canManageTeam && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => confirm("¿Borrar esta jugada?") && deleteDoc(doc(db, "highlights", h.id))}
                      aria-label="Borrar"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {teamId && (
        <Modal open={open} onClose={() => setOpen(false)} title="Nueva jugada">
          <HighlightForm teamId={teamId} onDone={() => setOpen(false)} />
        </Modal>
      )}
    </div>
  );
}

function HighlightForm({ teamId, onDone }: { teamId: string; onDone: () => void }) {
  const { past } = useTeamEvents(teamId);
  const { players } = useTeamMembers(teamId);
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [eventId, setEventId] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await addDoc(collection(db, "highlights"), {
        teamId,
        eventId: eventId || null,
        title: title.trim(),
        url: url.trim(),
        playerIds: selected,
        createdAt: serverTimestamp(),
      });
      onDone();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <Field label="Título">
        <Input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Golazo de falta de Pablo" />
      </Field>
      <Field label="Enlace al vídeo" hint="YouTube se reproduce dentro de la app; el resto se abre en otra pestaña.">
        <Input required type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" />
      </Field>
      <Field label="Partido">
        <Select value={eventId} onChange={(e) => setEventId(e.target.value)}>
          <option value="">Sin partido</option>
          {past
            .filter((ev) => ev.type === "match")
            .map((ev) => (
              <option key={ev.id} value={ev.id}>
                {formatDate(ev.startsAt)} · {eventTitle(ev)}
              </option>
            ))}
        </Select>
      </Field>
      <Field label="Jugadores que aparecen">
        <div className="flex flex-wrap gap-1.5">
          {players.map((p) => (
            <button
              type="button"
              key={p.id}
              onClick={() => setSelected((s) => (s.includes(p.id) ? s.filter((x) => x !== p.id) : [...s, p.id]))}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-semibold",
                selected.includes(p.id) ? "border-accent bg-accent text-accent-ink" : "border-line text-muted",
              )}
            >
              {p.name}
            </button>
          ))}
        </div>
      </Field>
      <ErrorText>{error}</ErrorText>
      <Button type="submit" size="lg" loading={busy}>
        Publicar jugada
      </Button>
    </form>
  );
}
