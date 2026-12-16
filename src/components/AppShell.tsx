"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import {
  CalendarDays,
  ChartColumn,
  Clapperboard,
  House,
  IdCard,
  MessageSquare,
  Shield,
  ShoppingBag,
  Store,
  Trophy,
  User,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { PushToast } from "./PushToast";
import { useTeam } from "@/lib/data";
import type { Role } from "@/lib/types";
import { cn } from "@/lib/utils";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  roles: Role[];
  /** Aparece en la barra inferior del móvil. */
  primary?: Role[];
}

export const NAV: NavItem[] = [
  { href: "/inicio", label: "Inicio", icon: House, roles: ["player", "coach", "director", "admin"], primary: ["player", "coach", "director"] },
  { href: "/admin", label: "Admin", icon: Shield, roles: ["admin"], primary: ["admin"] },
  { href: "/admin", label: "Mi equipo", icon: Shield, roles: ["director"], primary: ["director"] },
  { href: "/calendario", label: "Calendario", icon: CalendarDays, roles: ["player", "coach", "director", "admin"], primary: ["player", "coach", "director", "admin"] },
  { href: "/mi-carta", label: "Mi carta", icon: IdCard, roles: ["player"], primary: ["player"] },
  { href: "/plantilla", label: "Plantilla", icon: Users, roles: ["coach", "director", "admin"], primary: ["coach", "director"] },
  { href: "/estadisticas", label: "Estadísticas", icon: ChartColumn, roles: ["player", "coach", "director", "admin"] },
  { href: "/jugadas", label: "Jugadas", icon: Clapperboard, roles: ["player", "coach", "director", "admin"] },
  { href: "/mensajes", label: "Mensajes", icon: MessageSquare, roles: ["player", "coach", "director", "admin"], primary: ["coach"] },
  { href: "/torneos", label: "Torneos", icon: Trophy, roles: ["player", "coach", "director", "admin", "store"], primary: ["player", "admin"] },
  { href: "/mercado", label: "Mercado", icon: ShoppingBag, roles: ["player", "coach", "director", "admin", "store"], primary: ["admin", "store"] },
  { href: "/mercado/mi-tienda", label: "Mi tienda", icon: Store, roles: ["store", "admin"], primary: ["store"] },
  { href: "/perfil", label: "Perfil", icon: User, roles: ["player", "coach", "director", "admin", "store"], primary: ["player", "coach", "director", "admin", "store"] },
];

export function navFor(role: Role) {
  return NAV.filter((n) => n.roles.includes(role));
}

function isActive(pathname: string, href: string) {
  if (href === "/mercado") return pathname === "/mercado";
  return pathname === href || pathname.startsWith(href + "/");
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { profile } = useAuth();
  const { data: team } = useTeam(profile?.teamId);
  if (!profile) return <main className="mx-auto w-full max-w-3xl px-4 pt-6 pb-10">{children}</main>;

  const items = navFor(profile.role);
  const primary = items.filter((n) => n.primary?.includes(profile.role)).slice(0, 5);

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[240px_1fr]">
      <PushToast />
      {/* Barra lateral (escritorio) */}
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-surface/60 p-4 md:flex">
        <Link href="/" className="mb-6 flex items-center gap-3 px-2">
          {team?.crestUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={team.crestUrl} alt="" className="size-9 rounded-lg object-cover" />
          ) : (
            <span className="grid size-9 place-items-center rounded-lg bg-accent font-display font-black text-accent-ink">L</span>
          )}
          <div className="leading-tight">
            <p className="font-display text-lg font-black uppercase">{team?.name ?? "La Liga"}</p>
            <p className="text-xs text-muted">{profile.name}</p>
          </div>
        </Link>
        <nav className="flex flex-col gap-1">
          {items.map((item) => {
            const Icon = item.icon;
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href + item.label}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition",
                  active ? "bg-accent text-accent-ink" : "text-muted hover:bg-surface-2 hover:text-ink",
                )}
              >
                <Icon className="size-4.5" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </aside>

      <main className="mx-auto w-full max-w-3xl px-4 pt-6 pb-28 md:pb-10">{children}</main>

      {/* Barra inferior (móvil) */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        <div className="mx-auto flex max-w-md justify-around">
          {primary.map((item) => {
            const Icon = item.icon;
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href + item.label}
                href={item.href}
                className={cn(
                  "flex flex-1 flex-col items-center gap-1 py-2.5 text-[11px] font-medium",
                  active ? "text-accent" : "text-muted",
                )}
              >
                <Icon className="size-5" />
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
