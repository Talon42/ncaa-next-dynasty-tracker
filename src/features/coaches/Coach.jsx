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

  const careerMetrics = [
    [inModal ? "Record" : "Career Record", `${coachStats.careerWins ?? "-"}-${coachStats.careerLosses ?? "-"}`],
    [inModal ? "Postseason" : "Postseason Record", `${coachStats.postseasonWins ?? "-"}-${coachStats.postseasonLosses ?? "-"}`],
    [inModal ? "Top 25" : "Top-25 Record", `${coachStats.top25Wins ?? "-"}-${coachStats.top25Losses ?? "-"}`],
    ["Winning Seasons", coachStats.winningSeasons ?? "-"],
    ["Conf Titles", coachStats.conferenceTitles ?? "-"],
    ["Nat Titles", coachStats.nationalTitles ?? "-"],
  ];
  const teamMetrics = [
    ["Years with Team", teamStats.yearsWithTeam ?? "-"],
    ["Record", `${teamStats.teamWins ?? "-"}-${teamStats.teamLosses ?? "-"}`],
    [inModal ? "Postseason" : "Postseason Record", `${teamStats.postseasonWins ?? "-"}-${teamStats.postseasonLosses ?? "-"}`],
  ];
  const renderMetrics = (metrics) => metrics.map(([label, value]) =>
    <ProfileMetric key={label} label={label} value={value} />);

  return (
    <div className={inModal ? "coachProfilePage coachProfilePage--compact" : "coachProfilePage"}>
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
        {inModal ? (
          <div className="coachSummaryStrip">
            <section className="coachSummaryStripGroup">
              <h3 className="profileSectionTitle">Career Summary</h3>
              <div className="coachSummaryStripMetrics coachSummaryStripMetrics--career">{renderMetrics(careerMetrics)}</div>
            </section>
            <section className="coachSummaryStripGroup">
              <h3 className="profileSectionTitle">Team Summary</h3>
              <div className="coachSummaryStripMetrics">{renderMetrics(teamMetrics)}</div>
            </section>
          </div>
        ) : (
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
              {renderMetrics(careerMetrics)}
            </div>
            <div style={{ height: 16 }} />
            <div className="profileSectionTitle" style={{ marginBottom: 10 }}>Team Summary</div>
            <div className="profileSectionDivider" style={{ height: 1, background: "var(--border)", marginBottom: 12 }} />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 12 }}>
              {renderMetrics(teamMetrics)}
            </div>
          </div>
        )}

        <CoachHonors trophyWins={trophyWins} />

        <CoachTendencies coachStats={coachStats} tendencyScale={tendencyScale} />
      </div>

      <h3 className="profileSectionTitle coachHistoryHeading">Coaching History</h3>
      <CoachHistoryTable seasonRows={historyRows} />
    </div>
  );
}
