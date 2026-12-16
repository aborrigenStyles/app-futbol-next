"use client";

import { useState } from "react";
import { doc, updateDoc } from "firebase/firestore";
import { Copy } from "lucide-react";
import { CountrySelect } from "@/components/CountrySelect";
import { PhotoPicker } from "@/components/PhotoPicker";
import { PlayerCard } from "@/components/PlayerCard";
import { RequireRole } from "@/components/RequireRole";
import { Button, Card, EmptyState, ErrorText, Field, Input, Loading, Modal, PageHeader, Select } from "@/components/ui";
import { useAuth, useRole } from "@/lib/auth";
import { useTeam, useTeamMembers, useTeams } from "@/lib/data";
import { db } from "@/lib/firebase";
import type { Ratings, UserProfile } from "@/lib/types";
import { DEFAULT_RATINGS, errorMessage, overall, POSITIONS, RATING_KEYS } from "@/lib/utils";

export default function PlantillaPage() {
  return (
    <RequireRole roles={["coach", "director", "admin"]}>
      <Plantilla />
    </RequireRole>
  );
}

function Plantilla() {
  const { profile } = useAuth();
  const { isAdmin } = useRole();
  const { data: teams } = useTeams();
  const [adminTeam, setAdminTeam] = useState("");
  const teamId = isAdmin ? adminTeam || profile?.teamId || teams[0]?.id : profile?.teamId;
  const { data: team } = useTeam(teamId);
  const { players, loading } = useTeamMembers(teamId);
  const [editing, setEditing] = useState<UserProfile | null>(null);
  const [copied, setCopied] = useState(false);

  if (!teamId) return <EmptyState title="Sin equipo asignado" text="El administrador debe asignarte un equipo." />;

  return (
    <div>
      <PageHeader title="Plantilla" subtitle={`${players.length} jugadores`} />

      {isAdmin && (
        <div className="mb-4">
          <Select value={teamId} onChange={(e) => setAdminTeam(e.target.value)}>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </Select>
        </div>
      )}

      {team && (
        <Card className="mb-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-muted">Código para unirse</p>
            <p className="font-display text-3xl font-black tracking-[0.2em] text-accent">{team.joinCode}</p>
            <p className="text-xs text-muted">Compártelo con tus jugadores para que se registren.</p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={async () => {
              await navigator.clipboard.writeText(team.joinCode);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
          >
            <Copy className="size-4" /> {copied ? "¡Copiado!" : "Copiar"}
          </Button>
        </Card>
      )}

      {loading ? (
        <Loading />
      ) : players.length === 0 ? (
        <EmptyState title="Aún no hay jugadores" text="Cuando se registren con el código aparecerán aquí." />
      ) : (
        <div className="grid grid-cols-2 justify-items-center gap-4 sm:grid-cols-3">
          {players.map((p) => (
            <button key={p.id} onClick={() => setEditing(p)} className="transition hover:-translate-y-1">
              <PlayerCard player={p} team={team} size="sm" animate={false} />
            </button>
          ))}
        </div>
      )}

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.name ?? ""}>
        {editing && <PlayerEditor player={editing} onDone={() => setEditing(null)} />}
      </Modal>
    </div>
  );
}

function PlayerEditor({ player, onDone }: { player: UserProfile; onDone: () => void }) {
  const [number, setNumber] = useState<string>(player.number?.toString() ?? "");
  const [position, setPosition] = useState(player.position ?? "");
  const [ratings, setRatings] = useState<Ratings>(player.ratings ?? DEFAULT_RATINGS);
  const [photoUrl, setPhotoUrl] = useState(player.photoUrl ?? "");
  const [nationality, setNationality] = useState(player.nationality ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    setBusy(true);
    setError("");
    try {
      await updateDoc(doc(db, "users", player.id), {
        number: number === "" ? null : Number(number),
        position: position || null,
        ratings,
        photoUrl: photoUrl || null,
        nationality: nationality || null,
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
      <Field label="Foto del jugador">
        <PhotoPicker uid={player.id} value={photoUrl} onChange={setPhotoUrl} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Dorsal">
          <Input type="number" min={1} max={99} value={number} onChange={(e) => setNumber(e.target.value)} />
        </Field>
        <Field label="Posición">
          <Select value={position} onChange={(e) => setPosition(e.target.value)}>
            <option value="">—</option>
            {POSITIONS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label="Nacionalidad">
        <CountrySelect value={nationality} onChange={setNationality} />
      </Field>
      <div>
        <p className="mb-2 text-sm font-medium text-muted">
          Valoraciones · media <span className="font-display text-lg font-black text-accent">{overall(ratings)}</span>
        </p>
        <div className="flex flex-col gap-2">
          {RATING_KEYS.map(({ key, label }) => (
            <label key={key} className="flex items-center gap-3 text-sm">
              <span className="w-10 font-semibold">{label}</span>
              <input
                type="range"
                min={30}
                max={99}
                value={ratings[key]}
                onChange={(e) => setRatings((r) => ({ ...r, [key]: Number(e.target.value) }))}
                className="flex-1 accent-[var(--color-accent)]"
              />
              <span className="w-8 text-right font-display font-black">{ratings[key]}</span>
            </label>
          ))}
        </div>
      </div>
      <ErrorText>{error}</ErrorText>
      <Button size="lg" onClick={save} loading={busy}>
        Guardar
      </Button>
    </div>
  );
}
