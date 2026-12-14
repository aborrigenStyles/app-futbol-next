"use client";

import { useEffect, useState } from "react";
import { Bell, X } from "lucide-react";
import { listenForeground } from "@/lib/messaging";

/**
 * Con la app abierta, Firebase no muestra la notificación del sistema:
 * la entrega a la página. Este aviso la enseña dentro de la app.
 */
export function PushToast() {
  const [toast, setToast] = useState<{ title: string; body: string } | null>(null);

  useEffect(() => {
    if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
    let unsub: (() => void) | undefined;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    listenForeground((title, body) => {
      setToast({ title, body });
      clearTimeout(timer);
      timer = setTimeout(() => setToast(null), 7000);
    }).then((u) => {
      if (cancelled) u();
      else unsub = u;
    });
    return () => {
      cancelled = true;
      clearTimeout(timer);
      unsub?.();
    };
  }, []);

  if (!toast) return null;
  return (
    <div className="fixed inset-x-3 top-[max(0.75rem,env(safe-area-inset-top))] z-[70] mx-auto max-w-md">
      <div role="status" className="flex gap-3 rounded-2xl border border-accent/40 bg-surface p-4 shadow-2xl shadow-black/60">
        <Bell className="mt-0.5 size-5 shrink-0 text-accent" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{toast.title}</p>
          {toast.body && <p className="mt-0.5 text-sm text-muted">{toast.body}</p>}
        </div>
        <button onClick={() => setToast(null)} aria-label="Cerrar" className="text-muted hover:text-ink">
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}
