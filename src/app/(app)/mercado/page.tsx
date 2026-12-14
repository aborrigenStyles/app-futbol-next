"use client";

import { useState } from "react";
import { collection, query, where } from "firebase/firestore";
import { Copy, ExternalLink, Tag } from "lucide-react";
import { Badge, Button, EmptyState, Loading, Modal, PageHeader } from "@/components/ui";
import { useStores } from "@/lib/data";
import { db } from "@/lib/firebase";
import { useCollection } from "@/lib/hooks";
import type { Product } from "@/lib/types";
import { cn, euros } from "@/lib/utils";

function finalPrice(p: Pick<Product, "price" | "discountPct">) {
  return Math.round(p.price * (1 - (p.discountPct || 0) / 100) * 100) / 100;
}

export default function MercadoPage() {
  const { data: products, loading } = useCollection<Product>(
    query(collection(db, "products"), where("active", "==", true)),
    "products-active",
  );
  const { data: stores } = useStores();
  const [store, setStore] = useState("");
  const [selected, setSelected] = useState<Product | null>(null);
  const [copied, setCopied] = useState(false);

  const list = products
    .filter((p) => !store || p.storeId === store)
    .sort((a, b) => b.discountPct - a.discountPct);
  const storeName = (id: string) => stores.find((s) => s.id === id)?.name ?? "Tienda";

  return (
    <div>
      <PageHeader title="Mercado" subtitle="Descuentos exclusivos para jugadores de la liga" />

      {stores.length > 1 && (
        <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {[{ id: "", name: "Todas" }, ...stores].map((s) => (
            <button
              key={s.id}
              onClick={() => setStore(s.id)}
              className={cn(
                "shrink-0 rounded-full border px-4 py-1.5 text-sm font-semibold",
                store === s.id ? "border-accent bg-accent text-accent-ink" : "border-line text-muted",
              )}
            >
              {s.name}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <Loading />
      ) : list.length === 0 ? (
        <EmptyState title="Pronto habrá ofertas" text="Estamos cerrando acuerdos con tiendas de material deportivo." />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {list.map((p) => (
            <button
              key={p.id}
              onClick={() => {
                setSelected(p);
                setCopied(false);
              }}
              className="overflow-hidden rounded-2xl border border-line bg-surface text-left transition hover:border-accent/50"
            >
              <div className="relative aspect-square bg-surface-2">
                {p.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.imageUrl} alt={p.name} className="size-full object-cover" />
                ) : (
                  <Tag className="absolute inset-0 m-auto size-10 text-muted" />
                )}
                {p.discountPct > 0 && (
                  <span className="absolute left-2 top-2 rounded-lg bg-accent px-2 py-0.5 font-display text-sm font-black text-accent-ink">
                    -{p.discountPct}%
                  </span>
                )}
              </div>
              <div className="p-3">
                <p className="text-[11px] text-muted">{storeName(p.storeId)}</p>
                <p className="line-clamp-2 text-sm font-semibold">{p.name}</p>
                <p className="mt-1 flex items-baseline gap-2">
                  <span className="font-display text-lg font-black text-accent">{euros(finalPrice(p))}</span>
                  {p.discountPct > 0 && <span className="text-xs text-muted line-through">{euros(p.price)}</span>}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}

      <Modal open={!!selected} onClose={() => setSelected(null)} title={selected?.name ?? ""}>
        {selected && (
          <div className="flex flex-col gap-4">
            {selected.imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={selected.imageUrl} alt="" className="max-h-64 w-full rounded-2xl object-cover" />
            )}
            <div className="flex items-center gap-2">
              <Badge>{storeName(selected.storeId)}</Badge>
              {selected.discountPct > 0 && <Badge tone="accent">-{selected.discountPct}% para la liga</Badge>}
            </div>
            {selected.description && <p className="text-sm text-muted">{selected.description}</p>}
            <p className="flex items-baseline gap-2">
              <span className="font-display text-3xl font-black text-accent">{euros(finalPrice(selected))}</span>
              {selected.discountPct > 0 && <span className="text-muted line-through">{euros(selected.price)}</span>}
            </p>
            {selected.couponCode && (
              <div className="flex items-center justify-between rounded-xl border border-dashed border-accent/50 p-3">
                <div>
                  <p className="text-xs text-muted">Código de descuento</p>
                  <p className="font-display text-xl font-black tracking-widest">{selected.couponCode}</p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={async () => {
                    await navigator.clipboard.writeText(selected.couponCode!);
                    setCopied(true);
                  }}
                >
                  <Copy className="size-4" /> {copied ? "¡Copiado!" : "Copiar"}
                </Button>
              </div>
            )}
            {selected.link && (
              <a href={selected.link} target="_blank" rel="noreferrer">
                <Button size="lg" className="w-full">
                  <ExternalLink className="size-4" /> Ir a la tienda
                </Button>
              </a>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
