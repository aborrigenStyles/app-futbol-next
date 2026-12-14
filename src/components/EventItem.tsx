import Link from "next/link";
import { ChevronRight, Dumbbell, MapPin, Swords } from "lucide-react";
import { eventTitle } from "@/lib/data";
import type { TeamEvent } from "@/lib/types";
import { cn, formatDate, formatTime } from "@/lib/utils";
import { Badge } from "./ui";

export function EventItem({ event }: { event: TeamEvent }) {
  const isMatch = event.type === "match";
  const Icon = isMatch ? Swords : Dumbbell;
  return (
    <Link
      href={`/eventos/${event.id}`}
      className={cn(
        "flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 transition hover:border-accent/50",
        event.status === "cancelled" && "opacity-60",
      )}
    >
      <div
        className={cn(
          "grid size-12 shrink-0 place-items-center rounded-xl",
          isMatch ? "bg-accent text-accent-ink" : "bg-surface-2 text-accent",
        )}
      >
        <Icon className="size-5" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate font-semibold">{eventTitle(event)}</p>
          {event.status === "cancelled" && <Badge tone="danger">Cancelado</Badge>}
          {event.result && (
            <Badge tone="accent">
              {event.result.for}-{event.result.against}
            </Badge>
          )}
        </div>
        <p className="text-sm capitalize text-muted">
          {formatDate(event.startsAt)} · {formatTime(event.startsAt)}
        </p>
        <p className="flex items-center gap-1 truncate text-xs text-muted">
          <MapPin className="size-3" />
          {event.location}
        </p>
      </div>
      <ChevronRight className="size-5 text-muted" />
    </Link>
  );
}
