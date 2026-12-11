import ProfileLink from "../../components/football/ProfileLink";
import { TEAM_LOGO_FALLBACK as FALLBACK_LOGO } from "../../components/football/teamLogoFallback";
import PageHeader from "../../components/PageHeader";
import TeamCell from "../../components/football/TeamCell";
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { db, getActiveDynastyId } from "../../database/db";
import { getConferenceName, isFbsConferenceName } from "../../domain/games/conferences";
import { isSeniorBowlTeam } from "../../domain/games/gameResults";
import { loadConferenceLogoMap, normalizeConfKey, loadTeamLogos } from "../../services/logoService";

export default function TeamsIndex() {
  const location = useLocation();
  const navigate = useNavigate();
  const [dynastyId, setDynastyId] = useState(null);
  const [seasonYear, setSeasonYear] = useState(null);
  const [confBlocks, setConfBlocks] = useState([]); // [{ confName, teams: [...] }]
  const [divisionFilter, setDivisionFilter] = useState("FBS");

  const [confLogoByName, setConfLogoByName] = useState(new Map());
  useEffect(() => {
    (async () => {
      const id = await getActiveDynastyId();
      setDynastyId(id);
    })();
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const season = params.get("season");
    if (season) setSeasonYear(Number(season));
  }, [location.search]);

  useEffect(() => {
    let alive = true;

    (async () => {
      const map = await loadConferenceLogoMap();
      if (!alive) return;
      setConfLogoByName(map);
    })();

    return () => {
      alive = false;
    };
  }, []);


  useEffect(() => {
    if (!dynastyId) {
      setSeasonYear(null);
      setConfBlocks([]);
      return;
    }

    (async () => {
      const [latestTeams, teamLogoRows, overrideRows] = await Promise.all([
        db.latestTeamSeasons.where({ dynastyId }).toArray(),
        loadTeamLogos(dynastyId),
        db.logoOverrides.where({ dynastyId }).toArray(),
      ]);

      const years = Array.from(
        new Set(latestTeams.map((t) => Number(t.seasonYear)).filter((n) => Number.isFinite(n)))
      ).sort((a, b) => b - a);
      const latest = years[0] ?? null;
      setSeasonYear((cur) => (cur == null ? latest : cur));

      if (!latestTeams.length || !latest) {
        setConfBlocks([]);
        return;
      }

      const baseLogoByTgid = new Map(teamLogoRows.map((r) => [String(r.tgid), r.url]));
      const overrideByTgid = new Map(overrideRows.map((r) => [String(r.tgid), r.url]));
      const logoFor = (id) =>
        overrideByTgid.get(String(id)) || baseLogoByTgid.get(String(id)) || FALLBACK_LOGO;

      const byConf = new Map();

      for (const t of latestTeams) {
        if (isSeniorBowlTeam(t.tgid)) continue;
        const tgid = String(t.tgid);
        const name = `${String(t.tdna ?? "").trim()} ${String(t.tmna ?? "").trim()}`.trim();
        const confName = getConferenceName(t.cgid);
        const isFbs = isFbsConferenceName(confName);
        if (divisionFilter === "FBS" && !isFbs) continue;
        if (divisionFilter === "FCS" && isFbs) continue;

        if (!byConf.has(confName)) byConf.set(confName, []);
        byConf.get(confName).push({
          tgid,
          name,
          logoUrl: logoFor(tgid),
        });
      }

      const blocks = Array.from(byConf.entries())
        .map(([confName, teams]) => ({
          confName,
          teams: teams.sort((a, b) => a.name.localeCompare(b.name)),
        }))
        .sort((a, b) => a.confName.localeCompare(b.confName));

      setConfBlocks(blocks);
    })();
  }, [dynastyId, divisionFilter]);

  useEffect(() => {
    if (!dynastyId || seasonYear == null) return;
    const params = new URLSearchParams(location.search);
    params.set("season", String(seasonYear));
    navigate({ pathname: "/teams", search: `?${params.toString()}` }, { replace: true });
  }, [dynastyId, seasonYear, navigate, location.search]);

  const hasDynasty = !!dynastyId;
  const hasTeams = confBlocks.length > 0;

  if (!hasDynasty) {
    return (
      <div>
        <PageHeader category="Personnel" title="Teams" />
        <p className="kicker">No dynasty loaded. Select a dynasty from the sidebar.</p>
      </div>
    );
  }

  return (
    <div className="teamsPage">
      <PageHeader
        category="Personnel"
        context={seasonYear ? `${seasonYear} Season` : undefined}
        title="Teams"
      />
      <div className="playerStatsControlRow flexRowWrap">
        <div className="playerStatsFilters flexRowWrap">
          <select
            aria-label="Division"
            value={divisionFilter}
            onChange={(e) => setDivisionFilter(e.target.value)}
          >
            <option value="All">All</option>
            <option value="FBS">FBS</option>
            <option value="FCS">FCS</option>
          </select>
        </div>
      </div>
      {!seasonYear ? <p className="kicker">No seasons imported yet.</p> : null}

      {!hasTeams ? (
        <p className="kicker">
          No teams found yet. Use <b>Refresh Dynasty</b> to load your save.
        </p>
      ) : (
        <div className="confGrid">
          {confBlocks.map((c) => (
            <div key={c.confName} className="confCard">
            <div
            className="confTitle"
            style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
            }}
            >
            {confLogoByName.get(normalizeConfKey(c.confName)) ? (
                <img
                src={confLogoByName.get(normalizeConfKey(c.confName))}
                alt=""
                style={{ width: 20, height: 20, objectFit: "contain" }}
                loading="lazy"
                referrerPolicy="no-referrer"
                />
            ) : null}
            <span>{c.confName}</span>
            </div>
              <div className="confTeams">
                {c.teams.map((t) => (
                  <ProfileLink
                    key={t.tgid}
                    to={`/team/${t.tgid}`}
                    style={{ color: "inherit", textDecoration: "none" }}
                    title="View team page"
                  >
                    <div className="confTeamRow">
                      <TeamCell name={t.name} logoUrl={t.logoUrl} />
                    </div>
                  </ProfileLink>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

