import { approvalLabel } from "./coachApproval";
import BrandedProfileHeader from "../../components/football/BrandedProfileHeader";
import { useParams } from "react-router-dom";
import ProfileMetric from "../../components/football/ProfileMetric";
import CoachHonors from "./CoachHonors";
import CoachTendencies from "./CoachTendencies";
import { deepestPostseasonResult } from "./coachPostseasonResult";
import CoachHistoryTable from "./CoachHistoryTable";
import useCoachProfileData from "./useCoachProfileData";
import StarGlyphs from "../../components/football/StarGlyphs";

function PrestigeStars({ value }) {
  const n = Number(value);
  if (!Number.isFinite(n)) return null;

  const clamped = Math.max(1, Math.min(6, Math.trunc(n)));
  if (clamped <= 0) return null;

  return <StarGlyphs count={clamped} ariaLabel={`Prestige ${clamped} out of 6`}
    title={`Prestige: ${clamped}/6`} profile />;
}

export default function Coach({ inModal = false }) {
  const { ccid } = useParams();
  const coachId = String(ccid ?? "");

  const {
    dynastyId, header, seasonRows, trophyWins, tendencyScale, coachStats, coachApproval, teamStats, coachQuote,
  } = useCoachProfileData(coachId);
  const coachQuoteText = String(coachQuote ?? "")
    .trim()
    .replace(/^[\u0022\u201C\u201D\u0027\u2018\u2019]+|[\u0022\u201C\u201D\u0027\u2018\u2019]+$/g, "")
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

  const historyRows = inModal ? seasonRows.map((row) => {
    const result = deepestPostseasonResult(row.postseason);
    return { ...row, postseason: result ? [result] : [] };
  }) : seasonRows;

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
              {header.contract ? <span>Contract: Year {header.contract.year} of {header.contract.totalYears}</span> : null}
            </div>
            {coachQuoteText ? <div className="brandedProfileMeta coachProfileQuote">{"\u201C"}{coachQuoteText}{"\u201D"}</div> : null}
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
            <div className="profileSectionTitle">Career Summary</div>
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
            <ProfileMetric label="Career Record" value={`${coachStats.careerWins ?? "-"}-${coachStats.careerLosses ?? "-"}`} />
            <ProfileMetric label="Postseason Record" value={`${coachStats.postseasonWins ?? "-"}-${coachStats.postseasonLosses ?? "-"}`} />
            <ProfileMetric label="Top-25 Record" value={`${coachStats.top25Wins ?? "-"}-${coachStats.top25Losses ?? "-"}`} />
            <ProfileMetric label="Winning Seasons" value={coachStats.winningSeasons ?? "-"} />
            <ProfileMetric label="Conf Titles" value={coachStats.conferenceTitles ?? "-"} />
            <ProfileMetric label="Nat Titles" value={coachStats.nationalTitles ?? "-"} />
          </div>
          <div style={{ height: 16 }} />
          <div className="profileSectionTitle" style={{ marginBottom: 10 }}>Team Summary</div>
          <div className="profileSectionDivider" style={{ height: 1, background: "var(--border)", marginBottom: 12 }} />
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 12 }}>
            <ProfileMetric label="Years with Team" value={teamStats.yearsWithTeam ?? "-"} />
            <ProfileMetric label="Record" value={`${teamStats.teamWins ?? "-"}-${teamStats.teamLosses ?? "-"}`} />
            <ProfileMetric label="Postseason Record" value={`${teamStats.postseasonWins ?? "-"}-${teamStats.postseasonLosses ?? "-"}`} />
          </div>
        </div>

        <CoachHonors trophyWins={trophyWins} />

        <CoachTendencies coachStats={coachStats} tendencyScale={tendencyScale} />
      </div>

      <h3 className="profileSectionTitle coachHistoryHeading">Coaching History</h3>
      <CoachHistoryTable seasonRows={historyRows} />
    </div>
  );
}
