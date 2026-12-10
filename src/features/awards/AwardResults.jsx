import { Link } from "react-router-dom";
import ProfileLink from "../../components/football/ProfileLink";
import { awardStatsForPlayerRow } from "./awardWinnerStats";
import { isHeismanAwardName, awardShortLabel } from "./awardLabels";

export function AwardWinnersTable({
  isSingleAwardMode, filteredAwards, suppressHeismanHighlight, awardLogoMap, overrideByTgid,
  logoByTgid, seasonYear,
}) {
  return (
    <div className="tableWrap awardWinnersTableWrap" tabIndex={0} style={{ marginTop: 10 }}>
      <table className="table awardWinnersTable">
        <thead>
          <tr>
            {isSingleAwardMode ? <th style={{ width: 90 }}>YEAR</th> : null}
            <th style={{ width: 260 }}>AWARD</th>
            <th style={{ width: 230 }}>NAME</th>
            <th className="centerCol" style={{ width: 50 }}>YR</th>
            <th className="centerCol" style={{ width: 60 }}>POS</th>
            <th>Season Stats</th>
          </tr>
        </thead>
        <tbody>
          {filteredAwards.length ? (
            filteredAwards.map((x) => {
              const isHeisman = isHeismanAwardName(String(x.row?.awardName ?? ""));
              const rowClassName = isHeisman && !suppressHeismanHighlight ? "heismanRow" : "";
              const stats = x.statsRow ? awardStatsForPlayerRow(x.statsRow) : { stats: [] };
              const summary = (stats.stats || [])
                .filter((s) => s.key !== "gp")
                .slice(0, 6)
                .map((s) => ({ label: s.label, value: formatAwardWinnerStat(s.value, s.label) }));
              const awardName = String(x.row?.awardName ?? "").trim();
              const awardLogoUrl = awardName ? awardLogoMap.get(awardName.toLowerCase()) || null : null;
              const teamLogoUrl =
                x.teamId ? overrideByTgid.get(x.teamId) || logoByTgid.get(x.teamId) || null : null;
              return (
                <tr key={`${x.row.awardKey}|${x.uid || x.pgid}`} className={rowClassName}>
                  {isSingleAwardMode ? <td>{x.rowSeasonYear ?? "-"}</td> : null}
                  <td>
                    <span className="tableLogoLabel">
                      {awardLogoUrl ? (
                        <img
                          className="awardWinnersAwardLogo"
                          src={awardLogoUrl}
                          alt=""
                          loading="lazy"
                          referrerPolicy="no-referrer"
                        />
                      ) : null}
                      {seasonYear == null && !isSingleAwardMode ? <span className="badge">{x.rowSeasonYear ?? "-"}</span> : null}
                      {awardName ? (
                        <Link className="tableLink selectableText" to={`/award/${encodeURIComponent(awardName)}`}>
                          {awardName}
                        </Link>
                      ) : (
                        <span className="selectableText tableNonInteractiveText">{awardName}</span>
                      )}
                    </span>
                  </td>
                  <td>
                    <span className="tableLogoLabel">
                      {teamLogoUrl ? (
                        <img
                          className="awardWinnersTeamLogo"
                          src={teamLogoUrl}
                          alt=""
                          loading="lazy"
                          referrerPolicy="no-referrer"
                        />
                      ) : null}
                      {x.uid ? (
                        <ProfileLink
                          className="tableLink"
                          to={`/player/${x.uid}`}
                          state={{ seasonYear: seasonYear ?? x.rowSeasonYear }}
                        >
                          {x.playerName || "Unknown"}
                        </ProfileLink>
                      ) : (
                        <span className="tableNonInteractiveText">{x.playerName || "Unknown"}</span>
                      )}
                    </span>
                  </td>
                  <td className="centerCol">{x.cls || ""}</td>
                  <td className="centerCol">{x.pos || ""}</td>
                  <td className="awardWinnersStatsCell">
                    {summary.length ? (
                      <div className="awardWinnersStats">
                        {summary.map((s, idx) => (
                          <span className="awardWinnersStat" key={`${s.label}-${idx}`}>
                            <span className="awardWinnersStatValue">{s.value}</span>
                            <span className="tableStatLabel">{s.label}</span>
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </td>
                </tr>
              );
            })
          ) : (
            <tr>
              <td colSpan={isSingleAwardMode ? 7 : 6}><span className="kicker">No awards match those filters.</span></td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function formatAwardWinnerStat(value, label) {
  if (value === null || value === undefined || value === "") return "";
  const text = String(value);
  const match = text.match(/^(-?)(\d+)(\.\d+)?$/);
  if (!match) return text;
  const [, sign, integer, fraction = ""] = match;
  const groupedInteger = integer.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const formatted = `${sign}${groupedInteger}${fraction}`;
  return label.endsWith("%") ? `${formatted}%` : formatted;
}

export function AwardShowcase({ filteredAwards, awardLogoMap, overrideByTgid, logoByTgid, seasonYear }) {
  return (
    <div className="awardShowcaseGrid" style={{ marginTop: 12 }}>
      {filteredAwards.length ? (
        (() => {
          const heisman = filteredAwards.find((x) => isHeismanAwardName(String(x.row?.awardName ?? ""))) || null;
          const rest = filteredAwards.filter((x) => !isHeismanAwardName(String(x.row?.awardName ?? "")));

          const renderCard = (x, extraClassName) => {
            const awardName = String(x.row?.awardName ?? "").trim();
            const awardUrl = awardLogoMap.get(awardName.toLowerCase()) || null;
            const isHeisman = isHeismanAwardName(awardName);
            const logoUrl =
              x.teamId ? overrideByTgid.get(x.teamId) || logoByTgid.get(x.teamId) || null : null;

            const { stats } = x.statsRow ? awardStatsForPlayerRow(x.statsRow) : { stats: [] };
            const statPills = (stats || []).filter(Boolean).slice(0, 10);

            return (
              <div
                key={`${x.row.awardKey}|${x.uid || x.pgid}`}
                className={[
                  "awardShowcaseCard",
                  isHeisman ? "isHeisman" : "",
                  extraClassName || "",
                ].filter(Boolean).join(" ")}
              >
                <div className="awardShowcaseLeft">
                  {awardUrl ? (
                    <img
                      className="awardShowcaseImage"
                      src={awardUrl}
                      alt={awardName}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="awardShowcaseImageFallback">{awardShortLabel(awardName) || "Award"}</div>
                  )}
                </div>
                <div className="awardShowcaseRight">
                  <div className="awardShowcaseTitleRow">
                    <Link
                      className="tableLink awardShowcaseTitle selectableText"
                      to={`/award/${encodeURIComponent(awardName)}`}
                    >
                      {awardName}
                    </Link>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <div className="badge">{seasonYear == null ? (x.rowSeasonYear ?? "-") : seasonYear}</div>
                    </div>
                  </div>

                  <div className="awardShowcasePlayerRow">
                    <div className="awardShowcasePlayer">
                      {x.uid ? (
                        <ProfileLink to={`/player/${x.uid}`} state={{ seasonYear: seasonYear ?? x.rowSeasonYear }}>
                          {x.playerName || "Unknown"}
                        </ProfileLink>
                      ) : (
                        <span>{x.playerName || "Unknown"}</span>
                      )}
                      {x.pos ? <span className="badge" style={{ marginLeft: 10 }}>{x.pos}</span> : null}
                      {x.cls ? <span className="badge" style={{ marginLeft: 6 }}>{x.cls}</span> : null}
                    </div>
                  </div>

                  <div className="awardShowcaseTeamRow">
                    {logoUrl ? (
                      <img
                        className="awardShowcaseTeamLogo"
                        src={logoUrl}
                        alt=""
                        loading="lazy"
                        referrerPolicy="no-referrer"
                      />
                    ) : null}
                    <div className="kicker" style={{ margin: 0 }}>{x.teamName || ""}</div>
                  </div>

                  <div className="awardShowcaseStats">
                    {statPills.length ? (
                      statPills.map((s) => (
                        <span key={s.key} className="awardStatPill">
                          <span className="awardStatLabel">{s.label}</span>
                          <span className="awardStatValue">{s.value}</span>
                        </span>
                      ))
                    ) : (
                      <span className="kicker">No season stats found for this player.</span>
                    )}
                  </div>
                </div>
              </div>
            );
          };

          return (
            <>
              {heisman ? renderCard(heisman, "heismanHero") : null}
              {rest.map((x) => renderCard(x, ""))}
            </>
          );
        })()
      ) : (
        <p className="kicker">No awards match those filters.</p>
      )}
    </div>
  );
}

export function AllAmericanTables({ allAmericanTypeTables, aaScopeFilter, selectedAllAmericanConferenceName, seasonYear }) {
  return (
    <div style={{ marginTop: 10 }}>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
          gap: 12,
          alignItems: "start",
        }}
      >
        {allAmericanTypeTables.map(({ typeLabel, rows }) => {
          const typePrefix = typeLabel.startsWith("1st") ? "1st" : typeLabel.startsWith("2nd") ? "2nd" : "Freshman";
          const isNational = aaScopeFilter === "National";
          const header = !isNational ? `${typePrefix} All-${selectedAllAmericanConferenceName || "Conference"}` : typeLabel;
          const headerText = String(header || "").toUpperCase();

          const headerBg =
            typeLabel.startsWith("1st") ? "rgba(212, 175, 55, 0.26)" :
              typeLabel.startsWith("2nd") ? "rgba(192, 192, 192, 0.22)" :
                "rgba(205, 127, 50, 0.22)";
          const headerBorder =
            typeLabel.startsWith("1st") ? "rgba(212, 175, 55, 0.42)" :
              typeLabel.startsWith("2nd") ? "rgba(192, 192, 192, 0.38)" :
                "rgba(205, 127, 50, 0.38)";

          return (
            <div key={typeLabel} className="tableWrap" tabIndex={0} style={{ marginTop: 0 }}>
              <table className="table">
                <thead>
                  <tr style={{ background: headerBg }}>
                    <th
                      colSpan={3}
                      style={{
                        textAlign: "center",
                        textTransform: "uppercase",
                        letterSpacing: 0.6,
                        fontWeight: "var(--app-table-header-font-weight)",
                        borderBottomColor: headerBorder,
                      }}
                    >
                      {headerText}
                    </th>
                  </tr>
                  <tr>
                    <th>PLAYER</th>
                    <th style={{ width: 70 }}>POS</th>
                    <th style={{ width: 70 }}>YR</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length ? (
                    rows.map((x) => (
                      <tr key={`${typeLabel}|${x.row.pgid}|${x.row.cgid}|${x.row.ttyp}|${x.uid || "na"}`}>
                        <td>
                          {x.uid ? (
                            <ProfileLink className="tableLink" to={`/player/${x.uid}`} state={{ seasonYear }}>
                              <span className="tableLogoLabel">
                                {x.teamLogoUrl ? (
                                  <img
                                    src={x.teamLogoUrl}
                                    alt=""
                                    loading="lazy"
                                    referrerPolicy="no-referrer"
                                    style={{ width: 18, height: 18, objectFit: "contain" }}
                                  />
                                ) : null}
                                <span>{x.playerName || "Unknown"}</span>
                              </span>
                            </ProfileLink>
                          ) : (
                            <span className="tableLogoLabel">
                              {x.teamLogoUrl ? (
                                <img
                                  src={x.teamLogoUrl}
                                  alt=""
                                  loading="lazy"
                                  referrerPolicy="no-referrer"
                                  style={{ width: 18, height: 18, objectFit: "contain" }}
                                />
                              ) : null}
                              <span className="tableNonInteractiveText">{x.playerName || "Unknown"}</span>
                            </span>
                          )}
                        </td>
                        <td>{x.pos || ""}</td>
                        <td>{x.cls || ""}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={3}><span className="kicker">No All-Americans match those filters.</span></td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          );
        })}
      </div>
    </div>
  );
}
