"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { sendPasswordResetEmail, signInWithEmailAndPassword } from "firebase/auth";
import { AuthLayout } from "@/components/AuthLayout";
import { Button, ErrorText, Field, Input } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { auth } from "@/lib/firebase";
import { errorMessage } from "@/lib/utils";

export default function LoginPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  useEffect(() => {
    if (!loading && user) router.replace("/");
  }, [loading, user, router]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      router.replace("/");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function onReset() {
    if (!email) return setError("Escribe tu email para recuperar la contraseña.");
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setInfo("Te hemos enviado un email para cambiar la contraseña.");
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  return (
    <AuthLayout title="Entrar" subtitle="Tu equipo te está esperando">
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <Field label="Email">
          <Input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Contraseña">
          <Input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
        <ErrorText>{error}</ErrorText>
        {info && <p className="rounded-xl bg-accent/10 px-3 py-2 text-sm text-accent">{info}</p>}
        <Button type="submit" size="lg" loading={busy}>
          Entrar
        </Button>
        <button type="button" onClick={onReset} className="text-sm text-muted hover:text-ink">
          He olvidado mi contraseña
        </button>
        <p className="text-center text-sm text-muted">
          ¿No tienes cuenta?{" "}
          <Link href="/registro" className="font-semibold text-accent">
            Regístrate
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
