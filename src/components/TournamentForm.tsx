"use client";

import { useState, type FormEvent } from "react";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { useTeams } from "@/lib/data";
import { db } from "@/lib/firebase";
import { cn, errorMessage } from "@/lib/utils";
import { Button, ErrorText, Field, Input } from "./ui";

export function TournamentForm({ onDone }: { onDone: () => void }) {
  const { data: teams } = useTeams();
  const [name, setName] = useState("");
  const [season, setSeason] = useState("2026/27");
  const [prize, setPrize] = useState("");
  const [teamIds, setTeamIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await addDoc(collection(db, "tournaments"), {
        name: name.trim(),
        season: season.trim() || null,
        prize: prize.trim() || null,
        teamIds,
        status: "active",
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
      <Field label="Nombre">
        <Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Liga de invierno" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Temporada">
          <Input value={season} onChange={(e) => setSeason(e.target.value)} />
        </Field>
        <Field label="Premio">
          <Input value={prize} onChange={(e) => setPrize(e.target.value)} placeholder="Trofeo + cena" />
        </Field>
      </div>
      <Field label={`Equipos (${teamIds.length})`}>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setTeamIds(teamIds.length === teams.length ? [] : teams.map((t) => t.id))}
            className="rounded-full border border-line px-3 py-1 text-xs font-semibold text-accent"
          >
            {teamIds.length === teams.length ? "Ninguno" : "Todos"}
          </button>
          {teams.map((t) => (
            <button
              type="button"
              key={t.id}
              onClick={() => setTeamIds((s) => (s.includes(t.id) ? s.filter((x) => x !== t.id) : [...s, t.id]))}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-semibold",
                teamIds.includes(t.id) ? "border-accent bg-accent text-accent-ink" : "border-line text-muted",
              )}
            >
              {t.name}
            </button>
          ))}
        </div>
      </Field>
      {teamIds.length < 2 && (
        <p className="text-xs text-warn">
          {teams.length < 2
            ? "Necesitas al menos 2 equipos. Créalos en Admin → Equipos."
            : "Selecciona al menos 2 equipos."}
        </p>
      )}
      <ErrorText>{error}</ErrorText>
      <Button type="submit" size="lg" loading={busy} disabled={teamIds.length < 2}>
        Crear torneo
      </Button>
    </form>
  );
}
