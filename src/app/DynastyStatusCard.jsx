import { useEffect, useState } from "react";
import StarGlyphs from "../components/football/StarGlyphs";
import { prestigeStars } from "../domain/games/schoolProfile";
import { db } from "../database/db";
import { hasSeasonGameResult } from "../domain/games/gameResults";
import { loadTeamLogo } from "../services/logoService";
import { pickTeamPrimaryColor } from "../services/teamColorService";

function savedStatus(dynasty) {
  if (dynasty?.loadedSaveStatus) return dynasty.loadedSaveStatus;
  const imported = dynasty?.lastDynastyImport;
  if (!imported) return null;
  return { seasonYear: imported.seasonYear, week: imported.week, label: `Week ${imported.week}` };
}

export default function DynastyStatusCard({ dynasty, compact = false, presentation = "card" }) {
  const [status, setStatus] = useState(null);
  const [teamName, setTeamName] = useState("");
  const [logo, setLogo] = useState("");
  const [color, setColor] = useState("");
  const [record, setRecord] = useState("—");
  const [programPrestige, setProgramPrestige] = useState(null);

  useEffect(() => {
    let alive = true;
    async function load() {
      const current = savedStatus(dynasty);
      if (!dynasty || !current) {
        if (alive) {
          setStatus(null); setTeamName(""); setLogo(""); setColor(""); setRecord("—"); setProgramPrestige(null);
        }
        return;
      }
      const [coaches, teams, games] = await Promise.all([
        current.userTeamIds?.length ? Promise.resolve([]) : db.coaches.where("[dynastyId+seasonYear]").equals([dynasty.id, current.seasonYear]).toArray(),
        db.teamSeasons.where("[dynastyId+seasonYear]").equals([dynasty.id, current.seasonYear]).toArray(),
        db.games.where("[dynastyId+seasonYear]").equals([dynasty.id, current.seasonYear]).toArray(),
      ]);
      const userIds = current.userTeamIds?.length
        ? current.userTeamIds.map(String)
        : [...new Set(coaches.filter((coach) => coach.isUser).map((coach) => String(coach.tgid)))];
      const userTeams = teams.filter((team) => userIds.includes(String(team.tgid)));
      const singleTeam = userIds.length === 1 ? userTeams.find((team) => String(team.tgid) === userIds[0]) : null;
      let wins = 0;
      let losses = 0;
      if (!current.record && userIds.length) {
        for (const game of games) {
          if (!hasSeasonGameResult(game)) continue;
          const homeUser = userIds.includes(String(game.homeTgid));
          const awayUser = userIds.includes(String(game.awayTgid));
          if (!homeUser && !awayUser) continue;
          const homeScore = Number(game.homeScore);
          const awayScore = Number(game.awayScore);
          if (!Number.isFinite(homeScore) || !Number.isFinite(awayScore) || homeScore === awayScore) continue;
          const userWon = homeUser && awayUser ? false : homeUser ? homeScore > awayScore : awayScore > homeScore;
          if (userWon) wins += 1;
          else losses += 1;
        }
      }
      const name = current.teamName || singleTeam?.tdna || (userIds.length > 1 ? "Multiple User Teams" : "User team unavailable");
      const [teamLogo, primary] = singleTeam
        ? await Promise.all([loadTeamLogo(dynasty.id, singleTeam.tgid), pickTeamPrimaryColor(name)])
        : [null, null];
      if (!alive) return;
      setStatus(current);
      setTeamName(name);
      setProgramPrestige(prestigeStars(singleTeam?.tmpr));
      setLogo(teamLogo?.url || "");
      setColor(primary || "");
      setRecord(current.record?.replace("-", "–") || (userIds.length ? `${wins}–${losses}` : "—"));
    }
    load().catch(() => {
      if (alive) {
        setStatus(savedStatus(dynasty)); setTeamName("Team details unavailable");
        setLogo(""); setColor(""); setRecord("—"); setProgramPrestige(null);
      }
    });
    return () => { alive = false; };
  }, [dynasty]);

  const stars = programPrestige && <StarGlyphs count={programPrestige} ariaLabel={`Program prestige ${programPrestige} out of 6`}
    title={`Program prestige: ${programPrestige}/6`} />;
  return (
    <section className={`dynastyStatusCard${compact ? " compact" : ""}${presentation === "toolbar" ? " dynastyStatusToolbar" : ""}`} style={color ? { "--dynasty-primary": color } : undefined}
      aria-label={dynasty ? "Current dynasty status" : "Dynasty status"}>
      {dynasty ? (
        <>
          {logo ? <img className="dynastyStatusLogo" src={logo} alt="" /> : <div className="dynastyStatusLogo dynastyStatusLogoFallback" aria-hidden="true">🏈</div>}
          <div className="dynastyStatusIdentity">
            {presentation === "toolbar" ? (
              <>
                <strong title={teamName}>{teamName || "Loading team…"}</strong>
                {stars}
                <span className="dynastyStatusToolbarDetails" title={status?.label || "Awaiting first import"}>
                  <span>{status?.seasonYear ?? "Dynasty"}</span><span aria-hidden="true"> · </span><span>{status?.label || "Awaiting first import"}</span>
                </span>
              </>
            ) : (
              <>
                <span className="dynastyStatusSeason">{status?.seasonYear ?? "Dynasty"}</span>
                <strong title={teamName}>{teamName || "Loading team…"}</strong>
                {stars}
                <span title={status?.label || "Awaiting first import"}>{status?.label || "Awaiting first import"}</span>
              </>
            )}
          </div>
          <strong className="dynastyStatusRecord" aria-label={`Record ${record}`}>{record}</strong>
        </>
      ) : (
        <div className="dynastyStatusEmpty"><span className="dynastyStatusSeason">DYNASTY STATUS</span><strong>No dynasty loaded</strong><span>Manage Dynasties to get started</span></div>
      )}
    </section>
  );
}
