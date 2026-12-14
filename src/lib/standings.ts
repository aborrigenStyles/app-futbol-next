import type { TournamentMatch } from "./types";

export interface StandingRow {
  teamId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  gd: number;
  points: number;
  form: ("W" | "D" | "L")[];
}

/** Clasificación: 3 puntos victoria, 1 empate. Desempate: diferencia de goles y goles a favor. */
export function computeStandings(teamIds: string[], matches: TournamentMatch[]): StandingRow[] {
  const rows = new Map<string, StandingRow>(
    teamIds.map((id) => [id, { teamId: id, played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, gd: 0, points: 0, form: [] }]),
  );
  const played = matches
    .filter((m) => m.played && m.homeGoals != null && m.awayGoals != null)
    .sort((a, b) => a.date.toMillis() - b.date.toMillis());

  for (const m of played) {
    const home = rows.get(m.homeTeamId);
    const away = rows.get(m.awayTeamId);
    if (!home || !away) continue;
    const hg = m.homeGoals!;
    const ag = m.awayGoals!;
    home.played++;
    away.played++;
    home.gf += hg;
    home.ga += ag;
    away.gf += ag;
    away.ga += hg;
    if (hg > ag) {
      home.won++;
      away.lost++;
      home.points += 3;
      home.form.push("W");
      away.form.push("L");
    } else if (hg < ag) {
      away.won++;
      home.lost++;
      away.points += 3;
      away.form.push("W");
      home.form.push("L");
    } else {
      home.drawn++;
      away.drawn++;
      home.points++;
      away.points++;
      home.form.push("D");
      away.form.push("D");
    }
  }

  return [...rows.values()]
    .map((r) => ({ ...r, gd: r.gf - r.ga, form: r.form.slice(-5) }))
    .sort((a, b) => b.points - a.points || b.gd - a.gd || b.gf - a.gf);
}
