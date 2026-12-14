"use client";

import { useEffect, useState } from "react";
import { onSnapshot, type DocumentReference, type Query } from "firebase/firestore";
import { useAuth } from "./auth";

interface State<T> {
  data: T;
  loading: boolean;
  error: Error | null;
}

/** Hora actual que se refresca cada minuto (evita llamar a Date.now() durante el render). */
export function useNow(intervalMs = 60_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

/**
 * Escucha una consulta de Firestore en tiempo real.
 * `key` identifica la consulta: cuando cambia, se vuelve a suscribir.
 * Pasa `null` como consulta para no escuchar nada (p. ej. mientras falta el teamId).
 */
export function useCollection<T extends { id: string }>(q: Query | null, baseKey: string) {
  const uid = useAuth().user?.uid ?? null;
  const key = `${uid}|${baseKey}`;
  const [state, setState] = useState<State<T[]> & { key: string }>({
    data: [],
    loading: true,
    error: null,
    key: "",
  });

  useEffect(() => {
    if (!q || !uid) return;
    const unsub = onSnapshot(
      q,
      (snap) =>
        setState({
          data: snap.docs.map((d) => ({ id: d.id, ...d.data() }) as T),
          loading: false,
          error: null,
          key,
        }),
      (error) => setState({ data: [], loading: false, error, key }),
    );
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (!uid) return { data: [] as T[], loading: true, error: null };
  if (!q) return { data: [] as T[], loading: false, error: null };
  if (state.key !== key) return { data: [] as T[], loading: true, error: null };
  return { data: state.data, loading: state.loading, error: state.error };
}

/** Escucha un documento en tiempo real. */
export function useDoc<T extends { id: string }>(ref: DocumentReference | null, baseKey: string) {
  const uid = useAuth().user?.uid ?? null;
  const key = `${uid}|${baseKey}`;
  const [state, setState] = useState<State<T | null> & { key: string }>({
    data: null,
    loading: true,
    error: null,
    key: "",
  });

  useEffect(() => {
    if (!ref || !uid) return;
    const unsub = onSnapshot(
      ref,
      (snap) =>
        setState({
          data: snap.exists() ? ({ id: snap.id, ...snap.data() } as T) : null,
          loading: false,
          error: null,
          key,
        }),
      (error) => setState({ data: null, loading: false, error, key }),
    );
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (!uid) return { data: null, loading: true, error: null };
  if (!ref) return { data: null, loading: false, error: null };
  if (state.key !== key) return { data: null, loading: true, error: null };
  return { data: state.data, loading: state.loading, error: state.error };
}
