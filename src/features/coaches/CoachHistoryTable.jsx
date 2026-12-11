import ProfileLink from "../../components/football/ProfileLink";
import { TEAM_LOGO_FALLBACK as FALLBACK_LOGO } from "../../components/football/teamLogoFallback";

export default function CoachHistoryTable({ seasonRows }) {
  return (
    <div className="tableWrap coachHistoryTable" tabIndex={0}>
      <table className="table">
        <thead>
          <tr>
            <th style={{ width: 100 }}>YEAR</th>
            <th>TEAM</th>
            <th style={{ width: 120 }} className="statCol">RECORD</th>
            <th style={{ width: 120 }} className="statCol">CONF RECORD</th>
          <th style={{ width: 90 }} className="statCol">TOP 25</th>
          <th>POSTSEASON</th>
          </tr>
        </thead>
        <tbody>
          {seasonRows.map((r) => (
            <tr key={`${r.seasonYear}-${r.teamName}`}>
              <td data-label="Year">{r.seasonYear}</td>
              <td data-label="Team">
                <ProfileLink
                  to={`/team/${r.tgid}?season=${encodeURIComponent(String(r.seasonYear))}`}
                  style={{ color: "inherit", textDecoration: "none" }}
                >
                  <div className="teamCell">
                    <img
                      className="teamLogo"
                      src={r.teamLogo}
                      alt=""
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        if (e.currentTarget.src !== FALLBACK_LOGO) e.currentTarget.src = FALLBACK_LOGO;
                      }}
                    />
                    <span>{r.teamName}</span>
                  </div>
                </ProfileLink>
              </td>
              <td data-label="Record" className="statCol">{r.record}</td>
              <td data-label="Conf Record" className="statCol">{r.confRecord}</td>
            <td data-label="Top 25" className="statCol">{r.top25Rank ?? "-"}</td>
            <td data-label="Postseason">
                {r.postseason.length ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {r.postseason.map((p, idx) => (
                      <ProfileLink
                        key={`${r.seasonYear}-${idx}`}
                        to={`/postseason/bowl?name=${encodeURIComponent(String(p.bowlName ?? ""))}`}
                        title={String(p.bowlName ?? "")}
                        style={{ color: "inherit", textDecoration: "none" }}
                      >
                        <div className="postseasonMeta">
                        {p.bowlLogoUrl ? (
                          <img src={p.bowlLogoUrl} alt="" loading="lazy" referrerPolicy="no-referrer" />
                        ) : null}
                        <span>{p.bowlName}</span>
                        {p.outcome ? (
                          <span
                            style={{
                              fontWeight: 700,
                              marginLeft: 8,
                              color: p.outcome === "W" ? "#4caf50" : p.outcome === "L" ? "#d30000" : "inherit",
                            }}
                          >
                            {p.outcome}
                          </span>
                        ) : null}
                        </div>
                      </ProfileLink>
                    ))}
                  </div>
                ) : (
                  <span className="kicker">-</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
