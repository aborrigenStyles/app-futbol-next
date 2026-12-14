"use client";

import { useState } from "react";
import { doc, serverTimestamp, updateDoc, writeBatch } from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { PlayerStat, TeamEvent, UserProfile } from "@/lib/types";
import { errorMessage } from "@/lib/utils";
import { Button, ErrorText, Field, Input } from "./ui";

type Row = Pick<PlayerStat, "minutes" | "goals" | "assists" | "shotsOnTarget" | "yellowCards" | "redCards"> & {
  rating: number | "";
  played: boolean;
};

const COLS: { key: keyof Omit<Row, "played">; label: string; max: number }[] = [
  { key: "minutes", label: "Min", max: 130 },
  { key: "goals", label: "Gol", max: 20 },
  { key: "assists", label: "Asis", max: 20 },
  { key: "shotsOnTarget", label: "Tiros", max: 40 },
  { key: "yellowCards", label: "TA", max: 2 },
  { key: "redCards", label: "TR", max: 1 },
  { key: "rating", label: "Nota", max: 10 },
];

/**
 * El profe mete el resultado y las estadísticas básicas del partido.
 * Se guardan con source: "manual"; cuando llegue la cámara, el proveedor
 * escribirá en los mismos documentos con su propio source.
 */
export function MatchStatsEditor({
  event,
  players,
  existing,
  presentIds,
  onDone,
}: {
  event: TeamEvent;
  players: UserProfile[];
  existing: PlayerStat[];
  presentIds: string[];
  onDone: () => void;
}) {
  const byUid = new Map(existing.map((s) => [s.uid, s]));
  const [goalsFor, setFor] = useState(event.result?.for ?? 0);
  const [goalsAgainst, setAgainst] = useState(event.result?.against ?? 0);
  const [rows, setRows] = useState<Record<string, Row>>(() =>
    Object.fromEntries(
      players.map((p) => {
        const s = byUid.get(p.id);
        return [
          p.id,
          {
            played: s ? true : presentIds.includes(p.id),
            minutes: s?.minutes ?? (presentIds.includes(p.id) ? event.durationMin ?? 90 : 0),
            goals: s?.goals ?? 0,
            assists: s?.assists ?? 0,
            shotsOnTarget: s?.shotsOnTarget ?? 0,
            yellowCards: s?.yellowCards ?? 0,
            redCards: s?.redCards ?? 0,
            rating: s?.rating ?? "",
          },
        ];
      }),
    ),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const update = (uid: string, patch: Partial<Row>) => setRows((r) => ({ ...r, [uid]: { ...r[uid], ...patch } }));

  async function save() {
    setBusy(true);
    setError("");
    try {
      const batch = writeBatch(db);
      for (const p of players) {
        const r = rows[p.id];
        const ref = doc(db, "playerStats", `${event.id}_${p.id}`);
        if (!r.played) {
          if (byUid.has(p.id)) batch.delete(ref);
          continue;
        }
        batch.set(
          ref,
          {
            eventId: event.id,
            teamId: event.teamId,
            uid: p.id,
            date: event.startsAt,
            minutes: Number(r.minutes) || 0,
            goals: Number(r.goals) || 0,
            assists: Number(r.assists) || 0,
            shotsOnTarget: Number(r.shotsOnTarget) || 0,
            yellowCards: Number(r.yellowCards) || 0,
            redCards: Number(r.redCards) || 0,
            rating: r.rating === "" ? null : Number(r.rating),
            source: "manual",
            updatedAt: serverTimestamp(),
          },
          { merge: true },
        );
      }
      await batch.commit();
      await updateDoc(doc(db, "events", event.id), {
        status: "played",
        result: { for: Number(goalsFor) || 0, against: Number(goalsAgainst) || 0 },
      });
      onDone();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Goles a favor">
          <Input type="number" min={0} value={goalsFor} onChange={(e) => setFor(Number(e.target.value))} />
        </Field>
        <Field label="Goles en contra">
          <Input type="number" min={0} value={goalsAgainst} onChange={(e) => setAgainst(Number(e.target.value))} />
        </Field>
      </div>

      <div className="-mx-5 overflow-x-auto px-5">
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="text-left text-xs text-muted">
              <th className="py-2 pr-2">Jugó</th>
              <th className="py-2 pr-2">Jugador</th>
              {COLS.map((c) => (
                <th key={c.key} className="w-14 py-2 text-center">
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {players.map((p) => {
              const r = rows[p.id];
              return (
                <tr key={p.id} className="border-t border-line">
                  <td className="py-1.5 pr-2">
                    <input
                      type="checkbox"
                      checked={r.played}
                      onChange={(e) => update(p.id, { played: e.target.checked })}
                      className="size-4 accent-[var(--color-accent)]"
                    />
                  </td>
                  <td className="max-w-36 truncate py-1.5 pr-2">
                    <span className="text-muted">{p.number ?? "–"}</span> {p.name}
                  </td>
                  {COLS.map((c) => (
                    <td key={c.key} className="px-0.5 py-1.5">
                      <input
                        type="number"
                        min={c.key === "rating" ? 1 : 0}
                        max={c.max}
                        step={c.key === "rating" ? 0.5 : 1}
                        disabled={!r.played}
                        value={r[c.key]}
                        onChange={(e) =>
                          update(p.id, { [c.key]: c.key === "rating" && e.target.value === "" ? "" : Number(e.target.value) })
                        }
                        className="h-8 w-full rounded-lg border border-line bg-bg text-center outline-none focus:border-accent disabled:opacity-30"
                      />
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <ErrorText>{error}</ErrorText>
      <Button size="lg" onClick={save} loading={busy}>
        Guardar resultado y estadísticas
      </Button>
    </div>
  );
}
