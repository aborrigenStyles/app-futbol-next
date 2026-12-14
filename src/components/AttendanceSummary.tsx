"use client";

import { collection } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useCollection } from "@/lib/hooks";
import type { Attendance, UserProfile } from "@/lib/types";

export function useAttendance(eventId: string) {
  return useCollection<Attendance>(collection(db, "events", eventId, "attendance"), `attendance:${eventId}`);
}

export function groupAttendance(players: UserProfile[], attendance: Attendance[]) {
  const byUid = new Map(attendance.map((a) => [a.id, a]));
  const groups = { yes: [] as UserProfile[], maybe: [] as UserProfile[], no: [] as UserProfile[], pending: [] as UserProfile[] };
  for (const p of players) {
    const s = byUid.get(p.id)?.status;
    if (s === "yes" || s === "maybe" || s === "no") groups[s].push(p);
    else groups.pending.push(p);
  }
  return { groups, byUid };
}

/** Contadores compactos: vienen / duda / no / sin responder. */
export function AttendanceSummary({ eventId, players }: { eventId: string; players: UserProfile[] }) {
  const { data } = useAttendance(eventId);
  const { groups } = groupAttendance(players, data);
  const items = [
    { label: "Vienen", value: groups.yes.length, cls: "text-accent" },
    { label: "Duda", value: groups.maybe.length, cls: "text-warn" },
    { label: "No", value: groups.no.length, cls: "text-danger" },
    { label: "Sin resp.", value: groups.pending.length, cls: "text-muted" },
  ];
  return (
    <div className="grid grid-cols-4 gap-2">
      {items.map((i) => (
        <div key={i.label} className="rounded-xl bg-surface-2 py-2 text-center">
          <p className={`font-display text-2xl font-black ${i.cls}`}>{i.value}</p>
          <p className="text-[11px] text-muted">{i.label}</p>
        </div>
      ))}
    </div>
  );
}
