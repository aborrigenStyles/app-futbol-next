"use client";

import { arrayUnion, doc, updateDoc } from "firebase/firestore";
import { getFunctions, httpsCallable } from "firebase/functions";
import { getMessaging, getToken, isSupported, onMessage } from "firebase/messaging";
import { app, db } from "./firebase";

/**
 * Activa las notificaciones push y guarda el token del dispositivo en users/{uid}.fcmTokens.
 * Necesita NEXT_PUBLIC_FIREBASE_VAPID_KEY (Consola de Firebase → Cloud Messaging → Certificados push web).
 * En iPhone solo funciona si la app está instalada en la pantalla de inicio (PWA).
 */
export async function enablePush(uid: string): Promise<{ ok: boolean; reason?: string }> {
  if (typeof window === "undefined") return { ok: false, reason: "Solo en el navegador." };
  if (!(await isSupported())) {
    return {
      ok: false,
      reason: "Este navegador no admite notificaciones. En iPhone, instala la app en la pantalla de inicio.",
    };
  }
  const vapidKey = process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY;
  if (!vapidKey) return { ok: false, reason: "Las notificaciones aún no están configuradas en esta versión de la app." };

  const permission = await Notification.requestPermission();
  if (permission !== "granted") return { ok: false, reason: "Has bloqueado las notificaciones." };

  const registration = await navigator.serviceWorker.register("/firebase-messaging-sw.js");
  const token = await getToken(getMessaging(app), { vapidKey, serviceWorkerRegistration: registration });
  if (!token) return { ok: false, reason: "No se pudo obtener el token." };

  await updateDoc(doc(db, "users", uid), { fcmTokens: arrayUnion(token) });
  return { ok: true };
}

/** Muestra las notificaciones que llegan con la app abierta. */
export async function listenForeground(cb: (title: string, body: string) => void) {
  if (typeof window === "undefined" || !(await isSupported())) return () => {};
  return onMessage(getMessaging(app), (payload) => {
    cb(payload.notification?.title ?? "Aviso", payload.notification?.body ?? "");
  });
}

/** Pide a la Function sendTestPush que mande una notificación a los dispositivos del usuario. */
export async function sendTestPush() {
  const call = httpsCallable<void, { sent: number; devices: number }>(getFunctions(app, "europe-west1"), "sendTestPush");
  const res = await call();
  return res.data;
}
