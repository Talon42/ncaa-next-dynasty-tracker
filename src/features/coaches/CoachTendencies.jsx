import ProfileMetric from "../../components/football/ProfileMetric";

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

function FootballGlyph() {
  return (
    <img
      src={`${import.meta.env.BASE_URL}football-glyph.png`}
      alt=""
      draggable="false"
      style={{ width: "100%", height: "100%", objectFit: "contain" }}
    />
  );
}

export default function CoachTendencies({ coachStats, tendencyScale }) {
  return (
    <div className="card profileSection coachProfileCard coachTendencyCard">
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: 10 }}>
        <div className="profileSectionTitle">Run/Pass Tendency</div>
      </div>
      <div className="profileSectionDivider" style={{ height: 1, background: "var(--border)", marginBottom: 12 }} />

      {(() => {
        const markerLeft = (value) => {
          if (!Number.isFinite(value)) return "50%";
          if (value <= 2) return `calc(${value}% + 12px)`;
          if (value >= 98) return `calc(${value}% - 12px)`;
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
                  width: 24,
                  height: 16,
                  transform: "translate(-50%, -50%)",
                  zIndex: 1,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
                aria-hidden="true"
              >
                <FootballGlyph />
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
                      width: 24,
                      height: 16,
                      transform: "translate(-50%, -50%)",
                      zIndex: 1,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                    aria-hidden="true"
                  >
                    <FootballGlyph />
                  </div>
                  </div>
                  </div>
                );
              })()}

            <div style={{ height: 12 }} />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 12 }}>
              <ProfileMetric type="text" label="Playbook" value={resolveCoachLabel(PLAYBOOK_LABELS, coachStats.playbookId)} />
              <ProfileMetric type="text" label="Base Defense" value={resolveCoachLabel(BASE_DEFENSE_LABELS, coachStats.baseDefenseId)} />
              <ProfileMetric type="text" label="Offense Type" value={resolveCoachLabel(OFFENSE_TYPE_LABELS, coachStats.offenseTypeId)} />
            </div>
          </div>
        );
      })()}
    </div>
  );
}
