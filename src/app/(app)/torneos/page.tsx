"use client";

import Link from "next/link";
import { useState } from "react";
import { collection, orderBy, query } from "firebase/firestore";
import { ChevronRight, Plus, Trophy } from "lucide-react";
import { TournamentForm } from "@/components/TournamentForm";
import { Badge, Button, EmptyState, Loading, Modal, PageHeader } from "@/components/ui";
import { useAuth, useRole } from "@/lib/auth";
import { db } from "@/lib/firebase";
import { useCollection } from "@/lib/hooks";
import type { Tournament } from "@/lib/types";
import { cn } from "@/lib/utils";

export default function TorneosPage() {
  const { profile } = useAuth();
  const { isAdmin } = useRole();
  const { data, loading } = useCollection<Tournament>(
    query(collection(db, "tournaments"), orderBy("createdAt", "desc")),
    "tournaments",
  );
  const [open, setOpen] = useState(false);

  return (
    <div>
      <PageHeader
        title="Torneos"
        subtitle="Clasificaciones y resultados de la liga"
        action={
          isAdmin && (
            <Button size="sm" onClick={() => setOpen(true)}>
              <Plus className="size-4" /> Torneo
            </Button>
          )
        }
      />

      {loading ? (
        <Loading />
      ) : data.length === 0 ? (
        <EmptyState title="No hay torneos" text="El administrador de la liga los publicará aquí." />
      ) : (
        <div className="flex flex-col gap-2">
          {data.map((t) => {
            const mine = profile?.teamId && t.teamIds.includes(profile.teamId);
            return (
              <Link
                key={t.id}
                href={`/torneos/${t.id}`}
                className={cn(
                  "flex items-center gap-3 rounded-2xl border bg-surface p-4 hover:border-accent/50",
                  mine ? "border-accent/40" : "border-line",
                )}
              >
                <Trophy className="size-8 text-gold" />
                <div className="flex-1">
                  <p className="font-semibold">{t.name}</p>
                  <p className="text-xs text-muted">
                    {t.season ? `${t.season} · ` : ""}
                    {t.teamIds.length} equipos
                  </p>
                </div>
                {mine && <Badge tone="accent">Tu equipo</Badge>}
                {t.status === "finished" && <Badge tone="muted">Finalizado</Badge>}
                <ChevronRight className="size-5 text-muted" />
              </Link>
            );
          })}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Nuevo torneo">
        <TournamentForm onDone={() => setOpen(false)} />
      </Modal>
    </div>
  );
}
