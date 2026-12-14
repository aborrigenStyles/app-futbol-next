import type { StatTotals } from "@/lib/utils";

export function StatTiles({ totals }: { totals: StatTotals }) {
  const items = [
    { label: "Partidos", value: totals.matches },
    { label: "Goles", value: totals.goals },
    { label: "Asistencias", value: totals.assists },
    { label: "Tiros a puerta", value: totals.shotsOnTarget },
    { label: "Minutos", value: totals.minutes },
    { label: "Nota media", value: totals.avgRating ?? "–" },
  ];
  return (
    <div className="grid grid-cols-3 gap-2">
      {items.map((i) => (
        <div key={i.label} className="rounded-2xl border border-line bg-surface p-3 text-center">
          <p className="font-display text-3xl font-black text-accent">{i.value}</p>
          <p className="text-[11px] text-muted">{i.label}</p>
        </div>
      ))}
    </div>
  );
}

/** Hueco reservado para los datos de la cámara (Plan Pro). */
export function CameraStatsPlaceholder() {
  return (
    <div className="rounded-2xl border border-dashed border-line p-4">
      <p className="text-xs font-bold uppercase tracking-wider text-muted">Plan Pro · análisis por cámara</p>
      <div className="mt-3 grid grid-cols-3 gap-2 opacity-50">
        {["Km recorridos", "Mapa de calor", "Velocidad máx."].map((l) => (
          <div key={l} className="rounded-xl bg-surface-2 p-3 text-center">
            <p className="font-display text-2xl font-black">—</p>
            <p className="text-[11px] text-muted">{l}</p>
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted">Se activará cuando la liga conecte el proveedor de cámara.</p>
    </div>
  );
}
