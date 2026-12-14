"use client";

import { Suspense, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { signOut, type User } from "firebase/auth";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { AppShell } from "@/components/AppShell";
import { Button, EmptyState, ErrorText, Loading } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { auth, db } from "@/lib/firebase";
import { errorMessage } from "@/lib/utils";

/**
 * El layout SIEMPRE renderiza {children} (lo exige la validación de "instant navigation"
 * de Next 16 con Cache Components). Mientras no hay sesión o perfil, una capa encima
 * tapa la página; las consultas a Firestore no arrancan hasta que hay usuario.
 */
export default function AppLayout({ children }: { children: ReactNode }) {
  const { user, profile, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  const ready = !loading && !!user && !!profile;

  return (
    <>
      <div aria-hidden={!ready} className={ready ? undefined : "invisible"}>
        <Suspense fallback={<Loading />}>
          <AppShell>{children}</AppShell>
        </Suspense>
      </div>
      {!ready && (
        <div className="fixed inset-0 z-[60] overflow-y-auto bg-bg">
          {loading || !user ? <Loading /> : <MissingProfile user={user} />}
        </div>
      )}
    </>
  );
}

/** Cuenta sin perfil (p. ej. un registro que falló a medias): permite crearlo ahora. */
function MissingProfile({ user }: { user: User }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function createProfile() {
    setBusy(true);
    setError("");
    try {
      await setDoc(doc(db, "users", user.uid), {
        name: user.displayName || user.email?.split("@")[0] || "Jugador",
        email: (user.email ?? "").toLowerCase(),
        role: "player",
        teamId: null,
        joinCode: null,
        number: null,
        position: null,
        photoUrl: null,
        ratings: null,
        fcmTokens: [],
        createdAt: serverTimestamp(),
      });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <EmptyState
        title="Perfil incompleto"
        text="Tu cuenta existe pero aún no tiene perfil en la liga. Créalo ahora; el código de equipo lo puedes añadir luego en tu perfil."
        action={
          <div className="flex flex-col items-center gap-2">
            <Button onClick={createProfile} loading={busy}>
              Crear mi perfil
            </Button>
            <ErrorText>{error}</ErrorText>
            <Button variant="ghost" onClick={() => signOut(auth)}>
              Cerrar sesión
            </Button>
          </div>
        }
      />
    </div>
  );
}
