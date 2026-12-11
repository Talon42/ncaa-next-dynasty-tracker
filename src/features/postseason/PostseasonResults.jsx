import ProfileLink from "../../components/football/ProfileLink";
import { GameBoxScoreButton } from "../gameBoxScore/GameBoxScore";
import { TEAM_LOGO_FALLBACK as FALLBACK_LOGO } from "../../components/football/teamLogoFallback";
import { Fragment, useEffect, useState } from "react";
import MatchupTeamLink from "../../components/football/MatchupTeamLink";

function TeamCell({ name, logoUrl, showFallback = true }) {
  const [src, setSrc] = useState(logoUrl || (showFallback ? FALLBACK_LOGO : ""));

  useEffect(() => {
    setSrc(logoUrl || (showFallback ? FALLBACK_LOGO : ""));
  }, [logoUrl, showFallback]);

  return (
    <div className="teamCell">
      {src ? (
        <img
          className="teamLogo"
          src={src}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => {
            if (showFallback && src !== FALLBACK_LOGO) setSrc(FALLBACK_LOGO);
          }}
        />
      ) : null}
      <span>{name}</span>
    </div>
  );
}

export function renderMatchupCards(list, seasonValue) {
  if (seasonValue === "All") {
    const bySeason = new Map();
    list.forEach((r) => {
      const key = String(r.seasonYear ?? "");
      if (!bySeason.has(key)) bySeason.set(key, []);
      bySeason.get(key).push(r);
    });
    const seasons = Array.from(bySeason.keys()).sort((a, b) => Number(b) - Number(a));

    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        {seasons.map((season) => (
          <div key={season} className="card" style={{ padding: 14 }}>
            <h3 style={{ marginTop: 0, marginBottom: 12 }}>{season}</h3>
            <div className="matchupGrid matchupGridPostseason">
              {bySeason.get(season).map((r, idx) => (
                <div key={`${season}-${r.week}-${idx}`} className="matchupCard">
                  <GameBoxScoreButton game={r} />
                  <div className="matchupMeta" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    {r.bowlLogoUrl ? (
                      <img className="matchupLogo" src={r.bowlLogoUrl} alt="" loading="lazy" referrerPolicy="no-referrer" />
                    ) : null}
                    <ProfileLink
                      to={`/postseason/bowl?name=${encodeURIComponent(r.bowlName)}`}
                      style={{ color: "inherit", textDecoration: "none" }}
                      title="View bowl results"
                    >
                      {r.bowlName}
                    </ProfileLink>
                  </div>

                  <div className="matchupRow">
                    <MatchupTeamLink tgid={r.awayTgid} name={r.awayName} isExhibition={r.isExhibition} seasonYear={r.seasonYear} className="matchupTeam">
                      {String(r.awayTgid) !== "511" ? <img className="matchupLogo" src={r.awayLogo} alt="" loading="lazy" referrerPolicy="no-referrer" /> : null}
                      <span className="matchupTeamName">{r.awayName}</span>
                    </MatchupTeamLink>
                    <span className="matchupScore">
                      {r.awayScore ?? "-"}
                      {r.winner === "away" ? <span className="winnerCaret" aria-hidden="true" /> : null}
                    </span>
                  </div>
                  {!r.isExhibition && String(r.awayTgid) !== "511" ? <div className="matchupMeta">
                    ({r.awayRecord}, {r.awayConfRecord} {r.awayConfName})
                  </div> : null}

                  <div className="matchupRow">
                    <MatchupTeamLink tgid={r.homeTgid} name={r.homeName} isExhibition={r.isExhibition} seasonYear={r.seasonYear} className="matchupTeam">
                      {String(r.homeTgid) !== "511" ? <img className="matchupLogo" src={r.homeLogo} alt="" loading="lazy" referrerPolicy="no-referrer" /> : null}
                      <span className="matchupTeamName">{r.homeName}</span>
                    </MatchupTeamLink>
                    <span className="matchupScore">
                      {r.homeScore ?? "-"}
                      {r.winner === "home" ? <span className="winnerCaret" aria-hidden="true" /> : null}
                    </span>
                  </div>
                  {!r.isExhibition && String(r.homeTgid) !== "511" ? <div className="matchupMeta">
                    ({r.homeRecord}, {r.homeConfRecord} {r.homeConfName})
                  </div> : null}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="matchupGrid matchupGridPostseason">
      {list.map((r, idx) => (
        <div key={`${r.seasonYear}-${r.week}-${idx}`} className="matchupCard">
                  <GameBoxScoreButton game={r} />
          <div className="matchupMeta" style={{ display: "flex", alignItems: "center", gap: 8 }}>
            {r.bowlLogoUrl ? (
              <img className="matchupLogo" src={r.bowlLogoUrl} alt="" loading="lazy" referrerPolicy="no-referrer" />
            ) : null}
            <ProfileLink
              to={`/postseason/bowl?name=${encodeURIComponent(r.bowlName)}`}
              style={{ color: "inherit", textDecoration: "none" }}
              title="View bowl results"
            >
              {r.bowlName}
            </ProfileLink>
          </div>

          <div className="matchupRow">
            <MatchupTeamLink tgid={r.awayTgid} name={r.awayName} isExhibition={r.isExhibition} seasonYear={r.seasonYear} className="matchupTeam">
              {String(r.awayTgid) !== "511" ? <img className="matchupLogo" src={r.awayLogo} alt="" loading="lazy" referrerPolicy="no-referrer" /> : null}
              <span className="matchupTeamName">{r.awayName}</span>
            </MatchupTeamLink>
            <span className="matchupScore">
              {r.awayScore ?? "-"}
              {r.winner === "away" ? <span className="winnerCaret" aria-hidden="true" /> : null}
            </span>
          </div>
          {!r.isExhibition && String(r.awayTgid) !== "511" ? <div className="matchupMeta">
            ({r.awayRecord}, {r.awayConfRecord} {r.awayConfName})
          </div> : null}

          <div className="matchupRow">
            <MatchupTeamLink tgid={r.homeTgid} name={r.homeName} isExhibition={r.isExhibition} seasonYear={r.seasonYear} className="matchupTeam">
              {String(r.homeTgid) !== "511" ? <img className="matchupLogo" src={r.homeLogo} alt="" loading="lazy" referrerPolicy="no-referrer" /> : null}
              <span className="matchupTeamName">{r.homeName}</span>
            </MatchupTeamLink>
            <span className="matchupScore">
              {r.homeScore ?? "-"}
              {r.winner === "home" ? <span className="winnerCaret" aria-hidden="true" /> : null}
            </span>
          </div>
          {!r.isExhibition && String(r.homeTgid) !== "511" ? <div className="matchupMeta">
            ({r.homeRecord}, {r.homeConfRecord} {r.homeConfName})
          </div> : null}
        </div>
      ))}
    </div>
  );
}

export function renderBowlFilteredTable(
  list,
  {
    showWinningCoach = false,
    winnerLabel = "Winner",
    normalizeBowlLabel = (name) => name,
    groupBySeason = false,
    sortBy = "season",
    showSeasonColumn = false,
    showGameColumn = true,
    showConfRecord = false,
  } = {}
) {
  const sortLabel = (name) => normalizeBowlLabel(name);
  const byGame = (a, b) => sortLabel(a.bowlName).localeCompare(sortLabel(b.bowlName));
  const sorted = list
    .slice()
    .sort((a, b) => {
      if (sortBy === "game") {
        const nameSort = byGame(a, b);
        if (nameSort) return nameSort;
        if (a.seasonYear !== b.seasonYear) return Number(b.seasonYear) - Number(a.seasonYear);
        if (a.week !== b.week) return Number(a.week) - Number(b.week);
        return String(a.homeTgid).localeCompare(String(b.homeTgid));
      }
      if (a.seasonYear !== b.seasonYear) return Number(b.seasonYear) - Number(a.seasonYear);
      if (a.week !== b.week) return Number(a.week) - Number(b.week);
      return String(a.homeTgid).localeCompare(String(b.homeTgid));
    });

  const seasonWidth = showSeasonColumn ? 8 : 0;
  const gameWidth = showGameColumn ? (showWinningCoach ? 18 : (showConfRecord ? 16 : 20)) : 0;
  const resultWidth = showWinningCoach ? 8 : (showConfRecord ? 8 : 10);
  const recordWidth = showWinningCoach ? 10 : (showConfRecord ? 9 : 12);
  const confRecordWidth = showConfRecord ? 9 : 0;
  const winningCoachWidth = showWinningCoach ? 20 : 0;
  const baseWidth =
    seasonWidth +
    gameWidth +
    resultWidth +
    recordWidth * 2 +
    confRecordWidth * 2 +
    (showWinningCoach ? winningCoachWidth : 0);
  const teamWidth = (100 - baseWidth) / 2;
  const colCount =
    5 +
    (showGameColumn ? 1 : 0) +
    (showSeasonColumn ? 1 : 0) +
    (showConfRecord ? 2 : 0) +
    (showWinningCoach ? 1 : 0);
  const seasonHeaderColCount = colCount;

  const groupedRows = groupBySeason
    ? sorted.reduce((acc, row) => {
        const key = String(row.seasonYear ?? "");
        if (!acc.has(key)) acc.set(key, []);
        acc.get(key).push(row);
        return acc;
      }, new Map())
    : null;
  const groupedSeasons = groupBySeason
    ? Array.from(groupedRows.keys()).sort((a, b) => Number(b) - Number(a))
    : [];
  const singleSeasonLabel = !groupBySeason && sorted.length ? sorted[0].seasonYear : null;
  const rowsBySeason = groupBySeason ? groupedRows : new Map([[String(singleSeasonLabel ?? ""), sorted]]);
  if (sortBy === "game") {
    for (const [seasonKey, items] of rowsBySeason.entries()) {
      rowsBySeason.set(seasonKey, items.slice().sort(byGame));
    }
  }

  return (
    <div className="tableWrap" tabIndex={0}>
      <table className="table postseasonTable">
        <colgroup>
          {showSeasonColumn ? <col style={{ width: `${seasonWidth}%` }} /> : null}
          {showGameColumn ? <col style={{ width: `${gameWidth}%` }} /> : null}
          <col style={{ width: `${teamWidth}%` }} />
          <col style={{ width: `${recordWidth}%` }} />
          {showConfRecord ? <col style={{ width: `${confRecordWidth}%` }} /> : null}
          <col style={{ width: `${resultWidth}%` }} />
          <col style={{ width: `${teamWidth}%` }} />
          <col style={{ width: `${recordWidth}%` }} />
          {showConfRecord ? <col style={{ width: `${confRecordWidth}%` }} /> : null}
          {showWinningCoach ? <col style={{ width: `${winningCoachWidth}%` }} /> : null}
        </colgroup>
        <thead />
        <tbody>
        {groupBySeason
          ? groupedSeasons.map((season, seasonIdx) => (
              <Fragment key={season || "season"}>
                <tr className="scheduleWeekRow">
                  <th colSpan={seasonHeaderColCount} className="scheduleWeekHeaderTop">
                    {season || "-"}
                  </th>
                </tr>
                <tr className="scheduleWeekHeader">
                  {showSeasonColumn ? <th>Season</th> : null}
                  {showGameColumn ? <th>Game</th> : null}
                  <th>{winnerLabel}</th>
                  <th>Record</th>
                  {showConfRecord ? <th>CONFERENCE</th> : null}
                  <th>Result</th>
                  <th>Opponent</th>
                  <th>Record</th>
                  {showConfRecord ? <th>CONFERENCE</th> : null}
                  {showWinningCoach ? <th>Winning Coach</th> : null}
                </tr>
                {(rowsBySeason.get(season) || []).map((r, idx) => (
                  <Fragment key={`${season}-${r.week}-${idx}`}>
                    <tr>
                      {showSeasonColumn ? <td>{r.seasonYear}</td> : null}
                      {showGameColumn ? (
                      <td>
                        {r.bowlName ? (
                          <ProfileLink
                            to={`/postseason/bowl?name=${encodeURIComponent(r.bowlName)}`}
                            style={{ color: "inherit", textDecoration: "none" }}
                            title="View bowl results"
                          >
                            <span className="postseasonBowlCell">
                              {r.bowlLogoUrl ? (
                                <img
                                  className="postseasonBowlLogo"
                                  src={r.bowlLogoUrl}
                                  alt=""
                                  loading="lazy"
                                  referrerPolicy="no-referrer"
                                />
                              ) : null}
                              <span>{normalizeBowlLabel(r.bowlName)}</span>
                            </span>
                          </ProfileLink>
                        ) : (
                          "-"
                        )}
                      </td>
                      ) : null}
                      <td>
                        <MatchupTeamLink tgid={r.leftTgid || r.awayTgid} name={r.leftName || r.awayName} isExhibition={r.isExhibition} seasonYear={r.seasonYear} className="matchupTeam">
                        <TeamCell
                          name={r.leftName || r.awayName}
                          logoUrl={r.leftLogo || r.awayLogo}
                          showFallback={String(r.leftTgid || r.awayTgid) !== "511"}
                        />
                        </MatchupTeamLink>
                      </td>
                      <td>{r.leftRecord || "-"}</td>
                      {showConfRecord ? <td>{r.leftConfRecord || "-"}</td> : null}
                      <td>
                        <GameBoxScoreButton game={r}>{(r.leftScore ?? r.awayScore) ?? "-"} - {(r.rightScore ?? r.homeScore) ?? "-"}</GameBoxScoreButton>
                      </td>
                      <td>
                        <MatchupTeamLink tgid={r.rightTgid || r.homeTgid} name={r.rightName || r.homeName} isExhibition={r.isExhibition} seasonYear={r.seasonYear} className="matchupTeam">
                          <TeamCell
                            name={r.rightName || r.homeName}
                            logoUrl={r.rightLogo || r.homeLogo}
                            showFallback={String(r.rightTgid || r.homeTgid) !== "511"}
                          />
                        </MatchupTeamLink>
                      </td>
                      <td>{r.rightRecord || "-"}</td>
                      {showConfRecord ? <td>{r.rightConfRecord || "-"}</td> : null}
                      {showWinningCoach ? <td>{r.leftCoachName || "-"}</td> : null}
                    </tr>
                  </Fragment>
                ))}
                {seasonIdx < (groupBySeason ? groupedSeasons.length : 1) - 1 ? (
                  <tr className="scheduleWeekSpacer" aria-hidden="true">
                    <td colSpan={seasonHeaderColCount} />
                  </tr>
                ) : null}
              </Fragment>
            ))
          : (
              <>
                <tr className="scheduleWeekHeader">
                  {showSeasonColumn ? <th>Season</th> : null}
                  {showGameColumn ? <th>Game</th> : null}
                  <th>{winnerLabel}</th>
                  <th>Record</th>
                  {showConfRecord ? <th>CONFERENCE</th> : null}
                  <th>Result</th>
                  <th>Opponent</th>
                  <th>Record</th>
                  {showConfRecord ? <th>CONFERENCE</th> : null}
                  {showWinningCoach ? <th>Winning Coach</th> : null}
                </tr>
                {(rowsBySeason.get(String(singleSeasonLabel ?? "")) || []).map((r, idx) => (
                  <Fragment key={`${r.seasonYear}-${r.week}-${idx}`}>
                    <tr>
                      {showSeasonColumn ? <td>{r.seasonYear}</td> : null}
                      {showGameColumn ? (
                        <td>
                          {r.bowlName ? (
                            <ProfileLink
                              to={`/postseason/bowl?name=${encodeURIComponent(r.bowlName)}`}
                              style={{ color: "inherit", textDecoration: "none" }}
                              title="View bowl results"
                            >
                              <span className="postseasonBowlCell">
                                {r.bowlLogoUrl ? (
                                  <img
                                    className="postseasonBowlLogo"
                                    src={r.bowlLogoUrl}
                                    alt=""
                                    loading="lazy"
                                    referrerPolicy="no-referrer"
                                  />
                                ) : null}
                                <span>{normalizeBowlLabel(r.bowlName)}</span>
                              </span>
                            </ProfileLink>
                          ) : (
                            "-"
                          )}
                      </td>
                      ) : null}
                      <td>
                        <MatchupTeamLink tgid={r.leftTgid || r.awayTgid} name={r.leftName || r.awayName} isExhibition={r.isExhibition} seasonYear={r.seasonYear} className="matchupTeam">
                        <TeamCell
                          name={r.leftName || r.awayName}
                          logoUrl={r.leftLogo || r.awayLogo}
                          showFallback={String(r.leftTgid || r.awayTgid) !== "511"}
                        />
                        </MatchupTeamLink>
                      </td>
                      <td>{r.leftRecord || "-"}</td>
                      {showConfRecord ? <td>{r.leftConfRecord || "-"}</td> : null}
                      <td>
                        <GameBoxScoreButton game={r}>{(r.leftScore ?? r.awayScore) ?? "-"} - {(r.rightScore ?? r.homeScore) ?? "-"}</GameBoxScoreButton>
                      </td>
                      <td>
                        <MatchupTeamLink tgid={r.rightTgid || r.homeTgid} name={r.rightName || r.homeName} isExhibition={r.isExhibition} seasonYear={r.seasonYear} className="matchupTeam">
                        <TeamCell
                          name={r.rightName || r.homeName}
                          logoUrl={r.rightLogo || r.homeLogo}
                          showFallback={String(r.rightTgid || r.homeTgid) !== "511"}
                        />
                        </MatchupTeamLink>
                      </td>
                      <td>{r.rightRecord || "-"}</td>
                      {showConfRecord ? <td>{r.rightConfRecord || "-"}</td> : null}
                      {showWinningCoach ? <td>{r.leftCoachName || "-"}</td> : null}
                    </tr>
                  </Fragment>
                ))}
              </>
            )}
        </tbody>
      </table>
    </div>
  );
}
