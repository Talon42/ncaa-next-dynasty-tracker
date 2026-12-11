import ProfileLink from "../../components/football/ProfileLink";
import TeamCell from "../../components/football/TeamCell";

export default function PollRankingsTable({ sortedRows }) {
  return (
    <div className="tableWrap" tabIndex={0}>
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
                  <ProfileLink to={`/team/${r.tgid}`} style={{ color: "inherit", textDecoration: "none" }}>
                    <TeamCell name={r.name} logoUrl={r.logoUrl} />
                  </ProfileLink>
                </td>
                <td data-label="W/L">{r.recordText}</td>
                <td data-label="Bowl">
                  {r.bowlName ? (
                    <ProfileLink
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
                    </ProfileLink>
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
