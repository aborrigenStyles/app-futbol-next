"use client";

import { useRef, useState } from "react";
import { Upload, X } from "lucide-react";
import { uploadImage } from "@/lib/upload";
import { errorMessage } from "@/lib/utils";
import { Button } from "./ui";

/**
 * Foto oficial del jugador (la de la sesión de fotos de la liga).
 * Sube la imagen a Storage en users/{uid}/photo.jpg y devuelve la URL con onChange.
 * Se guarda en el perfil cuando el formulario que la contiene pulsa "Guardar".
 */
export function PhotoPicker({
  uid,
  value,
  onChange,
}: {
  uid: string;
  value: string;
  onChange: (url: string) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function onFile(file?: File) {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const url = await uploadImage(`users/${uid}/photo.jpg`, file);
      // El parámetro v evita que el navegador muestre la foto anterior en caché.
      onChange(`${url}&v=${Date.now()}`);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div className="flex items-center gap-3">
      <div className="size-20 shrink-0 overflow-hidden rounded-2xl bg-surface-2">
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt="Foto del jugador" className="size-full object-cover" />
        ) : (
          <span className="grid size-full place-items-center text-xs text-muted">Sin foto</span>
        )}
      </div>
      <div className="flex flex-col gap-1.5">
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => onFile(e.target.files?.[0])} />
        <Button type="button" variant="secondary" size="sm" loading={busy} onClick={() => fileRef.current?.click()}>
          <Upload className="size-4" /> {value ? "Cambiar foto" : "Subir foto"}
        </Button>
        {value && (
          <Button type="button" variant="ghost" size="sm" onClick={() => onChange("")}>
            <X className="size-4" /> Quitar
          </Button>
        )}
        {error && <p className="text-xs text-danger">{error}</p>}
      </div>
    </div>
  );
}
