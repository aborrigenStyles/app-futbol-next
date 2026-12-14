"use client";

import Link from "next/link";
import { useState } from "react";
import { collection, query, where } from "firebase/firestore";
import { NeedsTeam } from "@/components/RequireRole";
import { CameraStatsPlaceholder, StatTiles } from "@/components/StatTiles";
import { EmptyState, Field, Loading, PageHeader, Select } from "@/components/ui";
import { useAuth, useRole } from "@/lib/auth";
import { useTeamMembers, useTeams } from "@/lib/data";
import { db } from "@/lib/firebase";
import { useCollection } from "@/lib/hooks";
import type { PlayerStat } from "@/lib/types";
import { cn, formatDate, sumStats, toDate, type StatTotals } from "@/lib/utils";

type SortKey = keyof Pick<StatTotals, "goals" | "assists" | "shotsOnTarget" | "minutes" | "matches" | "avgRating">;

const COLS: { key: SortKey; label: string }[] = [
  { key: "matches", label: "PJ" },
  { key: "minutes", label: "Min" },
  { key: "goals", label: "Gol" },
  { key: "assists", label: "Asis" },
  { key: "shotsOnTarget", label: "Tiros" },
  { key: "avgRating", label: "Nota" },
];

export default function EstadisticasPage() {
  const { profile } = useAuth();
  const { isAdmin, isPlayer } = useRole();
  const { data: teams } = useTeams();
  const [adminTeam, setAdminTeam] = useState("");
  const teamId = isAdmin ? adminTeam || profile?.teamId || teams[0]?.id : profile?.teamId;
  const { players } = useTeamMembers(teamId);
  const { data: teamStats, loading } = useCollection<PlayerStat>(
    teamId ? query(collection(db, "playerStats"), where("teamId", "==", teamId)) : null,
    `team-stats:${teamId}`,
  );
  const [sort, setSort] = useState<SortKey>("goals");

  if (!profile) return null;
  if (!teamId && !isAdmin) return <NeedsTeam />;

  const mine = teamStats
    .filter((s) => s.uid === profile.id)
    .sort((a, b) => (toDate(a.date)?.getTime() ?? 0) - (toDate(b.date)?.getTime() ?? 0));

  const table = players
    .map((p) => ({ player: p, totals: sumStats(teamStats.filter((s) => s.uid === p.id)) }))
    .sort((a, b) => (b.totals[sort] ?? 0) - (a.totals[sort] ?? 0));

  const maxGA = Math.max(1, ...mine.map((s) => s.goals + s.assists));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Estadísticas" subtitle={isPlayer ? "Tu rendimiento partido a partido" : "Rendimiento del equipo"} />

      {isAdmin && (
        <Field label="Equipo">
          <Select value={teamId ?? ""} onChange={(e) => setAdminTeam(e.target.value)}>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </Select>
        </Field>
      )}

      {loading ? (
        <Loading />
      ) : (
        <>
          {isPlayer && (
            <>
              <StatTiles totals={sumStats(mine)} />

              <section>
                <h2 className="mb-3 font-display text-lg font-bold uppercase">Evolución (goles + asistencias)</h2>
                {mine.length === 0 ? (
                  <EmptyState title="Sin partidos aún" text="Cuando tu entrenador cierre un partido verás aquí tus números." />
                ) : (
                  <div className="flex h-36 items-end gap-1.5 rounded-2xl border border-line bg-surface p-3">
                    {mine.map((s) => (
                      <Link key={s.id} href={`/eventos/${s.eventId}`} className="group flex flex-1 flex-col items-center gap-1">
                        <span className="text-[10px] text-muted opacity-0 group-hover:opacity-100">{s.goals + s.assists}</span>
                        <span
                          className="w-full max-w-8 rounded-t-md bg-accent/80 group-hover:bg-accent"
                          style={{ height: `${Math.max(4, ((s.goals + s.assists) / maxGA) * 90)}px` }}
                        />
                        <span className="text-[9px] text-muted">{formatDate(s.date, { day: "numeric", month: "numeric" })}</span>
                      </Link>
                    ))}
                  </div>
                )}
              </section>

              <CameraStatsPlaceholder />
            </>
          )}

          <section>
            <h2 className="mb-3 font-display text-lg font-bold uppercase">{isPlayer ? "Ranking del equipo" : "Plantilla"}</h2>
            {table.length === 0 ? (
              <EmptyState title="Sin jugadores" />
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
                <table className="w-full min-w-[480px] text-sm">
                  <thead>
                    <tr className="text-left text-xs text-muted">
                      <th className="p-3">#</th>
                      <th className="p-3">Jugador</th>
                      {COLS.map((c) => (
                        <th key={c.key} className="p-3 text-center">
                          <button
                            onClick={() => setSort(c.key)}
                            className={cn("font-semibold", sort === c.key ? "text-accent" : "hover:text-ink")}
                          >
                            {c.label}
                          </button>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {table.map(({ player, totals }, i) => (
                      <tr key={player.id} className={cn("border-t border-line", player.id === profile.id && "bg-accent/5")}>
                        <td className="p-3 font-display font-black text-muted">{i + 1}</td>
                        <td className="p-3">{player.name}</td>
                        {COLS.map((c) => (
                          <td key={c.key} className={cn("p-3 text-center", sort === c.key && "font-bold text-accent")}>
                            {totals[c.key] ?? "–"}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {!isPlayer && <CameraStatsPlaceholder />}
        </>
      )}
    </div>
  );
}
