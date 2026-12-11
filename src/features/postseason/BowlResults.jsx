import { GameBoxScoreButton } from "../gameBoxScore/GameBoxScore";
import { TEAM_LOGO_FALLBACK as FALLBACK_LOGO } from "../../components/football/teamLogoFallback";
import PageHeader from "../../components/PageHeader";
import TeamCell from "../../components/football/TeamCell";
import { useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { db, getActiveDynastyId } from "../../database/db";
import { loadPostseasonLogoMap, loadTeamLogos } from "../../services/logoService";
import { loadDynastyGames } from "../../services/dynastyGames";
import MatchupTeamLink from "../../components/football/MatchupTeamLink";
import { createPostseasonLogoResolver } from "../../domain/games/postseasonMeta";

function normalizeBowlName(name) {
  const raw = String(name ?? "").trim();
  const stripped = raw.replace(/^cfp\s*-\s*/i, "").replace(/^college football playoff\s*-\s*/i, "");
  return stripped
    .replace(/\s+/g, " ")
    .replace(/\s*-\s*/g, " - ")
    .trim()
    .toLowerCase()
    .replace(/^nat championship$/, "national championship");
}

function bowlDisplayName(fullName) {
  const raw = String(fullName ?? "").trim();
  if (!raw) return "";
  return raw.replace(/^cfp\s*-\s*/i, "").replace(/^college football playoff\s*-\s*/i, "");
}

export default function BowlResults() {
  const location = useLocation();
  // `undefined` while loading, `null` if loaded and none selected.
  const [dynastyId, setDynastyId] = useState(undefined);
  const [rows, setRows] = useState([]);
  const [title, setTitle] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [postseasonLogoMap, setPostseasonLogoMap] = useState(new Map());
  const [winnerLabel, setWinnerLabel] = useState("Winner");
  const [loadingRows, setLoadingRows] = useState(false);

  const bowlName = useMemo(() => {
    const params = new URLSearchParams(location.search);
    return params.get("name") || "";
  }, [location.search]);

  useEffect(() => {
    (async () => {
      try {
        const id = await getActiveDynastyId();
        setDynastyId(id ?? null);
      } catch {
        setDynastyId(null);
      }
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
    if (dynastyId == null || !bowlName) {
      setRows([]);
      setLoadingRows(false);
      return;
    }

    let alive = true;
    setLoadingRows(true);
    (async () => {
      try {
        const [games, teamSeasonRows, teamLogoRows, overrideRows] = await Promise.all([
          loadDynastyGames(dynastyId),
          db.teamSeasons.where({ dynastyId }).toArray(),
          loadTeamLogos(dynastyId),
          db.logoOverrides.where({ dynastyId }).toArray(),
        ]);

        if (!alive) return;

      const nameByKey = new Map();
      for (const t of teamSeasonRows) {
        nameByKey.set(`${t.seasonYear}|${t.tgid}`, `${t.tdna} ${t.tmna}`.trim());
      }

      const baseLogoByTgid = new Map(teamLogoRows.map((r) => [r.tgid, r.url]));
      const overrideByTgid = new Map(overrideRows.map((r) => [r.tgid, r.url]));
      const logoFor = (tgid) =>
        overrideByTgid.get(tgid) || baseLogoByTgid.get(tgid) || FALLBACK_LOGO;

      const normalizedTarget = normalizeBowlName(bowlName);
      const postseasonLogoFor = createPostseasonLogoResolver(postseasonLogoMap, normalizeBowlName);

      const filtered = games
        .filter((game) => normalizeBowlName(game.bowlName) === normalizedTarget)
        .map((game) => {
          const homeName = nameByKey.get(`${game.seasonYear}|${game.homeTgid}`) || `TGID ${game.homeTgid}`;
          const awayName = nameByKey.get(`${game.seasonYear}|${game.awayTgid}`) || `TGID ${game.awayTgid}`;
          const hasScore = game.homeScore != null && game.awayScore != null;
          const homeScoreNum = hasScore ? Number(game.homeScore) : null;
          const awayScoreNum = hasScore ? Number(game.awayScore) : null;
          const winner =
            hasScore && Number.isFinite(homeScoreNum) && Number.isFinite(awayScoreNum)
              ? homeScoreNum === awayScoreNum
                ? null
                : homeScoreNum > awayScoreNum
                  ? "home"
                  : "away"
              : null;
          const championIsHome = winner !== "away";
          const leftTgid = championIsHome ? game.homeTgid : game.awayTgid;
          const rightTgid = championIsHome ? game.awayTgid : game.homeTgid;
          const leftName = championIsHome ? homeName : awayName;
          const rightName = championIsHome ? awayName : homeName;
          const leftLogo = championIsHome ? logoFor(game.homeTgid) : logoFor(game.awayTgid);
          const rightLogo = championIsHome ? logoFor(game.awayTgid) : logoFor(game.homeTgid);
          const leftScore = championIsHome ? game.homeScore : game.awayScore;
          const rightScore = championIsHome ? game.awayScore : game.homeScore;

          return {
            seasonYear: game.seasonYear,
            week: game.week,
            leftTgid,
            rightTgid,
            leftName,
            rightName,
            leftLogo,
            rightLogo,
            result:
              game.homeScore != null && game.awayScore != null ? `${leftScore} - ${rightScore}` : "—",
            isExhibition: game.isExhibition,
            game: { ...game, homeName, awayName, homeLogo: logoFor(game.homeTgid), awayLogo: logoFor(game.awayTgid) },
          };
        })
        .sort((a, b) => {
          if (a.seasonYear !== b.seasonYear) return b.seasonYear - a.seasonYear;
          if (a.week !== b.week) return a.week - b.week;
          return String(a.homeTgid).localeCompare(String(b.homeTgid));
        });

        setRows(filtered);
        setTitle(bowlDisplayName(bowlName));
        setLogoUrl(
          postseasonLogoFor(/national championship/i.test(bowlName) ? "Nat Trophy" : bowlName)
        );
        setWinnerLabel(/national championship/i.test(bowlName) ? "Champion" : "Winner");
      } catch {
        if (!alive) return;
        setRows([]);
      } finally {
        if (alive) setLoadingRows(false);
      }
    })();

    return () => {
      alive = false;
    };
  }, [dynastyId, bowlName, postseasonLogoMap]);

  if (dynastyId === undefined) {
    return <PageHeader category="Schedule" title="Bowl Results" />;
  }

  if (dynastyId === null) {
    return (
      <div>
        <PageHeader category="Schedule" title="Bowl Results" />
        <p className="kicker">No dynasty loaded. Select a dynasty from the sidebar.</p>
      </div>
    );
  }

  const isNatChamp = /national championship/i.test(bowlName);

  return (
    <div>
      <div className="hrow">
        <div style={{ width: "100%", display: "flex", flexDirection: "column", alignItems: "center" }}>
          {logoUrl ? (
            <img
              className={isNatChamp ? "logoGlowGold" : ""}
              src={logoUrl}
              alt={title || "Bowl Results"}
              title={title || "Bowl Results"}
              loading="lazy"
              referrerPolicy="no-referrer"
              style={{ width: 220, height: 220, objectFit: "contain" }}
            />
          ) : (
            <h2 style={{ marginTop: 0, marginBottom: 0, textAlign: "center", fontSize: "1.5em" }}>
              {title || "Bowl Results"}
            </h2>
          )}
        </div>
      </div>

      {!bowlName ? (
        <p className="kicker">No bowl selected.</p>
      ) : loadingRows ? (
        <p className="kicker">Loading...</p>
      ) : rows.length === 0 ? (
        <p className="kicker">No matchups for this bowl are available in the archive.</p>
      ) : (
        <div className="tableWrap" tabIndex={0}>
          <table className="table bowlResultsTable">
            <colgroup>
              <col style={{ width: "25%" }} />
              <col style={{ width: "25%" }} />
              <col style={{ width: "25%" }} />
              <col style={{ width: "25%" }} />
            </colgroup>
            <thead>
              <tr>
                <th>Season</th>
                <th>{winnerLabel}</th>
                <th>Result</th>
                <th>Opponent</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, idx) => (
                <tr key={`${r.seasonYear}-${r.week}-${idx}`}>
                  <td data-label="Season">{r.seasonYear}</td>
                  <td data-label="Team">
                    <MatchupTeamLink
                      tgid={r.leftTgid}
                      name={r.leftName}
                      isExhibition={r.isExhibition}
                      seasonYear={r.seasonYear}
                      style={{ color: "inherit", textDecoration: "none", display: "inline-block" }}
                    >
                      <TeamCell name={r.leftName} logoUrl={r.leftLogo} />
                    </MatchupTeamLink>
                  </td>
                  <td data-label="Result"><GameBoxScoreButton game={r.game}>{r.result}</GameBoxScoreButton></td>
                  <td data-label="Team">
                    <MatchupTeamLink
                      tgid={r.rightTgid}
                      name={r.rightName}
                      isExhibition={r.isExhibition}
                      seasonYear={r.seasonYear}
                      style={{ color: "inherit", textDecoration: "none", display: "inline-block" }}
                    >
                      <TeamCell name={r.rightName} logoUrl={r.rightLogo} />
                    </MatchupTeamLink>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
