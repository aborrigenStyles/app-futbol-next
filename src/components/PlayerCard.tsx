import { countryName, flagUrl } from "@/lib/countries";
import type { Team, UserProfile } from "@/lib/types";
import { cardTier, cn, overall, RATING_KEYS, DEFAULT_RATINGS } from "@/lib/utils";

const TIER_STYLE = {
  oro: "from-[#f6e29a] via-gold to-[#9c7a2a] text-[#2a1f05]",
  plata: "from-[#f1f5f8] via-silver to-[#7d8a94] text-[#151a1e]",
  bronce: "from-[#f0c09a] via-bronze to-[#7a4a28] text-[#24140a]",
} as const;

/**
 * Carta de jugador con diseño propio (no usa marcas ni diseños de videojuegos).
 * La animación de entrada es la base del "avatar animado".
 */
export function PlayerCard({
  player,
  team,
  size = "md",
  animate = true,
}: {
  player: UserProfile;
  team?: Team | null;
  size?: "sm" | "md" | "lg";
  animate?: boolean;
}) {
  const ratings = player.ratings ?? DEFAULT_RATINGS;
  const ovr = overall(ratings);
  const tier = cardTier(ovr);
  const initials = player.name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-[28px] bg-gradient-to-br p-[3px] shadow-2xl shadow-black/50",
        TIER_STYLE[tier],
        animate && "animate-card-in",
        size === "sm" && "w-40",
        size === "md" && "w-60",
        size === "lg" && "w-72",
      )}
    >
      <div className={cn("relative overflow-hidden rounded-[25px] bg-gradient-to-br", TIER_STYLE[tier])}>
        {/* brillo */}
        <span className="pointer-events-none absolute inset-y-0 left-0 w-1/3 animate-shine bg-white/30 blur-md" />

        <div className={cn("relative flex items-start justify-between", size === "sm" ? "px-3 pt-3" : "px-5 pt-5")}>
          <div className="leading-none">
            <p className={cn("font-display font-black", size === "sm" ? "text-3xl" : "text-5xl")}>{ovr}</p>
            <p className={cn("mt-1 font-display font-bold", size === "sm" ? "text-sm" : "text-lg")}>
              {player.position ?? "—"}
            </p>
            <div className={cn("my-1.5 h-px bg-current opacity-30", size === "sm" ? "w-6" : "w-9")} />
            {player.nationality && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={flagUrl(player.nationality, 80)}
                alt={countryName(player.nationality)}
                title={countryName(player.nationality)}
                className={cn("rounded-[3px] object-cover shadow-sm", size === "sm" ? "h-4 w-6" : "h-6 w-9")}
              />
            )}
            {team?.crestUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={team.crestUrl} alt={team.name} className={cn("mt-1.5 rounded-md object-cover", size === "sm" ? "size-6" : "size-9")} />
            ) : (
              <p className="mt-2 max-w-16 text-[10px] font-bold uppercase leading-tight opacity-70">{team?.name}</p>
            )}
          </div>
          <div
            className={cn(
              "overflow-hidden rounded-2xl bg-black/15",
              // Marco vertical (4:5) para que quepan cabeza y hombros sin recortar la cara.
              size === "sm" ? "h-24 w-20" : size === "md" ? "h-40 w-32" : "h-48 w-40",
            )}
          >
            {player.photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={player.photoUrl} alt={player.name} className="size-full object-cover object-[50%_20%]" />
            ) : (
              <span className="grid size-full place-items-center font-display text-4xl font-black opacity-40">{initials}</span>
            )}
          </div>
        </div>

        <div className={cn("relative text-center", size === "sm" ? "px-3 pt-2" : "px-5 pt-3")}>
          <p className={cn("truncate font-display font-black uppercase tracking-tight", size === "sm" ? "text-base" : "text-2xl")}>
            {player.name.split(" ").slice(-1)[0]}
          </p>
          <div className="mx-auto my-2 h-px w-3/4 bg-current opacity-25" />
        </div>

        <div className={cn("relative grid grid-cols-2 gap-x-4 gap-y-1", size === "sm" ? "px-3 pb-3 text-xs" : "px-6 pb-5 text-sm")}>
          {RATING_KEYS.map(({ key, label }) => (
            <div key={key} className="flex items-baseline justify-between">
              <span className="font-semibold opacity-70">{label}</span>
              <span className="font-display font-black">{ratings[key]}</span>
            </div>
          ))}
        </div>

        {player.number != null && (
          <span
            className={cn(
              "absolute bottom-2 right-3 font-display font-black opacity-15",
              size === "sm" ? "text-4xl" : "text-7xl",
            )}
          >
            {player.number}
          </span>
        )}
      </div>
    </div>
  );
}
