"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useParams } from "next/navigation";
import { addDoc, collection, deleteDoc, doc, updateDoc } from "firebase/firestore";
import { ChevronLeft, Plus, Trash2, Trophy } from "lucide-react";
import { Badge, Button, Card, EmptyState, ErrorText, Field, Input, Loading, Modal, PageHeader, Select } from "@/components/ui";
import { useAuth, useRole } from "@/lib/auth";
import { teamName, useTeams } from "@/lib/data";
import { db } from "@/lib/firebase";
import { useCollection, useDoc } from "@/lib/hooks";
import { computeStandings } from "@/lib/standings";
import type { Tournament, TournamentMatch } from "@/lib/types";
import { cn, errorMessage, formatDate, formatTime, toInputDate, toTimestamp } from "@/lib/utils";

const FORM_CLS = { W: "bg-accent text-accent-ink", D: "bg-surface-2 text-ink", L: "bg-danger/80 text-black" };

export default function TorneoPage() {
  const { id } = useParams<{ id: string }>();
  const { profile } = useAuth();
  const { isAdmin } = useRole();
  const { data: tournament, loading } = useDoc<Tournament>(doc(db, "tournaments", id), `tournament:${id}`);
  const { data: matches } = useCollection<TournamentMatch>(collection(db, "tournaments", id, "matches"), `t-matches:${id}`);
  const { data: teams } = useTeams();
  const [tab, setTab] = useState<"table" | "matches">("table");
  const [modal, setModal] = useState<"match" | TournamentMatch | null>(null);

  if (loading) return <Loading />;
  if (!tournament) return <EmptyState title="Torneo no encontrado" />;

  const standings = computeStandings(tournament.teamIds, matches);
  const sortedMatches = [...matches].sort((a, b) => a.date.toMillis() - b.date.toMillis());

  async function toggleFinished() {
    await updateDoc(doc(db, "tournaments", id), { status: tournament!.status === "active" ? "finished" : "active" });
  }

  return (
    <div>
      <Link href="/torneos" className="mb-3 flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ChevronLeft className="size-4" /> Torneos
      </Link>
      <PageHeader
        title={tournament.name}
        subtitle={[tournament.season, tournament.prize && `Premio: ${tournament.prize}`].filter(Boolean).join(" · ")}
        action={
          isAdmin && (
            <Button size="sm" onClick={() => setModal("match")}>
              <Plus className="size-4" /> Partido
            </Button>
          )
        }
      />

      {tournament.status === "finished" && standings[0] && (
        <Card className="mb-4 flex items-center gap-3 border-gold/40 bg-gradient-to-r from-gold/15 to-transparent">
          <Trophy className="size-8 text-gold" />
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-gold">Campeón</p>
            <p className="font-display text-2xl font-black uppercase">{teamName(teams, standings[0].teamId)}</p>
          </div>
        </Card>
      )}

      <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-surface p-1">
        {(["table", "matches"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={cn("rounded-lg py-2 text-sm font-semibold", tab === t ? "bg-surface-2" : "text-muted")}
          >
            {t === "table" ? "Clasificación" : `Partidos (${matches.length})`}
          </button>
        ))}
      </div>

      {tab === "table" ? (
        <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="text-xs text-muted">
                <th className="p-3 text-left">#</th>
                <th className="p-3 text-left">Equipo</th>
                <th className="p-2">PJ</th>
                <th className="p-2">G</th>
                <th className="p-2">E</th>
                <th className="p-2">P</th>
                <th className="p-2">DG</th>
                <th className="p-2">Forma</th>
                <th className="p-3">Pts</th>
              </tr>
            </thead>
            <tbody>
              {standings.map((r, i) => (
                <tr
                  key={r.teamId}
                  className={cn("border-t border-line text-center", r.teamId === profile?.teamId && "bg-accent/10")}
                >
                  <td className="p-3 text-left font-display font-black text-muted">{i + 1}</td>
                  <td className="p-3 text-left font-semibold">{teamName(teams, r.teamId)}</td>
                  <td className="p-2">{r.played}</td>
                  <td className="p-2">{r.won}</td>
                  <td className="p-2">{r.drawn}</td>
                  <td className="p-2">{r.lost}</td>
                  <td className="p-2">{r.gd > 0 ? `+${r.gd}` : r.gd}</td>
                  <td className="p-2">
                    <div className="flex justify-center gap-0.5">
                      {r.form.map((f, k) => (
                        <span key={k} className={cn("grid size-4 place-items-center rounded text-[9px] font-bold", FORM_CLS[f])}>
                          {f === "W" ? "V" : f === "D" ? "E" : "D"}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="p-3 font-display text-lg font-black text-accent">{r.points}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : sortedMatches.length === 0 ? (
        <EmptyState title="Sin partidos" />
      ) : (
        <div className="flex flex-col gap-2">
          {sortedMatches.map((m) => (
            <button
              key={m.id}
              disabled={!isAdmin}
              onClick={() => setModal(m)}
              className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-2xl border border-line bg-surface p-3 text-sm enabled:hover:border-accent/50"
            >
              <span className={cn("truncate text-right font-semibold", m.homeTeamId === profile?.teamId && "text-accent")}>
                {teamName(teams, m.homeTeamId)}
              </span>
              <span className="flex flex-col items-center">
                {m.played ? (
                  <span className="font-display text-xl font-black">
                    {m.homeGoals} – {m.awayGoals}
                  </span>
                ) : (
                  <Badge tone="muted">{formatTime(m.date)}</Badge>
                )}
                <span className="text-[10px] capitalize text-muted">{formatDate(m.date)}</span>
              </span>
              <span className={cn("truncate text-left font-semibold", m.awayTeamId === profile?.teamId && "text-accent")}>
                {teamName(teams, m.awayTeamId)}
              </span>
            </button>
          ))}
        </div>
      )}

      {isAdmin && (
        <div className="mt-6">
          <Button variant="secondary" size="sm" onClick={toggleFinished}>
            {tournament.status === "active" ? "Marcar como finalizado" : "Reabrir torneo"}
          </Button>
        </div>
      )}

      <Modal open={modal !== null} onClose={() => setModal(null)} title={modal === "match" ? "Nuevo partido" : "Resultado"}>
        {modal !== null && (
          <MatchForm
            tournament={tournament}
            match={modal === "match" ? undefined : modal}
            onDone={() => setModal(null)}
          />
        )}
      </Modal>
    </div>
  );
}

function MatchForm({ tournament, match, onDone }: { tournament: Tournament; match?: TournamentMatch; onDone: () => void }) {
  const { data: teams } = useTeams();
  const options = teams.filter((t) => tournament.teamIds.includes(t.id));
  const [home, setHome] = useState(match?.homeTeamId ?? "");
  const [away, setAway] = useState(match?.awayTeamId ?? "");
  const d = match?.date.toDate() ?? new Date();
  const [date, setDate] = useState(toInputDate(d));
  const [time, setTime] = useState(match ? formatTime(match.date) : "18:00");
  const [hg, setHg] = useState<string>(match?.homeGoals?.toString() ?? "");
  const [ag, setAg] = useState<string>(match?.awayGoals?.toString() ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (home === away) return setError("Elige dos equipos distintos.");
    setBusy(true);
    const played = hg !== "" && ag !== "";
    const data = {
      homeTeamId: home,
      awayTeamId: away,
      date: toTimestamp(date, time),
      homeGoals: played ? Number(hg) : null,
      awayGoals: played ? Number(ag) : null,
      played,
    };
    try {
      if (match) await updateDoc(doc(db, "tournaments", tournament.id, "matches", match.id), data);
      else await addDoc(collection(db, "tournaments", tournament.id, "matches"), data);
      onDone();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!match || !confirm("¿Borrar partido?")) return;
    await deleteDoc(doc(db, "tournaments", tournament.id, "matches", match.id));
    onDone();
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <div className="grid grid-cols-[1fr_70px] gap-2">
        <Field label="Local">
          <Select required value={home} onChange={(e) => setHome(e.target.value)}>
            <option value="">—</option>
            {options.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Goles">
          <Input type="number" min={0} value={hg} onChange={(e) => setHg(e.target.value)} />
        </Field>
        <Field label="Visitante">
          <Select required value={away} onChange={(e) => setAway(e.target.value)}>
            <option value="">—</option>
            {options.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Goles">
          <Input type="number" min={0} value={ag} onChange={(e) => setAg(e.target.value)} />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Fecha">
          <Input type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label="Hora">
          <Input type="time" required value={time} onChange={(e) => setTime(e.target.value)} />
        </Field>
      </div>
      <p className="text-xs text-muted">Deja los goles vacíos si el partido aún no se ha jugado.</p>
      <ErrorText>{error}</ErrorText>
      <Button type="submit" size="lg" loading={busy}>
        Guardar
      </Button>
      {match && (
        <Button type="button" variant="danger" onClick={remove}>
          <Trash2 className="size-4" /> Borrar partido
        </Button>
      )}
    </form>
  );
}
