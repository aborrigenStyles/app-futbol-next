"use client";

import { useRef, useState, type FormEvent } from "react";
import { addDoc, collection, deleteDoc, doc, query, serverTimestamp, updateDoc, where } from "firebase/firestore";
import { Pencil, Plus, Tag, Trash2, Upload } from "lucide-react";
import { RequireRole } from "@/components/RequireRole";
import { Badge, Button, Card, EmptyState, ErrorText, Field, Input, Loading, Modal, PageHeader, Select, Textarea } from "@/components/ui";
import { useAuth, useRole } from "@/lib/auth";
import { useStores } from "@/lib/data";
import { db } from "@/lib/firebase";
import { useCollection } from "@/lib/hooks";
import type { Product } from "@/lib/types";
import { uploadImage } from "@/lib/upload";
import { errorMessage, euros } from "@/lib/utils";

function priceAfter(p: Pick<Product, "price" | "discountPct">) {
  return Math.round(p.price * (1 - (p.discountPct || 0) / 100) * 100) / 100;
}

export default function MiTiendaPage() {
  return (
    <RequireRole roles={["store", "admin"]}>
      <MiTienda />
    </RequireRole>
  );
}

function MiTienda() {
  const { profile } = useAuth();
  const { isAdmin } = useRole();
  const { data: stores } = useStores();
  const [adminStore, setAdminStore] = useState("");
  const storeId = isAdmin ? adminStore || stores[0]?.id : profile?.storeId;
  const store = stores.find((s) => s.id === storeId);
  const { data: products, loading } = useCollection<Product>(
    storeId ? query(collection(db, "products"), where("storeId", "==", storeId)) : null,
    `store-products:${storeId}`,
  );
  const [editing, setEditing] = useState<Product | "new" | null>(null);

  if (!storeId) {
    return (
      <EmptyState
        title="Sin tienda asignada"
        text={isAdmin ? "Crea primero una tienda en el panel de administración." : "El administrador de la liga debe vincular tu cuenta a tu tienda."}
      />
    );
  }

  return (
    <div>
      <PageHeader
        title={store?.name ?? "Mi tienda"}
        subtitle="Productos y descuentos para los jugadores"
        action={
          <Button size="sm" onClick={() => setEditing("new")}>
            <Plus className="size-4" /> Producto
          </Button>
        }
      />

      {isAdmin && (
        <div className="mb-4">
          <Select value={storeId} onChange={(e) => setAdminStore(e.target.value)}>
            {stores.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        </div>
      )}

      {loading ? (
        <Loading />
      ) : products.length === 0 ? (
        <EmptyState title="Sin productos" text="Publica tu primer producto con descuento para la liga." />
      ) : (
        <div className="flex flex-col gap-2">
          {products.map((p) => (
            <Card key={p.id} className="flex items-center gap-3 p-3">
              <div className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-surface-2">
                {p.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.imageUrl} alt="" className="size-full object-cover" />
                ) : (
                  <Tag className="size-5 text-muted" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{p.name}</p>
                <p className="text-sm">
                  <span className="font-bold text-accent">{euros(priceAfter(p))}</span>{" "}
                  <span className="text-muted">({euros(p.price)} −{p.discountPct}%)</span>
                </p>
              </div>
              {!p.active && <Badge tone="muted">Oculto</Badge>}
              <Button variant="ghost" size="sm" onClick={() => setEditing(p)} aria-label="Editar">
                <Pencil className="size-4" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => confirm("¿Borrar producto?") && deleteDoc(doc(db, "products", p.id))}
                aria-label="Borrar"
              >
                <Trash2 className="size-4" />
              </Button>
            </Card>
          ))}
        </div>
      )}

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === "new" ? "Nuevo producto" : "Editar producto"}>
        {editing !== null && (
          <ProductForm storeId={storeId} product={editing === "new" ? undefined : editing} onDone={() => setEditing(null)} />
        )}
      </Modal>
    </div>
  );
}

function ProductForm({ storeId, product, onDone }: { storeId: string; product?: Product; onDone: () => void }) {
  const [name, setName] = useState(product?.name ?? "");
  const [description, setDescription] = useState(product?.description ?? "");
  const [price, setPrice] = useState(product?.price ?? 0);
  const [discountPct, setDiscount] = useState(product?.discountPct ?? 10);
  const [couponCode, setCoupon] = useState(product?.couponCode ?? "");
  const [link, setLink] = useState(product?.link ?? "");
  const [active, setActive] = useState(product?.active ?? true);
  const [imageUrl, setImageUrl] = useState(product?.imageUrl ?? "");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  async function onImage(file?: File) {
    if (!file) return;
    setUploading(true);
    try {
      setImageUrl(await uploadImage(`stores/${storeId}/${Date.now()}-${file.name.replace(/\s+/g, "-")}`, file));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setUploading(false);
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const data = {
      storeId,
      name: name.trim(),
      description: description.trim() || null,
      price: Number(price),
      discountPct: Math.min(90, Math.max(0, Number(discountPct))),
      couponCode: couponCode.trim().toUpperCase() || null,
      link: link.trim() || null,
      imageUrl: imageUrl || null,
      active,
    };
    try {
      if (product) await updateDoc(doc(db, "products", product.id), data);
      else await addDoc(collection(db, "products"), { ...data, createdAt: serverTimestamp() });
      onDone();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <div className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-xl bg-surface-2">
          {imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={imageUrl} alt="" className="size-full object-cover" />
          ) : (
            <Tag className="size-6 text-muted" />
          )}
        </div>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => onImage(e.target.files?.[0])} />
        <Button type="button" variant="secondary" onClick={() => fileRef.current?.click()} loading={uploading}>
          <Upload className="size-4" /> Imagen
        </Button>
      </div>
      <Field label="Nombre">
        <Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Botas de fútbol FG" />
      </Field>
      <Field label="Descripción">
        <Textarea value={description} onChange={(e) => setDescription(e.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Precio (€)">
          <Input type="number" min={0} step={0.01} required value={price} onChange={(e) => setPrice(Number(e.target.value))} />
        </Field>
        <Field label="Descuento liga (%)">
          <Input type="number" min={0} max={90} value={discountPct} onChange={(e) => setDiscount(Number(e.target.value))} />
        </Field>
      </div>
      <p className="text-sm text-muted">
        Precio final: <span className="font-bold text-accent">{euros(priceAfter({ price: Number(price), discountPct: Number(discountPct) }))}</span>
      </p>
      <Field label="Código de descuento (opcional)">
        <Input value={couponCode} onChange={(e) => setCoupon(e.target.value)} placeholder="LIGA10" className="uppercase" />
      </Field>
      <Field label="Enlace al producto (opcional)">
        <Input type="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://…" />
      </Field>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="size-4 accent-[var(--color-accent)]" />
        Visible en el mercado
      </label>
      <ErrorText>{error}</ErrorText>
      <Button type="submit" size="lg" loading={busy}>
        Guardar
      </Button>
    </form>
  );
}
