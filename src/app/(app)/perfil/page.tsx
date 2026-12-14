"use client";

import Link from "next/link";
import { useState } from "react";
import { signOut } from "firebase/auth";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { Bell, ChevronRight, LogOut } from "lucide-react";
import { navFor } from "@/components/AppShell";
import { Badge, Button, Card, ErrorText, Field, Input, PageHeader } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useTeam } from "@/lib/data";
import { auth, db } from "@/lib/firebase";
import { enablePush, sendTestPush } from "@/lib/messaging";
import { ROLE_LABEL } from "@/lib/types";
import { errorMessage } from "@/lib/utils";

export default function PerfilPage() {
  const { profile } = useAuth();
  const { data: team } = useTeam(profile?.teamId);
  const [nameDraft, setName] = useState<string | null>(null);
  const name = nameDraft ?? profile?.name ?? "";
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  if (!profile) return null;

  async function run(key: string, fn: () => Promise<void>) {
    setBusy(key);
    setError("");
    setMsg("");
    try {
      await fn();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  const saveName = () =>
    run("name", async () => {
      await updateDoc(doc(db, "users", profile.id), { name: name.trim() });
      setMsg("Nombre guardado.");
    });

  const joinTeam = () =>
    run("join", async () => {
      const joinCode = code.trim().toUpperCase();
      const snap = await getDoc(doc(db, "joinCodes", joinCode));
      if (!snap.exists()) throw new Error("Ese código no existe.");
      await updateDoc(doc(db, "users", profile.id), { teamId: snap.data().teamId, joinCode });
      setMsg("¡Ya estás en el equipo!");
    });

  const notifications = () =>
    run("push", async () => {
      const r = await enablePush(profile.id);
      if (!r.ok) throw new Error(r.reason);
      setMsg("Notificaciones activadas en este dispositivo.");
    });

  const testPush = () =>
    run("test", async () => {
      const r = await sendTestPush();
      setMsg(
        r.sent > 0
          ? `Prueba enviada a ${r.sent} de ${r.devices} dispositivo(s). Debería llegarte en unos segundos.`
          : "No se pudo entregar a ningún dispositivo. Vuelve a pulsar Activar en este móvil.",
      );
    });

  const extra = navFor(profile.role).filter((n) => n.href !== "/perfil");

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Perfil" />

      <Card className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="accent">{ROLE_LABEL[profile.role]}</Badge>
          {team && <Badge>{team.name}</Badge>}
        </div>
        <p className="text-sm text-muted">{profile.email}</p>
        <Field label="Nombre">
          <div className="flex gap-2">
            <Input value={name} onChange={(e) => setName(e.target.value)} />
            <Button variant="secondary" onClick={saveName} loading={busy === "name"} disabled={!name.trim() || name === profile.name}>
              Guardar
            </Button>
          </div>
        </Field>
      </Card>

      {!profile.teamId && (profile.role === "player" || profile.role === "coach") && (
        <Card className="flex flex-col gap-3">
          <p className="font-display text-lg font-bold uppercase">Unirme a un equipo</p>
          <div className="flex gap-2">
            <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Código" className="uppercase tracking-widest" />
            <Button onClick={joinTeam} loading={busy === "join"} disabled={!code.trim()}>
              Unirme
            </Button>
          </div>
        </Card>
      )}

      <Card className="flex items-center justify-between gap-3">
        <div>
          <p className="font-semibold">Notificaciones</p>
          <p className="text-xs text-muted">Recordatorios de partidos y mensajes del entrenador.</p>
        </div>
        <div className="flex flex-col gap-2">
          <Button variant="secondary" onClick={notifications} loading={busy === "push"}>
            <Bell className="size-4" /> Activar
          </Button>
          <Button variant="ghost" size="sm" onClick={testPush} loading={busy === "test"}>
            Enviar prueba
          </Button>
        </div>
      </Card>

      <ErrorText>{error}</ErrorText>
      {msg && <p className="rounded-xl bg-accent/10 px-3 py-2 text-sm text-accent">{msg}</p>}

      <section className="md:hidden">
        <h2 className="mb-2 font-display text-lg font-bold uppercase">Secciones</h2>
        <div className="flex flex-col divide-y divide-line rounded-2xl border border-line bg-surface">
          {extra.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} className="flex items-center gap-3 px-4 py-3 text-sm">
              <Icon className="size-4 text-accent" />
              <span className="flex-1">{label}</span>
              <ChevronRight className="size-4 text-muted" />
            </Link>
          ))}
        </div>
      </section>

      <p className="text-xs text-muted">
        Consejo: en el móvil, usa «Añadir a pantalla de inicio» para instalar la app y recibir notificaciones.
      </p>

      <Button variant="danger" onClick={() => signOut(auth)}>
        <LogOut className="size-4" /> Cerrar sesión
      </Button>
    </div>
  );
}
