import type { ReactNode } from "react";

export function AuthLayout({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="pitch-lines mb-8 rounded-3xl border border-line p-6 text-center">
          <span className="mx-auto mb-3 grid size-14 place-items-center rounded-2xl bg-accent font-display text-2xl font-black text-accent-ink">
            L
          </span>
          <h1 className="font-display text-3xl font-black uppercase tracking-tight">{title}</h1>
          <p className="mt-1 text-sm text-muted">{subtitle}</p>
        </div>
        {children}
      </div>
    </div>
  );
}
