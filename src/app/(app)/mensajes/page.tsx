"use client";

import { useState, type FormEvent } from "react";
import { addDoc, collection, deleteDoc, doc, limit, orderBy, query, serverTimestamp } from "firebase/firestore";
import { Flame, Megaphone, Send, Trash2 } from "lucide-react";
import { NeedsTeam } from "@/components/RequireRole";
import { Button, Card, EmptyState, ErrorText, Loading, PageHeader, Select, Textarea } from "@/components/ui";
import { useAuth, useRole } from "@/lib/auth";
import { useTeams } from "@/lib/data";
import { db } from "@/lib/firebase";
import { useCollection } from "@/lib/hooks";
import type { MessageType, TeamMessage } from "@/lib/types";
import { cn, errorMessage, formatDate, formatTime, PHRASES } from "@/lib/utils";

export default function MensajesPage() {
  const { profile } = useAuth();
  const { isAdmin, canManageTeam } = useRole();
  const { data: teams } = useTeams();
  const [adminTeam, setAdminTeam] = useState("");
  const teamId = isAdmin ? adminTeam || profile?.teamId || teams[0]?.id : profile?.teamId;
  const { data, loading } = useCollection<TeamMessage>(
    teamId ? query(collection(db, "teams", teamId, "messages"), orderBy("createdAt", "desc"), limit(50)) : null,
    `messages:${teamId}`,
  );
  const [text, setText] = useState("");
  const [type, setType] = useState<MessageType>("notice");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!profile) return null;
  if (!teamId && !isAdmin) return <NeedsTeam />;

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!teamId || !text.trim()) return;
    setBusy(true);
    setError("");
    try {
      await addDoc(collection(db, "teams", teamId, "messages"), {
        authorId: profile!.id,
        authorName: profile!.name,
        text: text.trim(),
        type,
        createdAt: serverTimestamp(),
      });
      setText("");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader title="Mensajes" subtitle={canManageTeam ? "Avisos y motivación para el equipo" : "Lo que dice tu entrenador"} />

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

      {canManageTeam && (
        <Card className="mb-5">
          <form onSubmit={send} className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-2">
              <Button type="button" variant={type === "notice" ? "primary" : "secondary"} onClick={() => setType("notice")}>
                <Megaphone className="size-4" /> Aviso
              </Button>
              <Button type="button" variant={type === "motivation" ? "primary" : "secondary"} onClick={() => setType("motivation")}>
                <Flame className="size-4" /> Motivación
              </Button>
            </div>
            <Textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={type === "notice" ? "Mañana se llega 30 min antes con la equipación blanca." : "Escribe algo que les dé ganas de salir a ganar."}
            />
            {type === "motivation" && (
              <button
                type="button"
                className="self-start text-xs text-accent"
                onClick={() => setText(PHRASES[Math.floor(Math.random() * PHRASES.length)])}
              >
                Sugerir una frase
              </button>
            )}
            <ErrorText>{error}</ErrorText>
            <Button type="submit" loading={busy} disabled={!text.trim()}>
              <Send className="size-4" /> Enviar al equipo
            </Button>
            <p className="text-xs text-muted">Los jugadores con notificaciones activadas lo reciben al momento.</p>
          </form>
        </Card>
      )}

      {loading ? (
        <Loading />
      ) : data.length === 0 ? (
        <EmptyState title="Sin mensajes" />
      ) : (
        <div className="flex flex-col gap-2">
          {data.map((m) => (
            <Card key={m.id} className={cn("flex gap-3", m.type === "motivation" && "border-warn/30")}>
              {m.type === "motivation" ? (
                <Flame className="mt-0.5 size-5 shrink-0 text-warn" />
              ) : (
                <Megaphone className="mt-0.5 size-5 shrink-0 text-accent" />
              )}
              <div className="flex-1">
                <p className="whitespace-pre-line text-[15px]">{m.text}</p>
                <p className="mt-1 text-xs capitalize text-muted">
                  {m.authorName} · {formatDate(m.createdAt)} {formatTime(m.createdAt)}
                </p>
              </div>
              {canManageTeam && teamId && (
                <button
                  onClick={() => confirm("¿Borrar mensaje?") && deleteDoc(doc(db, "teams", teamId, "messages", m.id))}
                  className="text-muted hover:text-danger"
                  aria-label="Borrar"
                >
                  <Trash2 className="size-4" />
                </button>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
