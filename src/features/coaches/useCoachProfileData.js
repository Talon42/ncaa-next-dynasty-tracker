import { TEAM_LOGO_FALLBACK } from "../../components/football/teamLogoFallback";
import { useEffect, useState } from "react";
import { getOrCreateCoachQuote } from "../../services/coachQuotes";
import { db, getActiveDynastyId } from "../../database/db";
import { loadPostseasonLogoMap, loadTeamLogos } from "../../services/logoService";
import { buildTeamSeasonWinLossMap, computeCoachCareerRecord } from "../../domain/coaches/coachRecords";
import { identifyBowlGames, isSeniorBowlTeam } from "../../domain/games/gameResults";
import { coachContract } from "../../domain/coaches/coachContract";
import { createPostseasonLogoResolver } from "../../domain/games/postseasonMeta";

const COACH_AGE_OFFSET = 23;

export default function useCoachProfileData(coachId) {
  const [dynastyId, setDynastyId] = useState(null);
  const [postseasonLogoMap, setPostseasonLogoMap] = useState(new Map());
  const [header, setHeader] = useState({
    name: "",
    teamName: "",
    teamLogo: TEAM_LOGO_FALLBACK,
    prestige: null,
  });
  const [seasonRows, setSeasonRows] = useState([]);
  const [trophyWins, setTrophyWins] = useState([]);
  const [tendencyScale, setTendencyScale] = useState({ offMax: 80, defMax: 80 });
  const [coachStats, setCoachStats] = useState({
    coachAge: null,
    careerWins: null,
    careerLosses: null,
    postseasonWins: null,
    postseasonLosses: null,
    runPassTendency: null,
    defenseRunPassTendency: null,
    playbookId: null,
    baseDefenseId: null,
    offenseTypeId: null,
    top25Wins: null,
    top25Losses: null,
    winningSeasons: null,
    conferenceTitles: null,
    nationalTitles: null,
  });
  const [coachApproval, setCoachApproval] = useState(null);
  const [teamStats, setTeamStats] = useState({
    yearsWithTeam: null,
    teamWins: null,
    teamLosses: null,
    postseasonWins: null,
    postseasonLosses: null,
  });
  const [coachQuote, setCoachQuote] = useState("");

  useEffect(() => {
    (async () => {
      const id = await getActiveDynastyId();
      setDynastyId(id);
    })();
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      const map = await loadPostseasonLogoMap();
      if (!alive) return;
      setPostseasonLogoMap(map);
    })();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!dynastyId || !coachId) {
      setHeader({ name: "", teamName: "", teamLogo: TEAM_LOGO_FALLBACK, prestige: null });
      setSeasonRows([]);
      setTrophyWins([]);
      setTendencyScale({ offMax: 80, defMax: 80 });
      setCoachStats({
        coachAge: null,
        careerWins: null,
        careerLosses: null,
        postseasonWins: null,
        postseasonLosses: null,
        runPassTendency: null,
        defenseRunPassTendency: null,
        top25Wins: null,
        top25Losses: null,
        winningSeasons: null,
        conferenceTitles: null,
        nationalTitles: null,
      });
      setCoachApproval(null);
      setTeamStats({
        yearsWithTeam: null,
        teamWins: null,
        teamLosses: null,
        postseasonWins: null,
        postseasonLosses: null,
      });
      setCoachQuote("");
      return;
    }

    (async () => {
      const coachRows = await db.coaches
        .where("[dynastyId+ccid]")
        .equals([dynastyId, coachId])
        .toArray();
      const sorted = coachRows
        .filter((row) => !isSeniorBowlTeam(row.tgid))
        .sort((a, b) => Number(b.seasonYear) - Number(a.seasonYear));

      if (!sorted.length) {
        setHeader({ name: "", teamName: "", teamLogo: TEAM_LOGO_FALLBACK, prestige: null });
        setSeasonRows([]);
        setTrophyWins([]);
        setTendencyScale({ offMax: 80, defMax: 80 });
        setCoachStats({
          coachAge: null,
          careerWins: null,
          careerLosses: null,
          postseasonWins: null,
          postseasonLosses: null,
          runPassTendency: null,
          defenseRunPassTendency: null,
          top25Wins: null,
          top25Losses: null,
          winningSeasons: null,
          conferenceTitles: null,
        nationalTitles: null,
      });
      setCoachApproval(null);
      setTeamStats({
        yearsWithTeam: null,
        teamWins: null,
        teamLosses: null,
          postseasonWins: null,
          postseasonLosses: null,
        });
        return;
      }

      const [teamSeasons, teamLogoRows, overrideRows, bowlRows, savedGames] = await Promise.all([
        db.teamSeasons.where({ dynastyId }).toArray(),
        loadTeamLogos(dynastyId),
        db.logoOverrides.where({ dynastyId }).toArray(),
        db.bowlGames.where({ dynastyId }).toArray(),
        db.games.where({ dynastyId }).toArray(),
      ]);

      const games = identifyBowlGames(savedGames, bowlRows);
      const teamSeasonWinLossByKey = buildTeamSeasonWinLossMap(games);
      const baseRow = await db.coachCareerBases.get([dynastyId, coachId]);
      const fallbackBaseSeasonYear = await (async () => {
        const anyBase = await db.coachCareerBases.where({ dynastyId }).first();
        const yrFromBase = Number(anyBase?.baseSeasonYear);
        if (Number.isFinite(yrFromBase)) return yrFromBase;

        const all = await db.coaches.where({ dynastyId }).toArray();
        const years = all.map((r) => Number(r.seasonYear)).filter((n) => Number.isFinite(n));
        return years.length
          ? Math.min(...years)
          : Number(sorted[sorted.length - 1]?.seasonYear ?? seasonYear);
      })();

      const dynastyLatestYear = (() => {
        const years = teamSeasons.map((r) => Number(r.seasonYear)).filter((n) => Number.isFinite(n));
        return years.length ? Math.max(...years) : null;
      })();
      if (dynastyLatestYear != null) {
        const latestSeasonCoachRows = await db.coaches
          .where("[dynastyId+seasonYear]")
          .equals([dynastyId, dynastyLatestYear])
          .toArray();

        const eligible = latestSeasonCoachRows.filter((r) => String(r.tgid ?? "") !== "511" && !isSeniorBowlTeam(r.tgid));

        const clamp2080 = (n) => Math.min(80, Math.max(20, n));
        const offMaxRaw = Math.max(
          20,
          ...eligible
            .map((r) => Number(r.runPassTendency))
            .filter((n) => Number.isFinite(n))
            .map(clamp2080)
        );
        const defMaxRaw = Math.max(
          20,
          ...eligible
            .map((r) => Number(r.defenseRunPassTendency))
            .filter((n) => Number.isFinite(n))
            .map(clamp2080)
        );

        setTendencyScale({
          offMax: Number.isFinite(offMaxRaw) ? offMaxRaw : 80,
          defMax: Number.isFinite(defMaxRaw) ? defMaxRaw : 80,
        });
      } else {
        setTendencyScale({ offMax: 80, defMax: 80 });
      }

      const baseLogoByTgid = new Map(teamLogoRows.map((r) => [String(r.tgid), r.url]));
      const overrideByTgid = new Map(overrideRows.map((r) => [String(r.tgid), r.url]));
      const logoFor = (id) =>
        overrideByTgid.get(String(id)) || baseLogoByTgid.get(String(id)) || TEAM_LOGO_FALLBACK;

      const teamNameBySeasonTgid = new Map(
        teamSeasons.map((t) => {
          const name = `${String(t.tdna ?? "").trim()} ${String(t.tmna ?? "").trim()}`.trim();
          return [`${t.seasonYear}|${t.tgid}`, name || `TGID ${t.tgid}`];
        })
      );
      const teamRankBySeasonTgid = new Map(
        teamSeasons.map((t) => [`${t.seasonYear}|${t.tgid}`, Number(t.tcrk)])
      );
      const confBySeasonTgid = new Map(
        teamSeasons.map((t) => [`${t.seasonYear}|${t.tgid}`, String(t.cgid ?? "")])
      );

      const postseasonLogoFor = createPostseasonLogoResolver(postseasonLogoMap);

      const seasonTgidByYear = new Map(
        sorted.map((r) => [Number(r.seasonYear), String(r.tgid)])
      );

      const postseasonByYear = new Map();
      for (const g of games) {
        if (g.isExhibition) continue;
        const seasonYear = Number(g.seasonYear);
        const coachTgid = seasonTgidByYear.get(seasonYear);
        if (!coachTgid) continue;

        const isHome = String(g.homeTgid);
        const isAway = String(g.awayTgid);
        if (coachTgid !== isHome && coachTgid !== isAway) continue;

        const bowlNameRaw = g.bowlName;
        if (!bowlNameRaw) continue;
        const bowlName = /^nat championship$/i.test(bowlNameRaw)
          ? "CFP - National Championship"
          : bowlNameRaw;
        const isNationalChampionship = /national championship/i.test(bowlName);
        const bowlLogoUrl = bowlName
          ? postseasonLogoFor(/national championship/i.test(bowlName) ? "Nat Trophy" : bowlName)
          : "";

        const hasScore = g.homeScore != null && g.awayScore != null;
        let outcome = "";
        if (hasScore) {
          const teamScore = coachTgid === isHome ? g.homeScore : g.awayScore;
          const oppScore = coachTgid === isHome ? g.awayScore : g.homeScore;
          if (teamScore > oppScore) outcome = "W";
          else if (teamScore < oppScore) outcome = "L";
        }

        const list = postseasonByYear.get(seasonYear) || [];
        list.push({ bowlName, bowlLogoUrl, outcome, week: Number(g.week), isNationalChampionship });
        postseasonByYear.set(seasonYear, list);
      }

      const wins = [];
      for (const [seasonYear, list] of postseasonByYear.entries()) {
        for (const p of list) {
          if (p.outcome !== "W") continue;
          wins.push({
            seasonYear,
            week: Number(p.week),
            bowlName: p.bowlName,
            bowlLogoUrl: p.bowlLogoUrl,
            isNationalChampionship: Boolean(p.isNationalChampionship),
          });
        }
      }
      wins.sort((a, b) => {
        const yd = Number(a.seasonYear) - Number(b.seasonYear);
        if (yd !== 0) return yd;
        return Number(a.week) - Number(b.week);
      });
      setTrophyWins(wins);

      const confRecordByKey = new Map();
      for (const g of games) {
        const seasonYear = Number(g.seasonYear);
        const homeKey = `${seasonYear}|${g.homeTgid}`;
        const awayKey = `${seasonYear}|${g.awayTgid}`;
        const homeConf = confBySeasonTgid.get(homeKey) || "";
        const awayConf = confBySeasonTgid.get(awayKey) || "";
        if (!homeConf || homeConf !== awayConf) continue;

        const hs = g.homeScore;
        const as = g.awayScore;
        if (hs == null || as == null) continue;

        const homeRec = confRecordByKey.get(homeKey) || { w: 0, l: 0, t: 0 };
        const awayRec = confRecordByKey.get(awayKey) || { w: 0, l: 0, t: 0 };

        if (Number(hs) > Number(as)) {
          homeRec.w += 1;
          awayRec.l += 1;
        } else if (Number(hs) < Number(as)) {
          homeRec.l += 1;
          awayRec.w += 1;
        } else {
          homeRec.t += 1;
          awayRec.t += 1;
        }

        confRecordByKey.set(homeKey, homeRec);
        confRecordByKey.set(awayKey, awayRec);
      }

      const latest = sorted[0];
      const latestTgid = String(latest.tgid ?? "");
      const latestTeamName =
        teamNameBySeasonTgid.get(`${latest.seasonYear}|${latest.tgid}`) || `TGID ${latestTgid}`;

      setHeader({
        name: `${String(latest.firstName ?? "").trim()} ${String(latest.lastName ?? "").trim()}`.trim(),
        teamName: latestTeamName,
        teamLogo: logoFor(latestTgid),
        prestige: latest.hcPrestige,
        contract: coachContract(latest),
      });

      const career = computeCoachCareerRecord({
        coachSeasons: sorted.map((r) => ({ seasonYear: r.seasonYear, tgid: String(r.tgid ?? "") })),
        teamSeasonWinLossByKey,
        baseSeasonYear: baseRow?.baseSeasonYear ?? fallbackBaseSeasonYear,
        baseWins: baseRow?.baseWins ?? 0,
        baseLosses: baseRow?.baseLosses ?? 0,
        asOfSeasonYear: latest.seasonYear,
      });

      const latestWinningSeasons = Number.isFinite(Number(latest.winningSeasons))
        ? Number(latest.winningSeasons)
        : null;
      const latestTop25Wins = Number.isFinite(Number(latest.top25Wins)) ? Number(latest.top25Wins) : null;
      const latestTop25Losses = Number.isFinite(Number(latest.top25Losses)) ? Number(latest.top25Losses) : null;
      const latestRunPassTendency = Number.isFinite(Number(latest.runPassTendency))
        ? Number(latest.runPassTendency)
        : null;
      const latestCycd = Number.isFinite(Number(latest.cycd)) ? Number(latest.cycd) : null;
      const latestDefenseRunPassTendency = Number.isFinite(Number(latest.defenseRunPassTendency))
        ? Number(latest.defenseRunPassTendency)
        : null;
      const latestPlaybookId = Number.isFinite(Number(latest.playbookId))
        ? Number(latest.playbookId)
        : null;
      const latestBaseDefenseId = Number.isFinite(Number(latest.baseDefenseId))
        ? Number(latest.baseDefenseId)
        : null;
      const latestOffenseTypeId = Number.isFinite(Number(latest.offenseTypeId))
        ? Number(latest.offenseTypeId)
        : null;

      const latestPostseasonWins = Number.isFinite(Number(latest.bowlWins))
        ? Number(latest.bowlWins)
        : null;
      const latestPostseasonLosses = Number.isFinite(Number(latest.bowlLosses))
        ? Number(latest.bowlLosses)
        : null;
      const latestApproval = Number.isFinite(Number(latest.approval))
        ? Number(latest.approval)
        : null;

      const conferenceTitleSeasons = new Set();
      const nationalTitleSeasons = new Set();
      for (const [year, list] of postseasonByYear.entries()) {
        for (const p of list) {
          if (p.outcome !== "W") continue;
          const name = String(p.bowlName ?? "");
          if (/national championship/i.test(name)) nationalTitleSeasons.add(year);
          if (/championship$/i.test(name) && !/national championship/i.test(name)) {
            conferenceTitleSeasons.add(year);
          }
        }
      }
      const latestConferenceTitles = Number.isFinite(Number(latest.conferenceTitles))
        ? Number(latest.conferenceTitles)
        : null;
      const latestNationalTitles = Number.isFinite(Number(latest.nationalTitles))
        ? Number(latest.nationalTitles)
        : null;

      const coachAge = Number.isFinite(latestCycd)
        ? Math.trunc(latestCycd + COACH_AGE_OFFSET)
        : null;

      setCoachStats({
        coachAge,
        careerWins: Number.isFinite(Number(career.wins)) ? Number(career.wins) : null,
        careerLosses: Number.isFinite(Number(career.losses)) ? Number(career.losses) : null,
        postseasonWins: latestPostseasonWins,
        postseasonLosses: latestPostseasonLosses,
        runPassTendency: latestRunPassTendency,
        defenseRunPassTendency: latestDefenseRunPassTendency,
        playbookId: latestPlaybookId,
        baseDefenseId: latestBaseDefenseId,
        offenseTypeId: latestOffenseTypeId,
        top25Wins: latestTop25Wins,
        top25Losses: latestTop25Losses,
        winningSeasons: latestWinningSeasons,
        conferenceTitles: latestConferenceTitles,
        nationalTitles: latestNationalTitles,
      });
      setCoachApproval(latestApproval);

      const yearsWithTeam = sorted.reduce((count, r) => {
        if (String(r.tgid ?? "") === latestTgid) return count + 1;
        return count;
      }, 0);

      let teamWins = 0;
      let teamLosses = 0;
      for (const r of sorted) {
        if (String(r.tgid ?? "") !== latestTgid) continue;
        if (latestTgid === "511") continue;
        const yr = Number(r.seasonYear);
        if (!Number.isFinite(yr)) continue;
        const rec = teamSeasonWinLossByKey.get(`${yr}|${latestTgid}`) || null;
        if (!rec) continue;
        teamWins += Number(rec.w) || 0;
        teamLosses += Number(rec.l) || 0;
      }

      const hasTeamRecord = latestTgid !== "511" && (teamWins > 0 || teamLosses > 0);

      // Team postseason record is derived from postseason game results (not COCH coach-only totals).
      let teamPostseasonWins = 0;
      let teamPostseasonLosses = 0;
      for (const [yr, list] of postseasonByYear.entries()) {
        if (String(seasonTgidByYear.get(Number(yr)) ?? "") !== latestTgid) continue;
        for (const item of list) {
          if (item.outcome === "W") teamPostseasonWins += 1;
          if (item.outcome === "L") teamPostseasonLosses += 1;
        }
      }

      const hasTeamPostseasonRecord =
        latestTgid !== "511" && (teamPostseasonWins > 0 || teamPostseasonLosses > 0);

      setTeamStats({
        yearsWithTeam,
        teamWins: hasTeamRecord ? teamWins : null,
        teamLosses: hasTeamRecord ? teamLosses : null,
        postseasonWins: hasTeamPostseasonRecord ? teamPostseasonWins : null,
        postseasonLosses: hasTeamPostseasonRecord ? teamPostseasonLosses : null,
      });

      const rows = sorted.filter((r) => String(r.tgid ?? "") !== "511").map((r) => {
        const tgid = String(r.tgid ?? "");
        const seasonKey = `${r.seasonYear}|${tgid}`;
        const teamName = teamNameBySeasonTgid.get(seasonKey) || `TGID ${tgid}`;
        const wl = tgid && tgid !== "511" ? teamSeasonWinLossByKey.get(seasonKey) || { w: 0, l: 0 } : { w: 0, l: 0 };
        const confRec = confRecordByKey.get(seasonKey) || null;
        const confRecordText = confRec
          ? `${confRec.w}-${confRec.l}${confRec.t ? `-${confRec.t}` : ""}`
          : "-";
        const postseason =
          postseasonByYear.get(Number(r.seasonYear))?.slice().sort((a, b) => a.week - b.week) || [];

        return {
          seasonYear: r.seasonYear,
          tgid,
          teamName,
          teamLogo: logoFor(tgid),
          record: `${wl.w}-${wl.l}`,
          confRecord: confRecordText,
          top25Rank: (() => {
            const raw = teamRankBySeasonTgid.get(seasonKey);
            const rank = Number(raw);
            return Number.isFinite(rank) && rank > 0 && rank <= 25 ? rank : null;
          })(),
          postseason: postseason.map(({ bowlName, bowlLogoUrl, outcome }) => ({
            bowlName,
            bowlLogoUrl,
            outcome,
          })),
        };
      });

      setSeasonRows(rows);
    })();
  }, [dynastyId, coachId, postseasonLogoMap]);

  useEffect(() => {
    if (!dynastyId || !coachId) {
      setCoachQuote("");
      return;
    }

    let alive = true;
    (async () => {
      const quote = await getOrCreateCoachQuote({ dynastyId, ccid: coachId });
      if (!alive) return;
      setCoachQuote(quote);
    })();

    return () => {
      alive = false;
    };
  }, [dynastyId, coachId]);

  return {
    dynastyId, header, seasonRows, trophyWins, tendencyScale, coachStats, coachApproval, teamStats, coachQuote,
  };
}
