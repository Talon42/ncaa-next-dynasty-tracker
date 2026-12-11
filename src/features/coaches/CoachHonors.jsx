import ProfileLink from "../../components/football/ProfileLink";
import ProfileTrophyBadge from "../../components/football/ProfileTrophyBadge";
import {
  actualSeasonLabel,
  actualSeasonYear,
  compactSeasonRange,
  uniqueActualSeasonYears,
} from "./coachTrophySeasons";

export default function CoachHonors({ trophyWins }) {
  return (
    <div className="card profileSection coachProfileCard coachTrophyRoomCard profileTrophyRoom">
      <div className="profileTrophyRoomTitle profileSectionTitle" style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: 10 }}>
        <div className="profileSectionTitle">Trophy Room</div>
      </div>
      <div className="profileTrophyDivider profileSectionDivider" style={{ height: 1, background: "var(--border)", marginBottom: 12 }} />

      {!trophyWins.length ? (
        <p className="kicker infoCardValue" style={{ margin: 0 }}>
          No postseason wins yet.
        </p>
      ) : (
        <div className="profileTrophyContent" style={{ display: "flex" }}>
          <div className="profileTrophyBadges" style={{ display: "flex", flexWrap: "wrap", gap: 10, paddingLeft: 2, paddingRight: 2 }}>
            {(() => {
              const order = [];
              const byKey = new Map();

              for (const t of trophyWins) {
                const key = t.bowlLogoUrl || t.bowlName || "W";
                if (!byKey.has(key)) {
                  byKey.set(key, []);
                  order.push(key);
                }
                byKey.get(key).push(t);
              }

              const size = 56;
              const renderBadge = ({ key, title, logoUrl, isNationalChampionship, seasonLabel, style, to }) => {
                if (!to) {
                  return (
                    <ProfileTrophyBadge
                      key={key}
                      title={title}
                      logoUrl={logoUrl}
                      label="W"
                      featured={isNationalChampionship}
                      seasonLabel={seasonLabel}
                      size={size}
                      style={style}
                    />
                  );
                }

                return (
                  <ProfileLink
                    key={key}
                    to={to}
                    title={title}
                    aria-label={title}
                    style={{ textDecoration: "none", display: "inline-flex", ...style }}
                  >
                    <ProfileTrophyBadge
                      title={title}
                      logoUrl={logoUrl}
                      label="W"
                      featured={isNationalChampionship}
                      seasonLabel={seasonLabel}
                      size={size}
                    />
                  </ProfileLink>
                );
              };

              const nodes = [];

              for (const groupKey of order) {
                const list = byKey.get(groupKey) || [];
                if (list.length <= 3) {
                  list.forEach((t, idx) => {
                    const seasonYear = actualSeasonYear(t.seasonYear);
                    const label = `${seasonYear == null ? "" : `${seasonYear} - `}${t.bowlName || "Postseason Win"}`;
                    nodes.push(
                      renderBadge({
                        key: `${groupKey}-${t.seasonYear}-${t.week}-${idx}`,
                        title: label,
                        logoUrl: t.bowlLogoUrl,
                        isNationalChampionship: Boolean(t.isNationalChampionship),
                        seasonLabel: actualSeasonLabel(t.seasonYear),
                        to: t.bowlName ? `/postseason/bowl?name=${encodeURIComponent(t.bowlName)}` : "",
                      })
                    );
                  });
                  continue;
                }

                const first = list[0];
                const isNationalChampionship = list.some((t) => t.isNationalChampionship);
                const seasonLabels = uniqueActualSeasonYears(list.map((t) => t.seasonYear));
                const seasonText = seasonLabels.length ? ` - ${seasonLabels.join(", ")}` : "";
                const seasonRange = compactSeasonRange(seasonLabels);
                const title = `${first.bowlName || "Postseason Win"} (x${list.length})${seasonText}`;
                const offset = 12;

                nodes.push(
                  <div
                    key={`${groupKey}-stack`}
                    className="coachTrophyStack"
                    title={title}
                    style={{
                      position: "relative",
                      width: "max-content",
                      height: "auto",
                      flex: "0 0 auto",
                    }}
                  >
                    <div
                      className="coachTrophyStackBadges"
                      style={{ position: "relative", width: size + offset * 2, height: size, flex: `0 0 ${size}px` }}
                    >
                      {renderBadge({
                        key: `${groupKey}-stack-1`,
                        title,
                        logoUrl: first.bowlLogoUrl,
                        isNationalChampionship,
                        style: {
                          position: "absolute",
                          left: 0,
                          top: 0,
                          opacity: 0.65,
                        },
                        to: first.bowlName
                          ? `/postseason/bowl?name=${encodeURIComponent(first.bowlName)}`
                          : "",
                      })}
                      {renderBadge({
                        key: `${groupKey}-stack-2`,
                        title,
                        logoUrl: first.bowlLogoUrl,
                        isNationalChampionship,
                        style: {
                          position: "absolute",
                          left: offset,
                          top: 0,
                          opacity: 0.85,
                        },
                        to: first.bowlName
                          ? `/postseason/bowl?name=${encodeURIComponent(first.bowlName)}`
                          : "",
                      })}
                      {renderBadge({
                        key: `${groupKey}-stack-3`,
                        title,
                        logoUrl: first.bowlLogoUrl,
                        isNationalChampionship,
                        style: {
                          position: "absolute",
                          left: offset * 2,
                          top: 0,
                        },
                        to: first.bowlName
                          ? `/postseason/bowl?name=${encodeURIComponent(first.bowlName)}`
                          : "",
                      })}
                      <div
                        style={{
                          position: "absolute",
                          right: -6,
                          top: -6,
                          padding: "2px 6px",
                          borderRadius: 999,
                          fontSize: 12,
                          fontWeight: "var(--app-font-weight)",
                          background: "var(--panel-elevated)",
                          color: "white",
                          border: "1px solid var(--border)",
                        }}
                        aria-hidden="true"
                      >
                        x{list.length}
                      </div>
                    </div>
                    {seasonRange ? <span className="profileTrophyBadgeSeason">{seasonRange}</span> : null}
                  </div>
                );
              }

              return nodes;
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
