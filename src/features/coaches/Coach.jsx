import { useParams } from "react-router-dom";
import HeaderLogo from "../../components/football/HeaderLogo";
import CoachHonors from "./CoachHonors";
import CoachTendencies from "./CoachTendencies";
import CoachHistoryTable from "./CoachHistoryTable";
import useCoachProfileData from "./useCoachProfileData";

const FALLBACK_LOGO =
  "https://raw.githubusercontent.com/Talon42/ncaa-next-26/refs/heads/main/textures/SLUS-21214/replacements/general/conf-logos/a12c6273bb2704a5-9cc5a928efa767d0-00005993.png";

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

function approvalLabel(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return { text: "-", color: "inherit" };
  if (n <= 5) return { text: "Danger", color: "#c53b3b" };
  if (n <= 25) return { text: "Hot Seat", color: "#d77b2f" };
  if (n <= 49) return { text: "Warm", color: "#d8a118" };
  return { text: "Secure", color: "#2f9b4f" };
}

export default function Coach() {
  const { ccid } = useParams();
  const coachId = String(ccid ?? "");

  const {
    dynastyId, header, seasonRows, trophyWins, tendencyScale, coachStats, coachApproval, teamStats, coachQuote,
  } = useCoachProfileData(coachId, FALLBACK_LOGO);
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
      <div className="playerProfileCompactHeader coachProfileHeader">
        <div className="playerProfileCompactLogo">
          <HeaderLogo src={header.teamLogo} fallbackSrc={FALLBACK_LOGO} alt={header.teamName} size={90} />
        </div>
        <div className="playerProfileCompactDetails">
          <div className="playerProfileCompactIdentity">
            <h2>{header.name || `Coach ${coachId}`}</h2>
          </div>
          <div className="playerProfileCompactMeta">
            <span>Coach</span>
            {coachStats.coachAge != null ? <span>Age: {coachStats.coachAge}</span> : null}
          </div>
          {coachQuoteText ? <div className="playerProfileCompactMeta coachProfileQuote">“{coachQuoteText}”</div> : null}
        </div>
        <div className="coachProfileHeaderStatus">
          <PrestigeStars value={header.prestige} />
          {(() => {
            const meta = approvalLabel(coachApproval);
            return (
              <div className="coachJobSecurity">
                <span
                  className="coachJobSecurityValue"
                  title={`Job Security: ${meta.text}`}
                  aria-label={`Job security: ${meta.text}`}
                  style={{ color: meta.color }}
                >
                  {meta.text}
                </span>
              </div>
            );
          })()}
        </div>
      </div>

      <div className="coachProfileCardsRow">
        <div className="card coachProfileCard coachCareerSummaryCard">
          <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: 10 }}>
            <div className="kicker infoCardTitle">
              Career Summary
            </div>
          </div>
          <div style={{ height: 1, background: "var(--border)", marginBottom: 12 }} />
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
          <div className="kicker infoCardTitle" style={{ marginBottom: 10 }}>
            Team
          </div>
          <div style={{ height: 1, background: "var(--border)", marginBottom: 12 }} />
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
      <CoachHistoryTable seasonRows={seasonRows} FALLBACK_LOGO={FALLBACK_LOGO} />
    </div>
  );
}
