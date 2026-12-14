"use client";

import Link from "next/link";
import { collection, limit, orderBy, query } from "firebase/firestore";
import { CalendarDays, Clock, Flame, MapPin, Megaphone, Plus, Shield, ShoppingBag, Trophy } from "lucide-react";
import { AttendanceButtons } from "@/components/AttendanceButtons";
import { AttendanceSummary } from "@/components/AttendanceSummary";
import { EventItem } from "@/components/EventItem";
import { NeedsTeam } from "@/components/RequireRole";
import { Badge, Button, Card, EmptyState, Loading } from "@/components/ui";
import { useAuth, useRole } from "@/lib/auth";
import { eventTitle, useTeam, useTeamEvents, useTeamMembers } from "@/lib/data";
import { db } from "@/lib/firebase";
import { useCollection, useNow } from "@/lib/hooks";
import type { TeamMessage } from "@/lib/types";
import { formatDateTime, phraseOfTheDay, relativeDay, toDate } from "@/lib/utils";

export default function InicioPage() {
  const { profile } = useAuth();
  const { isAdmin, canManageTeam, isPlayer } = useRole();
  const teamId = profile?.teamId;
  const { data: team } = useTeam(teamId);
  const { upcoming, loading } = useTeamEvents(teamId);
  const { players } = useTeamMembers(canManageTeam ? teamId : null);
  const { data: messages } = useCollection<TeamMessage>(
    teamId ? query(collection(db, "teams", teamId, "messages"), orderBy("createdAt", "desc"), limit(10)) : null,
    `msgs-home:${teamId}`,
  );
  const now = useNow();

  if (!profile) return null;

  if (isAdmin && !teamId) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="font-display text-3xl font-black uppercase">Hola, {profile.name.split(" ")[0]}</h1>
        <div className="grid grid-cols-2 gap-3">
          {[
            { href: "/admin", label: "Panel admin", icon: Shield },
            { href: "/calendario", label: "Calendarios", icon: CalendarDays },
            { href: "/torneos", label: "Torneos", icon: Trophy },
            { href: "/mercado", label: "Mercado", icon: ShoppingBag },
          ].map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} className="rounded-2xl border border-line bg-surface p-4 hover:border-accent/50">
              <Icon className="mb-2 size-6 text-accent" />
              <p className="font-semibold">{label}</p>
            </Link>
          ))}
        </div>
      </div>
    );
  }

  if (!teamId) return <NeedsTeam />;

  const next = upcoming[0];
  const threeDaysAgo = now - 3 * 86_400_000;
  const motivation = messages.find(
    (m) => m.type === "motivation" && (toDate(m.createdAt)?.getTime() ?? 0) > threeDaysAgo,
  );
  const notices = messages.filter((m) => m.type === "notice").slice(0, 2);

  return (
    <div className="flex flex-col gap-5">
      <header>
        <p className="text-sm text-muted">{team?.name}</p>
        <h1 className="font-display text-3xl font-black uppercase leading-none">
          Hola, {profile.name.split(" ")[0]}
        </h1>
      </header>

      {/* Próximo evento */}
      {loading ? (
        <Loading />
      ) : next ? (
        <section className="pitch-lines relative overflow-hidden rounded-3xl border border-accent/40 bg-surface p-5">
          <div className="mb-3 flex items-center justify-between">
            <Badge tone="accent">{next.type === "match" ? "Próximo partido" : "Próximo entrenamiento"}</Badge>
            <span className="font-display text-lg font-black uppercase text-accent">{relativeDay(next.startsAt)}</span>
          </div>
          <Link href={`/eventos/${next.id}`}>
            <h2 className="font-display text-4xl font-black uppercase leading-none tracking-tight">{eventTitle(next)}</h2>
          </Link>
          <div className="mt-3 flex flex-col gap-1 text-sm text-muted">
            <span className="flex items-center gap-2 capitalize">
              <Clock className="size-4" /> {formatDateTime(next.startsAt)}
            </span>
            <span className="flex items-center gap-2">
              <MapPin className="size-4" /> {next.location}
            </span>
          </div>
          <div className="mt-4">
            {isPlayer ? (
              <AttendanceButtons event={next} uid={profile.id} />
            ) : (
              <>
                <AttendanceSummary eventId={next.id} players={players} />
                <Link href={`/eventos/${next.id}`} className="mt-3 block text-sm font-semibold text-accent">
                  Ver convocatoria →
                </Link>
              </>
            )}
          </div>
        </section>
      ) : (
        <EmptyState
          title="Sin eventos próximos"
          text={canManageTeam ? "Crea el próximo partido o entrenamiento." : "Tu entrenador aún no ha publicado el calendario."}
          action={
            canManageTeam && (
              <Link href="/calendario">
                <Button>
                  <Plus className="size-4" /> Crear evento
                </Button>
              </Link>
            )
          }
        />
      )}

      {/* Mensaje del día */}
      <Card className="flex gap-3 border-warn/30 bg-gradient-to-br from-warn/10 to-transparent">
        <Flame className="mt-0.5 size-6 shrink-0 text-warn" />
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-warn">Mensaje del día</p>
          <p className="mt-1 text-[15px] leading-snug">{motivation?.text ?? phraseOfTheDay()}</p>
          {motivation && <p className="mt-1 text-xs text-muted">— {motivation.authorName}</p>}
        </div>
      </Card>

      {/* Avisos */}
      {notices.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="flex items-center gap-2 font-display text-lg font-bold uppercase">
            <Megaphone className="size-4 text-accent" /> Avisos
          </h3>
          {notices.map((m) => (
            <Card key={m.id} className="py-3">
              <p className="text-sm">{m.text}</p>
              <p className="mt-1 text-xs text-muted">
                {m.authorName} · {relativeDay(m.createdAt)}
              </p>
            </Card>
          ))}
          <Link href="/mensajes" className="text-sm font-semibold text-accent">
            Ver todos →
          </Link>
        </section>
      )}

      {/* Lo que viene */}
      {upcoming.length > 1 && (
        <section className="flex flex-col gap-2">
          <h3 className="font-display text-lg font-bold uppercase">Después</h3>
          {upcoming.slice(1, 4).map((e) => (
            <EventItem key={e.id} event={e} />
          ))}
          <Link href="/calendario" className="text-sm font-semibold text-accent">
            Calendario completo →
          </Link>
        </section>
      )}
    </div>
  );
}
