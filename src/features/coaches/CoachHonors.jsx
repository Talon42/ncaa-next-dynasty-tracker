import { Fragment } from "react";
import { Link } from "react-router-dom";

export default function CoachHonors({ trophyWins }) {
  return (
    <div className="card profileSection coachProfileCard coachTrophyRoomCard playerProfileTrophyStrip">
      <div className="playerProfileTrophyTitle profileSectionTitle" style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: 10 }}>
        <div className="kicker infoCardTitle">
          Trophy Room
        </div>
      </div>
      <div className="playerProfileTrophyDividerCompact profileSectionDivider" style={{ height: 1, background: "var(--border)", marginBottom: 12 }} />

      {!trophyWins.length ? (
        <p className="kicker infoCardValue" style={{ margin: 0 }}>
          No postseason wins yet.
        </p>
      ) : (
        <div className="playerProfileTrophyContent" style={{ display: "flex" }}>
          <div className="coachTrophyBadges" style={{ display: "flex", flexWrap: "wrap", gap: 10, paddingLeft: 2, paddingRight: 2 }}>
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

              const size = 42;
              const renderBadge = ({ key, title, logoUrl, isNationalChampionship, style, to }) => {
                const champBorder = "rgba(216,180,90,0.95)";
                const badge = (
                  <div
                    title={title}
                    style={{
                      width: size,
                      height: size,
                      borderRadius: 999,
                      overflow: "hidden",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      position: "relative",
                      background: isNationalChampionship
                        ? "linear-gradient(135deg, rgba(216,180,90,0.24), rgba(255,255,255,0.06))"
                        : "var(--panel-elevated)",
                      border: isNationalChampionship ? `1px solid ${champBorder}` : "1px solid var(--border)",
                      boxShadow: isNationalChampionship
                        ? "0 0 0 1px rgba(216,180,90,0.55), 0 2px 10px rgba(216,180,90,0.25), 0 2px 8px rgba(0,0,0,0.25)"
                        : "0 2px 8px rgba(0,0,0,0.25)",
                      flex: "0 0 auto",
                      ...(to ? { cursor: "pointer" } : null),
                      ...style,
                    }}
                  >
                    {logoUrl ? (
                      <img
                        src={logoUrl}
                        alt=""
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        style={{ width: "100%", height: "100%", objectFit: "contain", padding: 6 }}
                      />
                    ) : (
                      <span style={{ fontWeight: "var(--app-font-weight)", letterSpacing: 0.5 }}>W</span>
                    )}
                  </div>
                );

                if (!to) {
                  return <Fragment key={key}>{badge}</Fragment>;
                }

                return (
                  <Link
                    key={key}
                    to={to}
                    title={title}
                    aria-label={title}
                    style={{ textDecoration: "none", display: "inline-flex" }}
                  >
                    {badge}
                  </Link>
                );
              };

              const nodes = [];

              for (const groupKey of order) {
                const list = byKey.get(groupKey) || [];
                if (list.length <= 3) {
                  list.forEach((t, idx) => {
                    const label = `${t.seasonYear} - ${t.bowlName || "Postseason Win"}`;
                    nodes.push(
                      renderBadge({
                        key: `${groupKey}-${t.seasonYear}-${t.week}-${idx}`,
                        title: label,
                        logoUrl: t.bowlLogoUrl,
                        isNationalChampionship: Boolean(t.isNationalChampionship),
                        to: t.bowlName ? `/postseason/bowl?name=${encodeURIComponent(t.bowlName)}` : "",
                      })
                    );
                  });
                  continue;
                }

                const first = list[0];
                const isNationalChampionship = list.some((t) => t.isNationalChampionship);
                const seasonLabels = Array.from(
                  new Set(
                    list
                      .map((t) => Number(t.seasonYear))
                      .filter((y) => Number.isFinite(y))
                  )
                ).sort((a, b) => a - b);
                const seasonText = seasonLabels.length ? ` - ${seasonLabels.join(", ")}` : "";
                const title = `${first.bowlName || "Postseason Win"} (x${list.length})${seasonText}`;
                const offset = 12;

                nodes.push(
                  <div
                    key={`${groupKey}-stack`}
                    title={title}
                    style={{
                      position: "relative",
                      width: size + offset * 2,
                      height: size,
                      flex: "0 0 auto",
                    }}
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
