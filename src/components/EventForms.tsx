"use client";

import { useState, type FormEvent } from "react";
import { addDoc, collection, doc, serverTimestamp, Timestamp, updateDoc, writeBatch } from "firebase/firestore";
import { useAuth } from "@/lib/auth";
import { useTeams } from "@/lib/data";
import { db } from "@/lib/firebase";
import type { EventType, TeamEvent } from "@/lib/types";
import { errorMessage, toDate, toInputDate, toTimestamp } from "@/lib/utils";
import { Button, ErrorText, Field, Input, Select, Textarea } from "./ui";

function TeamSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { data: teams } = useTeams();
  return (
    <Field label="Equipo">
      <Select required value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Elige equipo</option>
        {teams.map((t) => (
          <option key={t.id} value={t.id}>
            {t.name}
          </option>
        ))}
      </Select>
    </Field>
  );
}

/** Crear o editar un partido/entrenamiento. */
export function EventForm({ event, onDone }: { event?: TeamEvent; onDone: () => void }) {
  const { profile } = useAuth();
  const isAdmin = profile?.role === "admin";
  const [start] = useState(() => toDate(event?.startsAt) ?? new Date(Date.now() + 86_400_000));
  const [teamId, setTeamId] = useState(event?.teamId ?? profile?.teamId ?? "");
  const [type, setType] = useState<EventType>(event?.type ?? "match");
  const { data: teams } = useTeams();
  const [opponent, setOpponent] = useState(event?.opponent ?? "");
  // "" = escribir a mano; si no, id del equipo rival de la app
  const [opponentTeamId, setOpponentTeamId] = useState(event?.opponentTeamId ?? "");
  const rivals = teams.filter((t) => t.id !== teamId);
  const rivalTeam = rivals.find((t) => t.id === opponentTeamId);
  const [title, setTitle] = useState(event?.title ?? "");
  const [date, setDate] = useState(toInputDate(start));
  const [time, setTime] = useState(
    event ? `${String(start.getHours()).padStart(2, "0")}:${String(start.getMinutes()).padStart(2, "0")}` : "19:00",
  );
  const [location, setLocation] = useState(event?.location ?? "");
  const [durationMin, setDuration] = useState(event?.durationMin ?? 90);
  const [notes, setNotes] = useState(event?.notes ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!profile) return;
    setBusy(true);
    setError("");
    const data = {
      teamId,
      type,
      opponent: type === "match" ? (rivalTeam?.name ?? opponent.trim()) || null : null,
      opponentTeamId: type === "match" && rivalTeam ? rivalTeam.id : null,
      title: title.trim() || null,
      startsAt: toTimestamp(date, time),
      location: location.trim(),
      durationMin: Number(durationMin) || 90,
      notes: notes.trim() || null,
    };
    try {
      if (event) {
        await updateDoc(doc(db, "events", event.id), data);
      } else {
        await addDoc(collection(db, "events"), {
          ...data,
          status: "scheduled",
          result: null,
          createdBy: profile.id,
          createdAt: serverTimestamp(),
        });
      }
      onDone();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      {isAdmin && <TeamSelect value={teamId} onChange={setTeamId} />}
      <div className="grid grid-cols-2 gap-2">
        {(["match", "training"] as const).map((t) => (
          <Button key={t} type="button" variant={type === t ? "primary" : "secondary"} onClick={() => setType(t)}>
            {t === "match" ? "Partido" : "Entrenamiento"}
          </Button>
        ))}
      </div>
      {type === "match" ? (
        <>
          <Field label="Rival">
            <Select value={opponentTeamId} onChange={(e) => setOpponentTeamId(e.target.value)}>
              <option value="">Otro rival (escribir)</option>
              {rivals.length > 0 && (
                <optgroup label="Equipos de la liga">
                  {rivals.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </optgroup>
              )}
            </Select>
          </Field>
          {!rivalTeam && (
            <Field label="Nombre del rival">
              <Input value={opponent} onChange={(e) => setOpponent(e.target.value)} placeholder="Ej: CD Benimaclet" />
            </Field>
          )}
        </>
      ) : (
        <Field label="Título (opcional)">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ej: Táctica y balón parado" />
        </Field>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Fecha">
          <Input type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label="Hora">
          <Input type="time" required value={time} onChange={(e) => setTime(e.target.value)} />
        </Field>
      </div>
      <div className="grid grid-cols-[1fr_110px] gap-3">
        <Field label="Lugar">
          <Input required value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Campo / dirección" />
        </Field>
        <Field label="Duración (min)">
          <Input type="number" min={15} value={durationMin} onChange={(e) => setDuration(Number(e.target.value))} />
        </Field>
      </div>
      <Field label="Notas">
        <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Equipación, hora de llegada…" />
      </Field>
      <ErrorText>{error}</ErrorText>
      <Button type="submit" size="lg" loading={busy} disabled={!teamId}>
        {event ? "Guardar cambios" : "Crear evento"}
      </Button>
    </form>
  );
}

const WEEKDAYS = [
  { n: 1, l: "L" },
  { n: 2, l: "M" },
  { n: 3, l: "X" },
  { n: 4, l: "J" },
  { n: 5, l: "V" },
  { n: 6, l: "S" },
  { n: 0, l: "D" },
];

/** Genera entrenamientos recurrentes (p. ej. martes y jueves a las 20:00 durante 8 semanas). */
export function RecurringTrainingForm({ onDone }: { onDone: () => void }) {
  const { profile } = useAuth();
  const isAdmin = profile?.role === "admin";
  const [teamId, setTeamId] = useState(profile?.teamId ?? "");
  const [days, setDays] = useState<number[]>([2, 4]);
  const [time, setTime] = useState("20:00");
  const [from, setFrom] = useState(toInputDate(new Date()));
  const [weeks, setWeeks] = useState(8);
  const [location, setLocation] = useState("");
  const [title, setTitle] = useState("Entrenamiento");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const toggle = (n: number) => setDays((d) => (d.includes(n) ? d.filter((x) => x !== n) : [...d, n]));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!profile || !days.length) return;
    setBusy(true);
    setError("");
    try {
      const [hh, mm] = time.split(":").map(Number);
      const [y, m, d] = from.split("-").map(Number);
      const startDay = new Date(y, m - 1, d);
      const batch = writeBatch(db);
      let count = 0;
      for (let i = 0; i < weeks * 7; i++) {
        const day = new Date(startDay.getFullYear(), startDay.getMonth(), startDay.getDate() + i, hh, mm);
        if (!days.includes(day.getDay()) || day.getTime() < Date.now()) continue;
        batch.set(doc(collection(db, "events")), {
          teamId,
          type: "training",
          title: title.trim() || "Entrenamiento",
          opponent: null,
          startsAt: Timestamp.fromDate(day),
          location: location.trim(),
          durationMin: 90,
          notes: null,
          status: "scheduled",
          result: null,
          createdBy: profile.id,
          createdAt: serverTimestamp(),
        });
        count++;
      }
      if (count > 450) throw new Error("Demasiados entrenamientos de golpe. Reduce las semanas.");
      await batch.commit();
      onDone();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      {isAdmin && <TeamSelect value={teamId} onChange={setTeamId} />}
      <Field label="Días de la semana">
        <div className="flex gap-1.5">
          {WEEKDAYS.map(({ n, l }) => (
            <Button key={n} type="button" size="sm" variant={days.includes(n) ? "primary" : "secondary"} onClick={() => toggle(n)} className="w-10">
              {l}
            </Button>
          ))}
        </div>
      </Field>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Hora">
          <Input type="time" required value={time} onChange={(e) => setTime(e.target.value)} />
        </Field>
        <Field label="Desde">
          <Input type="date" required value={from} onChange={(e) => setFrom(e.target.value)} />
        </Field>
        <Field label="Semanas">
          <Input type="number" min={1} max={40} value={weeks} onChange={(e) => setWeeks(Number(e.target.value))} />
        </Field>
      </div>
      <Field label="Título">
        <Input value={title} onChange={(e) => setTitle(e.target.value)} />
      </Field>
      <Field label="Lugar">
        <Input required value={location} onChange={(e) => setLocation(e.target.value)} />
      </Field>
      <ErrorText>{error}</ErrorText>
      <Button type="submit" size="lg" loading={busy} disabled={!teamId || !days.length}>
        Crear entrenamientos
      </Button>
    </form>
  );
}
