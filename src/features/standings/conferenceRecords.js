import { hasSeasonGameResult } from "../../domain/games/gameResults";

export function computeStandingsForConf(confId, { teamsById, gamesForSeason, teamLogoFor }) {
  const confTeamIds = new Set(
    Array.from(teamsById.values())
      .filter((t) => String(t.cgid) === String(confId))
      .map((t) => t.id)
  );

  const rec = new Map();
  for (const id of confTeamIds) {
    rec.set(id, {
      id,
      OverallW: 0,
      OverallL: 0,
      OverallT: 0,

      ConfW: 0,
      ConfL: 0,
      ConfT: 0,

      PF: 0,
      PA: 0,
    });
  }

  for (const g of gamesForSeason) {
    const homeId = String(g.homeTgid ?? "");
    const awayId = String(g.awayTgid ?? "");

    if (!hasSeasonGameResult(g)) continue;

    const hs = Number(g.homeScore);
    const as = Number(g.awayScore);
    if (!Number.isFinite(hs) || !Number.isFinite(as)) continue;

    const homeIn = confTeamIds.has(homeId);
    const awayIn = confTeamIds.has(awayId);

    // Overall updates for teams in this conference
    if (homeIn) {
      const home = rec.get(homeId);
      home.PF += hs;
      home.PA += as;

      if (hs > as) home.OverallW += 1;
      else if (hs < as) home.OverallL += 1;
      else home.OverallT += 1;
    }

    if (awayIn) {
      const away = rec.get(awayId);
      away.PF += as;
      away.PA += hs;

      if (as > hs) away.OverallW += 1;
      else if (as < hs) away.OverallL += 1;
      else away.OverallT += 1;
    }

    // Conf updates only if both teams are in this conference
    if (homeIn && awayIn) {
      const home = rec.get(homeId);
      const away = rec.get(awayId);

      if (hs > as) {
        home.ConfW += 1;
        away.ConfL += 1;
      } else if (hs < as) {
        away.ConfW += 1;
        home.ConfL += 1;
      } else {
        home.ConfT += 1;
        away.ConfT += 1;
      }
    }
  }

  const rows = Array.from(rec.values()).map((r) => {
    const t = teamsById.get(r.id);
    const name = t ? `${t.name}${t.mascot ? " " + t.mascot : ""}` : r.id;

    const confGp = r.ConfW + r.ConfL + r.ConfT;
    const confPct = confGp ? (r.ConfW + 0.5 * r.ConfT) / confGp : 0;

    return {
      ...r,
      name,
      logoUrl: teamLogoFor(r.id),
      ConfGP: confGp,
      ConfPCT: confPct,
      Diff: r.PF - r.PA,
    };
  });

  rows.sort((a, b) => {
    if (b.ConfPCT !== a.ConfPCT) return b.ConfPCT - a.ConfPCT;
    if (b.ConfW !== a.ConfW) return b.ConfW - a.ConfW;
    if (b.Diff !== a.Diff) return b.Diff - a.Diff;
    return a.name.localeCompare(b.name);
  });

  return rows;
}
