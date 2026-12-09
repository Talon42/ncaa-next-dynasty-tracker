const PLAYBOOK_LABELS = {
  136: "Ace",
  137: "Air Raid",
  138: "Balanced Pass",
  139: "Balanced Run",
  140: "Classic Option",
  141: "Flexbone",
  142: "Flexible Shoot",
  143: "I Option",
  144: "Multi Option",
  145: "Multiple",
  146: "One Back",
  147: "Pass Heavy",
  148: "Pro",
  149: "Pro Dawg",
  150: "Run 'N' Gun",
  151: "Run 'N' Shoot",
  152: "Spread",
  153: "Spread Ace",
  154: "Spread I",
  155: "Spread Option",
  156: "Spread Pro",
  157: "Veer 'N' Shoot",
  158: "West Coast",
  159: "Pistol",
  160: "Pistol Option",
  161: "GoGo Offense",
  162: "SpreadBone",
};

const BASE_DEFENSE_LABELS = {
  0: "3-4",
  1: "3-3-5 Stack",
  2: "4-2-5",
  3: "4-3",
  4: "4-4",
};

const OFFENSE_TYPE_LABELS = {
  0: "Option Run",
  1: "Spread",
  2: "Balanced",
  3: "Flexbone",
  4: "West Coast",
};

function resolveCoachLabel(map, value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "-";
  return map[n] || `Unknown (${n})`;
}

function runPassPercentsFromPassValue(value) {
  const passRaw = Number(value);
  if (!Number.isFinite(passRaw)) return null;

  const pass = Math.max(0, Math.min(100, passRaw));
  const run = Math.max(0, Math.min(100, 100 - pass));

  return { run: Math.round(run), pass: Math.round(pass) };
}

export default function CoachTendencies({ coachStats, tendencyScale }) {
  return (
    <div className="card profileSection coachProfileCard coachTendencyCard">
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: 10 }}>
        <div className="kicker infoCardTitle profileSectionTitle">
          Run/Pass Tendency
        </div>
      </div>
      <div className="profileSectionDivider" style={{ height: 1, background: "var(--border)", marginBottom: 12 }} />

      {(() => {
        const markerLeft = (value) => {
          if (!Number.isFinite(value)) return "50%";
          if (value <= 2) return `calc(${value}% + 10px)`;
          if (value >= 98) return `calc(${value}% - 10px)`;
          return `${value}%`;
        };
        const raw = Number(coachStats.runPassTendency);
        const has = Number.isFinite(raw);
        const pctValues = runPassPercentsFromPassValue(raw);
        const scaleMax = Number.isFinite(Number(tendencyScale.offMax)) ? Number(tendencyScale.offMax) : 80;
        const min = 20;
        const max = Math.max(min, Math.min(80, scaleMax));
        const clamped = has ? Math.min(max, Math.max(min, raw)) : 50;
        const pct = has && max > min ? ((clamped - min) / (max - min)) * 100 : 50;
        const markerLeftPct = markerLeft(pct);

        return (
          <div>
            <div className="kicker infoCardTitle" style={{ marginBottom: 6 }}>
              Offense
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
              <span className="kicker infoCardTitle infoCardLabelStrong">
                Run{pctValues ? ` ${pctValues.run}%` : ""}
              </span>
              <span className="kicker infoCardTitle infoCardLabelStrong">
                Pass{pctValues ? ` ${pctValues.pass}%` : ""}
              </span>
            </div>

            <div
              style={{
                position: "relative",
                height: 16,
                borderRadius: 0,
                overflow: "hidden",
                background: "linear-gradient(90deg, #7b4a1d 0%, #2c6bed 100%)",
                outline: "1px solid var(--border)",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  left: markerLeftPct,
                  top: "50%",
                  width: 18,
                  height: 14,
                  transform: "translate(-50%, -50%)",
                  filter: "drop-shadow(0 0 2px rgba(0,0,0,0.6))",
                  zIndex: 1,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
                aria-hidden="true"
              >
                <svg viewBox="0 0 28 20" width="100%" height="100%" aria-hidden="true">
                  <path
                    d="M2 10c0-4.6 4.6-8.4 10.2-8.4h3.6C21.4 1.6 26 5.4 26 10s-4.6 8.4-10.2 8.4h-3.6C6.6 18.4 2 14.6 2 10z"
                    fill="#b86e22"
                    stroke="rgba(0,0,0,0.5)"
                    strokeWidth="1.6"
                  />
                  <path
                    d="M6.2 7.2c0 2.2 1.8 4 4 4"
                    fill="none"
                    stroke="rgba(255,255,255,0.9)"
                    strokeWidth="1.3"
                    strokeLinecap="round"
                  />
                  <path
                    d="M21.8 7.2c0 2.2-1.8 4-4 4"
                    fill="none"
                    stroke="rgba(255,255,255,0.9)"
                    strokeWidth="1.3"
                    strokeLinecap="round"
                  />
                  <path d="M11.5 6.1h5" stroke="rgba(255,255,255,0.95)" strokeWidth="1.4" />
                  <path d="M11.8 8.2h4.4" stroke="rgba(255,255,255,0.95)" strokeWidth="1.2" />
                  <path d="M11.8 11.8h4.4" stroke="rgba(255,255,255,0.95)" strokeWidth="1.2" />
                </svg>
              </div>
            </div>

            <div style={{ height: 12 }} />

            {(() => {
              const rawDef = Number(coachStats.defenseRunPassTendency);
              const hasDef = Number.isFinite(rawDef);
              const pctValuesDef = runPassPercentsFromPassValue(rawDef);
              const scaleMaxDef = Number.isFinite(Number(tendencyScale.defMax))
                ? Number(tendencyScale.defMax)
                : 80;
              const minDef = 20;
              const maxDef = Math.max(minDef, Math.min(80, scaleMaxDef));
              const clampedDef = hasDef ? Math.min(maxDef, Math.max(minDef, rawDef)) : 50;
              const pctDef = hasDef && maxDef > minDef ? ((clampedDef - minDef) / (maxDef - minDef)) * 100 : 50;
              const markerLeftDefPct = markerLeft(pctDef);

              return (
                <div>
                  <div className="kicker infoCardTitle" style={{ marginBottom: 6 }}>
                    Defense
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                    <span className="kicker infoCardTitle infoCardLabelStrong">
                      Run{pctValuesDef ? ` ${pctValuesDef.run}%` : ""}
                    </span>
                    <span className="kicker infoCardTitle infoCardLabelStrong">
                      Pass{pctValuesDef ? ` ${pctValuesDef.pass}%` : ""}
                    </span>
                  </div>

                  <div
                    style={{
                      position: "relative",
                      height: 16,
                      borderRadius: 0,
                      overflow: "hidden",
                      background: "linear-gradient(90deg, #7b4a1d 0%, #2c6bed 100%)",
                      outline: "1px solid var(--border)",
                    }}
                  >
                  <div
                    style={{
                      position: "absolute",
                      left: markerLeftDefPct,
                      top: "50%",
                      width: 18,
                      height: 14,
                      transform: "translate(-50%, -50%)",
                      filter: "drop-shadow(0 0 2px rgba(0,0,0,0.6))",
                      zIndex: 1,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                    aria-hidden="true"
                  >
                    <svg viewBox="0 0 28 20" width="100%" height="100%" aria-hidden="true">
                      <path
                        d="M2 10c0-4.6 4.6-8.4 10.2-8.4h3.6C21.4 1.6 26 5.4 26 10s-4.6 8.4-10.2 8.4h-3.6C6.6 18.4 2 14.6 2 10z"
                        fill="#b86e22"
                        stroke="rgba(0,0,0,0.5)"
                        strokeWidth="1.6"
                      />
                      <path
                        d="M6.2 7.2c0 2.2 1.8 4 4 4"
                        fill="none"
                        stroke="rgba(255,255,255,0.9)"
                        strokeWidth="1.3"
                        strokeLinecap="round"
                      />
                      <path
                        d="M21.8 7.2c0 2.2-1.8 4-4 4"
                        fill="none"
                        stroke="rgba(255,255,255,0.9)"
                        strokeWidth="1.3"
                        strokeLinecap="round"
                      />
                      <path d="M11.5 6.1h5" stroke="rgba(255,255,255,0.95)" strokeWidth="1.4" />
                      <path d="M11.8 8.2h4.4" stroke="rgba(255,255,255,0.95)" strokeWidth="1.2" />
                      <path d="M11.8 11.8h4.4" stroke="rgba(255,255,255,0.95)" strokeWidth="1.2" />
                    </svg>
                  </div>
                  </div>
                  </div>
                );
              })()}

            <div style={{ height: 12 }} />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 12 }}>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                <div className="kicker infoCardTitle">Playbook</div>
                <div className="infoCardValue">{resolveCoachLabel(PLAYBOOK_LABELS, coachStats.playbookId)}</div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                <div className="kicker infoCardTitle">Base Defense</div>
                <div className="infoCardValue">{resolveCoachLabel(BASE_DEFENSE_LABELS, coachStats.baseDefenseId)}</div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                <div className="kicker infoCardTitle">Offense Type</div>
                <div className="infoCardValue">{resolveCoachLabel(OFFENSE_TYPE_LABELS, coachStats.offenseTypeId)}</div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
