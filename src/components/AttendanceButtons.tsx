"use client";

import { useState } from "react";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { Check, CircleHelp, X } from "lucide-react";
import { db } from "@/lib/firebase";
import { useDoc, useNow } from "@/lib/hooks";
import type { Attendance, AttendanceStatus, TeamEvent } from "@/lib/types";
import { cn, errorMessage, toDate } from "@/lib/utils";

const OPTIONS: { status: AttendanceStatus; label: string; icon: typeof Check; active: string }[] = [
  { status: "yes", label: "Voy", icon: Check, active: "bg-accent text-accent-ink border-accent" },
  { status: "maybe", label: "Duda", icon: CircleHelp, active: "bg-warn text-black border-warn" },
  { status: "no", label: "No voy", icon: X, active: "bg-danger text-black border-danger" },
];

/** Confirmación de asistencia con un toque. */
export function AttendanceButtons({ event, uid, compact }: { event: TeamEvent; uid: string; compact?: boolean }) {
  const { data: mine } = useDoc<Attendance>(doc(db, "events", event.id, "attendance", uid), `att:${event.id}:${uid}`);
  const [busy, setBusy] = useState<AttendanceStatus | null>(null);
  const [error, setError] = useState("");
  const now = useNow();

  const started = (toDate(event.startsAt)?.getTime() ?? 0) <= now;
  const cancelled = event.status === "cancelled";

  async function choose(status: AttendanceStatus) {
    setBusy(status);
    setError("");
    try {
      await setDoc(doc(db, "events", event.id, "attendance", uid), { status, updatedAt: serverTimestamp() }, { merge: true });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  if (cancelled) return <p className="text-sm text-danger">Evento cancelado</p>;

  return (
    <div>
      <div className="grid grid-cols-3 gap-2">
        {OPTIONS.map(({ status, label, icon: Icon, active }) => {
          const selected = mine?.status === status;
          return (
            <button
              key={status}
              disabled={started || busy !== null}
              onClick={() => choose(status)}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-xl border font-semibold transition disabled:opacity-60",
                compact ? "h-9 text-xs" : "h-11 text-sm",
                selected ? active : "border-line bg-surface-2 text-ink hover:border-accent/50",
              )}
            >
              <Icon className="size-4" />
              {label}
            </button>
          );
        })}
      </div>
      {started && <p className="mt-2 text-xs text-muted">El evento ya ha empezado: no se puede cambiar.</p>}
      {error && <p className="mt-2 text-xs text-danger">{error}</p>}
    </div>
  );
}
