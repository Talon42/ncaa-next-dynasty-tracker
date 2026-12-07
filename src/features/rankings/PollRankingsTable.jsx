import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

export const FALLBACK_LOGO =
  "https://raw.githubusercontent.com/Talon42/ncaa-next-26/refs/heads/main/textures/SLUS-21214/replacements/general/conf-logos/a12c6273bb2704a5-9cc5a928efa767d0-00005993.png";

function TeamCell({ name, logoUrl }) {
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

export default function PollRankingsTable({ sortedRows }) {
  return (
    <div className="tableWrap">
      <table className="table">
        <thead>
          <tr>
            <th style={{ width: 110 }}>RANK</th>
            <th>TEAM</th>
            <th style={{ width: 120 }}>RECORD</th>
            <th>BOWL</th>
            <th style={{ width: 110 }}>BOWL RESULT</th>
          </tr>
        </thead>
        <tbody>
          {sortedRows.map((r) => {
            return (
              <tr key={`${r.tgid}-${r.name}`}>
                <td data-label="Rank">
                  {r.rank ?? "-"}
                </td>
                <td data-label="Team">
                  <Link to={`/team/${r.tgid}`} style={{ color: "inherit", textDecoration: "none" }}>
                    <TeamCell name={r.name} logoUrl={r.logoUrl} />
                  </Link>
                </td>
                <td data-label="W/L">{r.recordText}</td>
                <td data-label="Bowl">
                  {r.bowlName ? (
                    <Link
                      to={`/postseason/bowl?name=${encodeURIComponent(r.bowlName)}`}
                      className="tableLink tableLogoLabel"
                      title="View bowl results"
                    >
                      {r.bowlLogoUrl ? (
                        <img
                          className="postseasonBowlLogo"
                          src={r.bowlLogoUrl}
                          alt=""
                          loading="lazy"
                          referrerPolicy="no-referrer"
                        />
                      ) : null}
                      <span>{r.bowlName}</span>
                    </Link>
                  ) : (
                    "-"
                  )}
                </td>
                <td data-label="Bowl W/L">{r.bowlResult || "-"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
