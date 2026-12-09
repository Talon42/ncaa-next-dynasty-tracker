import { approvalLabel } from "./coachApproval";
import BrandedProfileHeader from "../../components/football/BrandedProfileHeader";
import { useParams } from "react-router-dom";
import CoachHonors from "./CoachHonors";
import CoachTendencies from "./CoachTendencies";
import CoachHistoryTable from "./CoachHistoryTable";
import useCoachProfileData from "./useCoachProfileData";

function PrestigeStars({ value }) {
  const n = Number(value);
  if (!Number.isFinite(n)) return null;

  const clamped = Math.max(1, Math.min(6, Math.trunc(n)));
  if (clamped <= 0) return null;

  return (
    <div className="coachPrestigeStars"
      title={`Prestige: ${clamped}/6`}
      aria-label={`Prestige ${clamped} out of 6`}
    >
      {"★".repeat(clamped)}
    </div>
  );
}

export default function Coach() {
  const { ccid } = useParams();
  const coachId = String(ccid ?? "");

  const {
    dynastyId, header, seasonRows, trophyWins, tendencyScale, coachStats, coachApproval, teamStats, coachQuote,
  } = useCoachProfileData(coachId);
  const coachQuoteText = String(coachQuote ?? "")
    .trim()
    .replace(/^["“”'‘’]+|["“”'‘’]+$/g, "")
    .trim();

  if (!dynastyId) {
    return (
      <div>
        <p className="kicker">No dynasty loaded. Select a dynasty from the sidebar.</p>
      </div>
    );
  }

  if (!seasonRows.length) {
    return (
      <div>
        <p className="kicker">No coach data found for this dynasty.</p>
      </div>
    );
  }

  return (
    <div className="coachProfilePage">
      <BrandedProfileHeader
        teamName={header.teamName}
        logoUrl={header.teamLogo}
        logoAlt={header.teamName}
        identity={(
          <>
            <p className="brandedProfileSchoolContext">{header.teamName || "Coach Profile"}</p>
            <h2 className="brandedProfileName">{header.name || ("Coach " + coachId)}</h2>
            <div className="brandedProfileMeta">
              <span>Coach</span>
              {coachStats.coachAge != null ? <span>Age {coachStats.coachAge}</span> : null}
            </div>
            {coachQuoteText ? <div className="brandedProfileMeta coachProfileQuote">{"“"}{coachQuoteText}{"”"}</div> : null}
          </>
        )}
        status={(
          <div className="coachProfileHeaderStatus">
            <span className="coachPrestigeLabel">Prestige</span>
            <PrestigeStars value={header.prestige} />
            {(() => {
              const meta = approvalLabel(coachApproval);
              return (
                <div className="coachJobSecurity">
                  <span
                    className="coachJobSecurityValue"
                    title={"Job Security: " + meta.text}
                    aria-label={"Job security: " + meta.text}
                    style={{ color: meta.color }}
                  >
                    {meta.text}
                  </span>
                </div>
              );
            })()}
          </div>
        )}
      />
      <div className="coachProfileCardsRow">
        <div className="card profileSection coachProfileCard coachCareerSummaryCard">
          <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: 10 }}>
            <div className="kicker infoCardTitle profileSectionTitle">
              Career Summary
            </div>
          </div>
          <div className="profileSectionDivider" style={{ height: 1, background: "var(--border)", marginBottom: 12 }} />
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
              gridTemplateRows: "repeat(2, minmax(0, 1fr))",
              rowGap: 24,
              columnGap: 12,
              placeItems: "center",
              alignContent: "space-between",
              justifyContent: "space-between",
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center" }}>
              <div className="kicker infoCardTitle">Career Record</div>
              <div className="infoCardValue">
                {coachStats.careerWins ?? "-"}-{coachStats.careerLosses ?? "-"}
              </div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center" }}>
              <div className="kicker infoCardTitle">Postseason Record</div>
              <div className="infoCardValue">
                {coachStats.postseasonWins ?? "-"}-{coachStats.postseasonLosses ?? "-"}
              </div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center" }}>
              <div className="kicker infoCardTitle">Top-25 Record</div>
              <div className="infoCardValue">
                {coachStats.top25Wins ?? "-"}-{coachStats.top25Losses ?? "-"}
              </div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center" }}>
              <div className="kicker infoCardTitle">Winning Seasons</div>
              <div className="infoCardValue">{coachStats.winningSeasons ?? "-"}</div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center" }}>
              <div className="kicker infoCardTitle">Conf Titles</div>
              <div className="infoCardValue">{coachStats.conferenceTitles ?? "-"}</div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center" }}>
              <div className="kicker infoCardTitle">Nat Titles</div>
              <div className="infoCardValue">{coachStats.nationalTitles ?? "-"}</div>
            </div>
          </div>
          <div style={{ height: 16 }} />
          <div className="kicker infoCardTitle profileSectionTitle" style={{ marginBottom: 10 }}>
            Team
          </div>
          <div className="profileSectionDivider" style={{ height: 1, background: "var(--border)", marginBottom: 12 }} />
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 12 }}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
              <div className="kicker infoCardTitle">Years with Team</div>
              <div className="infoCardValue">{teamStats.yearsWithTeam ?? "-"}</div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
              <div className="kicker infoCardTitle">Record</div>
              <div className="infoCardValue">
                {teamStats.teamWins ?? "-"}-{teamStats.teamLosses ?? "-"}
              </div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
              <div className="kicker infoCardTitle">Postseason Record</div>
              <div className="infoCardValue">
                {teamStats.postseasonWins ?? "-"}-{teamStats.postseasonLosses ?? "-"}
              </div>
            </div>
          </div>
        </div>

        <CoachHonors trophyWins={trophyWins} />

        <CoachTendencies coachStats={coachStats} tendencyScale={tendencyScale} />
      </div>

      <h3 className="statsGroupTitle coachHistoryHeading">Coaching History</h3>
      <CoachHistoryTable seasonRows={seasonRows} />
    </div>
  );
}
