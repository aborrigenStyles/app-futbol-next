"use client";

import { useRef, useState } from "react";
import { collection, doc, query, updateDoc, where } from "firebase/firestore";
import { Share2, Upload } from "lucide-react";
import { PlayerCard } from "@/components/PlayerCard";
import { StatTiles } from "@/components/StatTiles";
import { Button, Loading, PageHeader } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useTeam } from "@/lib/data";
import { db } from "@/lib/firebase";
import { useCollection } from "@/lib/hooks";
import type { PlayerStat } from "@/lib/types";
import { uploadImage } from "@/lib/upload";
import { errorMessage, overall, sumStats } from "@/lib/utils";

export default function MiCartaPage() {
  const { profile } = useAuth();
  const { data: team } = useTeam(profile?.teamId);
  const { data: stats, loading } = useCollection<PlayerStat>(
    profile ? query(collection(db, "playerStats"), where("uid", "==", profile.id)) : null,
    `my-stats:${profile?.id}`,
  );
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [cardKey, setCardKey] = useState(0);

  if (!profile) return null;

  async function onPhoto(file?: File) {
    if (!file || !profile) return;
    setBusy(true);
    setMsg("");
    try {
      const url = await uploadImage(`users/${profile.id}/photo.jpg`, file);
      await updateDoc(doc(db, "users", profile.id), { photoUrl: `${url}&v=${Date.now()}` });
      setCardKey((k) => k + 1);
    } catch (e) {
      setMsg(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function share() {
    const text = `${profile!.name} · ${overall(profile!.ratings)} de media en ${team?.name ?? "la liga"}`;
    if (navigator.share) await navigator.share({ title: "Mi carta", text }).catch(() => {});
    else {
      await navigator.clipboard.writeText(text);
      setMsg("Copiado al portapapeles");
    }
  }

  return (
    <div>
      <PageHeader title="Mi carta" subtitle="Tu identidad de jugador en la liga" />

      <div className="flex flex-col items-center gap-4">
        <button onClick={() => setCardKey((k) => k + 1)} aria-label="Repetir animación">
          <PlayerCard key={cardKey} player={profile} team={team} size="lg" />
        </button>
        <div className="flex gap-2">
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => onPhoto(e.target.files?.[0])} />
          <Button variant="secondary" onClick={() => fileRef.current?.click()} loading={busy}>
            <Upload className="size-4" /> Cambiar foto
          </Button>
          <Button variant="secondary" onClick={share}>
            <Share2 className="size-4" /> Compartir
          </Button>
        </div>
        {msg && <p className="text-sm text-muted">{msg}</p>}
        <p className="max-w-xs text-center text-xs text-muted">
          Las valoraciones las pone tu entrenador. La foto oficial se hace en la sesión de fotos de la liga.
        </p>
      </div>

      <h2 className="mt-8 mb-3 font-display text-xl font-bold uppercase">Temporada</h2>
      {loading ? <Loading /> : <StatTiles totals={sumStats(stats)} />}
    </div>
  );
}
