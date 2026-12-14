"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createUserWithEmailAndPassword, deleteUser, updateProfile } from "firebase/auth";
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { AuthLayout } from "@/components/AuthLayout";
import { Button, ErrorText, Field, Input } from "@/components/ui";
import { auth, db } from "@/lib/firebase";
import { errorMessage } from "@/lib/utils";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const joinCode = code.trim().toUpperCase();
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      let teamId: string | null = null;
      if (joinCode) {
        const snap = await getDoc(doc(db, "joinCodes", joinCode));
        if (!snap.exists()) {
          await deleteUser(cred.user);
          throw new Error("El código de equipo no existe. Revísalo con tu entrenador.");
        }
        teamId = snap.data().teamId as string;
      }
      await updateProfile(cred.user, { displayName: name.trim() });
      try {
        await setDoc(doc(db, "users", cred.user.uid), {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        role: "player",
        teamId,
        joinCode: joinCode || null,
        number: null,
        position: null,
        photoUrl: null,
        ratings: null,
        fcmTokens: [],
        createdAt: serverTimestamp(),
        });
      } catch (err) {
        // Si no se pudo crear el perfil, borra la cuenta para poder reintentar con el mismo email.
        await deleteUser(cred.user).catch(() => {});
        throw err;
      }
      router.replace("/");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout title="Crear cuenta" subtitle="Únete a tu equipo de la liga">
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <Field label="Nombre y apellido">
          <Input required value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
        </Field>
        <Field label="Email">
          <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        </Field>
        <Field label="Contraseña" hint="Mínimo 6 caracteres">
          <Input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
          />
        </Field>
        <Field label="Código de equipo" hint="Te lo da tu entrenador. Puedes añadirlo más tarde en tu perfil.">
          <Input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Ej: K7P2QX"
            className="uppercase tracking-widest"
          />
        </Field>
        <ErrorText>{error}</ErrorText>
        <Button type="submit" size="lg" loading={busy}>
          Crear cuenta
        </Button>
        <p className="text-center text-sm text-muted">
          ¿Ya tienes cuenta?{" "}
          <Link href="/login" className="font-semibold text-accent">
            Entra
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
