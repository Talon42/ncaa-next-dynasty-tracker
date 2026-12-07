import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

function TeamCell({ FALLBACK_LOGO, name, logoUrl }) {
  const [src, setSrc] = useState(logoUrl || FALLBACK_LOGO);

  useEffect(() => {
    setSrc(logoUrl || FALLBACK_LOGO);
  }, [logoUrl]);

  return (
    <div className="teamCell">
      <img
        className="teamLogo"
        src={src}
        alt=""
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => {
          if (src !== FALLBACK_LOGO) setSrc(FALLBACK_LOGO);
        }}
      />
      <span>{name}</span>
    </div>
  );
}

function OutcomeBadge({ outcome }) {
  if (!outcome) return null;

  const color = outcome === "W" ? "green" : outcome === "L" ? "red" : "inherit";
  const title = outcome === "W" ? "Win" : outcome === "L" ? "Loss" : "Tie";

  return (
    <span
      title={title}
      style={{
        display: "inline-block",
        minWidth: 16,
        fontWeight: 700,
        marginRight: 8,
        color,
      }}
    >
      {outcome}
    </span>
  );
}

export function TeamSeasonResults({ seasonSections, lastPostseasonWinFor, recordTextForYear, FALLBACK_LOGO }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      {seasonSections.map((sec) => (
        <div key={sec.seasonYear} className="card" style={{ padding: 14 }}>
          {(() => {
            const champ = lastPostseasonWinFor(sec.rows);
            return (
              <h3 style={{ marginTop: 0, marginBottom: 10 }}>
                {sec.seasonYear} ({recordTextForYear(sec.seasonYear)})
                {champ ? (
                  <span className="champBadge">
                    {champ.bowlLogoUrl ? (
                      <img src={champ.bowlLogoUrl} alt="" loading="lazy" referrerPolicy="no-referrer" />
                    ) : null}
                    {champ.bowlName}
                  </span>
                ) : null}
              </h3>
            );
          })()}

          <div className="tableWrap">
            <table className="table">
              <thead>
                <tr>
                  <th style={{ width: 80 }}>Week</th>
                  <th>Opponent</th>
                  <th style={{ width: 180 }}>Result</th>
                </tr>
              </thead>
              <tbody>
                {sec.rows.map((r, idx) => (
                  <tr key={`${sec.seasonYear}-${r.week}-${idx}`}>
                    <td data-label="Week">{r.week}</td>
                    <td data-label="Opponent">
                      {r.bowlName ? (
                        <div className="postseasonMeta">
                          {r.bowlLogoUrl ? (
                            <img src={r.bowlLogoUrl} alt="" loading="lazy" referrerPolicy="no-referrer" />
                          ) : null}
                          <span>{r.bowlName}</span>
                        </div>
                      ) : null}
                      {/* FIX: enforce horizontal layout so vs/@ never stacks above logo */}
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <span
                          style={{
                            width: 22,
                            textAlign: "center",
                            fontWeight: 400,
                            opacity: 0.9,
                          }}
                          title={r.isHome ? "Home game" : "Away game"}
                        >
                          {r.isHome ? "vs" : "@"}
                        </span>

                        <Link
                          to={`/team/${r.oppTgid}`}
                          style={{
                            color: "inherit",
                            textDecoration: "none",
                            display: "inline-block",
                          }}
                          title="View opponent team page"
                        >
                          <TeamCell FALLBACK_LOGO={FALLBACK_LOGO} name={r.oppName} logoUrl={r.oppLogo} />
                        </Link>
                      </div>
                    </td>
                    <td data-label="Result">
                      <OutcomeBadge outcome={r.outcome} />
                      {r.result}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </div>
  );
}

export function TeamResultsTable({ rows, FALLBACK_LOGO }) {
  return (
    <div className="tableWrap">
      <table className="table">
        <thead>
          <tr>
            <th style={{ width: 80 }}>Week</th>
            <th>Opponent</th>
            <th style={{ width: 180 }}>Result</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, idx) => (
            <tr key={`${r.week}-${idx}`}>
              <td data-label="Week">{r.week}</td>
              <td data-label="Opponent">
                {r.bowlName ? (
                  <div className="postseasonMeta">
                    {r.bowlLogoUrl ? (
                      <img src={r.bowlLogoUrl} alt="" loading="lazy" referrerPolicy="no-referrer" />
                    ) : null}
                    <span>{r.bowlName}</span>
                  </div>
                ) : null}
                {/* FIX: enforce horizontal layout so vs/@ never stacks above logo */}
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span
                    style={{
                      width: 22,
                      textAlign: "center",
                      fontWeight: 400,
                      opacity: 0.9,
                    }}
                    title={r.isHome ? "Home game" : "Away game"}
                  >
                    {r.isHome ? "vs" : "@"}
                  </span>

                  <Link
                    to={`/team/${r.oppTgid}`}
                    style={{
                      color: "inherit",
                      textDecoration: "none",
                      display: "inline-block",
                    }}
                    title="View opponent team page"
                  >
                    <TeamCell FALLBACK_LOGO={FALLBACK_LOGO} name={r.oppName} logoUrl={r.oppLogo} />
                  </Link>
                </div>
              </td>
              <td data-label="Result">
                <OutcomeBadge outcome={r.outcome} />
                {r.result}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
