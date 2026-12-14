"use client";

import { useState } from "react";
import { Plus, Repeat } from "lucide-react";
import { EventForm, RecurringTrainingForm } from "@/components/EventForms";
import { EventItem } from "@/components/EventItem";
import { NeedsTeam } from "@/components/RequireRole";
import { Button, EmptyState, Field, Loading, Modal, PageHeader, Select } from "@/components/ui";
import { useAuth, useRole } from "@/lib/auth";
import { useTeamEvents, useTeams } from "@/lib/data";
import type { TeamEvent } from "@/lib/types";
import { toDate } from "@/lib/utils";

function groupByMonth(events: TeamEvent[]) {
  const groups = new Map<string, TeamEvent[]>();
  for (const e of events) {
    const d = toDate(e.startsAt);
    if (!d) continue;
    const key = d.toLocaleDateString("es-ES", { month: "long", year: "numeric" });
    groups.set(key, [...(groups.get(key) ?? []), e]);
  }
  return [...groups.entries()];
}

export default function CalendarioPage() {
  const { profile } = useAuth();
  const { isAdmin, canManageTeam } = useRole();
  const { data: teams } = useTeams();
  const [adminTeam, setAdminTeam] = useState("");
  const teamId = isAdmin ? adminTeam || profile?.teamId || teams[0]?.id : profile?.teamId;
  const { upcoming, past, loading } = useTeamEvents(teamId);
  const [tab, setTab] = useState<"upcoming" | "past">("upcoming");
  const [modal, setModal] = useState<"event" | "recurring" | null>(null);

  if (!teamId && !isAdmin) return <NeedsTeam />;

  const list = tab === "upcoming" ? upcoming : past;

  return (
    <div>
      <PageHeader
        title="Calendario"
        subtitle="Partidos y entrenamientos"
        action={
          canManageTeam && (
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" onClick={() => setModal("recurring")} title="Entrenamientos recurrentes">
                <Repeat className="size-4" />
              </Button>
              <Button size="sm" onClick={() => setModal("event")}>
                <Plus className="size-4" /> Evento
              </Button>
            </div>
          )
        }
      />

      {isAdmin && (
        <div className="mb-4">
          <Field label="Equipo">
            <Select value={teamId ?? ""} onChange={(e) => setAdminTeam(e.target.value)}>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      )}

      <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-surface p-1">
        {(["upcoming", "past"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-lg py-2 text-sm font-semibold ${tab === t ? "bg-surface-2 text-ink" : "text-muted"}`}
          >
            {t === "upcoming" ? `Próximos (${upcoming.length})` : `Pasados (${past.length})`}
          </button>
        ))}
      </div>

      {loading ? (
        <Loading />
      ) : list.length === 0 ? (
        <EmptyState title={tab === "upcoming" ? "Nada programado" : "Sin historial"} />
      ) : (
        <div className="flex flex-col gap-5">
          {groupByMonth(list).map(([month, events]) => (
            <section key={month}>
              <h2 className="mb-2 font-display text-sm font-bold uppercase tracking-widest text-muted">{month}</h2>
              <div className="flex flex-col gap-2">
                {events.map((e) => (
                  <EventItem key={e.id} event={e} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <Modal open={modal === "event"} onClose={() => setModal(null)} title="Nuevo evento">
        <EventForm onDone={() => setModal(null)} />
      </Modal>
      <Modal open={modal === "recurring"} onClose={() => setModal(null)} title="Entrenamientos recurrentes">
        <RecurringTrainingForm onDone={() => setModal(null)} />
      </Modal>
    </div>
  );
}
