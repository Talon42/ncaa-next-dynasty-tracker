export function clampRating99(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  return Math.max(0, Math.min(99, Math.round(n)));
}

export function hexToRgba(hex, alpha = 1) {
  const h = String(hex ?? "").trim();
  const m = h.match(/^#?([0-9a-f]{6})$/i);
  if (!m) return null;
  const v = m[1];
  const r = parseInt(v.slice(0, 2), 16);
  const g = parseInt(v.slice(2, 4), 16);
  const b = parseInt(v.slice(4, 6), 16);
  const a = Math.max(0, Math.min(1, Number(alpha)));
  return `rgba(${r},${g},${b},${a})`;
}

function hexToRgb(hex) {
  const h = String(hex ?? "").trim();
  const m = h.match(/^#?([0-9a-f]{6})$/i);
  if (!m) return null;
  const v = m[1];
  return {
    r: parseInt(v.slice(0, 2), 16),
    g: parseInt(v.slice(2, 4), 16),
    b: parseInt(v.slice(4, 6), 16),
  };
}

function blendRgb(a, b, t) {
  const tt = Math.max(0, Math.min(1, Number(t)));
  const r = Math.round(a.r + (b.r - a.r) * tt);
  const g = Math.round(a.g + (b.g - a.g) * tt);
  const b2 = Math.round(a.b + (b.b - a.b) * tt);
  return { r, g, b: b2 };
}

function rgbToRgba(rgb, alpha = 1) {
  if (!rgb) return null;
  const a = Math.max(0, Math.min(1, Number(alpha)));
  return `rgba(${rgb.r},${rgb.g},${rgb.b},${a})`;
}

function rgbToHex(rgb) {
  if (!rgb) return "";
  const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)));
  const to2 = (n) => clamp(n).toString(16).padStart(2, "0").toUpperCase();
  return `#${to2(rgb.r)}${to2(rgb.g)}${to2(rgb.b)}`;
}

function tintHexTowardWhite(hex, whiteT) {
  const rgb = hexToRgb(hex);
  if (!rgb) return "";
  const t = Math.max(0, Math.min(1, Number(whiteT)));
  if (t <= 0) return String(hex ?? "").trim().toUpperCase();
  const white = { r: 255, g: 255, b: 255 };
  return rgbToHex(blendRgb(rgb, white, t));
}

function ratingBucket(value) {
  const n = clampRating99(value);
  if (n == null) return null;
  if (n <= 49) return 0;
  if (n <= 59) return 1;
  if (n <= 69) return 2;
  if (n <= 79) return 3;
  if (n <= 89) return 4;
  return 5; // 90-99
}

function ratingGradient(value, accentHex) {
  const bucket = ratingBucket(value);
  if (bucket == null) {
    return "linear-gradient(90deg, rgba(148,163,184,0.35), rgba(148,163,184,0.18))";
  }

  const accentRgb = hexToRgb(accentHex);
  if (accentRgb) {
    const white = { r: 255, g: 255, b: 255 };

    // Light -> dark. 90-99 ends at the exact hex color.
    // Keep the within-bar gradient subtle (~5% difference), and step buckets by ~5%.
    const endWhiteTByBucket = [0.30, 0.25, 0.20, 0.15, 0.10, 0.0]; // darker end (0.0 == exact hex)
    const startWhiteTByBucket = endWhiteTByBucket.map((t) => Math.min(0.95, t + 0.05)); // lighter start

    const from = blendRgb(accentRgb, white, startWhiteTByBucket[bucket]);
    const to =
      bucket === 5
        ? String(accentHex).trim().toUpperCase()
        : rgbToRgba(blendRgb(accentRgb, white, endWhiteTByBucket[bucket]), 0.96);

    return `linear-gradient(90deg, ${rgbToRgba(from, 0.96)}, ${to})`;
  }

  // Fallback palette (no team color available).
  const fallback = [
    ["rgba(185,28,28,0.90)", "rgba(248,113,113,0.90)"], // <=49
    ["rgba(194,65,12,0.90)", "rgba(251,146,60,0.90)"], // 50-59
    ["rgba(161,98,7,0.90)", "rgba(250,204,21,0.90)"], // 60-69
    ["rgba(74,222,128,0.90)", "rgba(34,197,94,0.90)"], // 70-79
    ["rgba(132,204,22,0.90)", "rgba(34,197,94,0.90)"], // 80-89
    ["rgba(16,185,129,0.95)", "rgba(34,197,94,0.95)"], // 90-99
  ];

  const [from, to] = fallback[bucket];
  return `linear-gradient(90deg, ${from}, ${to})`;
}

export function RatingBar({ value, meanValue, accentHex }) {
  const n = clampRating99(value);
  const pct = n == null ? 0 : Math.round((n / 99) * 100);
  const fill = ratingGradient(n, accentHex);
  const mean = clampRating99(meanValue);
  const meanPct = mean == null ? null : Math.max(0, Math.min(100, (mean / 99) * 100));

  return (
    <div
      style={{
        position: "relative",
        height: 10,
        borderRadius: 0,
        background: "var(--panel-elevated)",
        border: "1px solid var(--border)",
        overflow: "hidden",
        width: "100%",
        minWidth: 0,
      }}
      aria-label={n == null ? "No rating" : `Rating ${n} out of 99`}
    >
      <div style={{ width: `${pct}%`, height: "100%", background: fill }} />
      {meanPct == null ? null : (
        <div
          title={`Positional Avg: ${mean}`}
          aria-label={`Position mean ${mean} out of 99`}
          style={{
            position: "absolute",
            left: `${meanPct}%`,
            top: "50%",
            width: 8,
            height: 8,
            background: "rgba(255,255,255,0.88)",
            border: "1px solid rgba(0,0,0,0.35)",
            boxShadow: "0 1px 2px rgba(0,0,0,0.55)",
            transform: "translate(-50%, -50%) rotate(45deg)",
            borderRadius: 0,
            zIndex: 3,
            cursor: "default",
          }}
        />
      )}
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: 0,
          bottom: 0,
          width: 1,
          background: "rgba(255,255,255,0.25)",
        }}
      />
    </div>
  );
}

export function RatingRow({ label, value, meanValue, deltaValue, showDelta, accentHex }) {
  const n = clampRating99(value);
  const delta = Number.isFinite(Number(deltaValue)) ? Math.round(Number(deltaValue)) : null;
  const show = Boolean(showDelta) && delta != null && delta !== 0;
  const deltaText = !show ? "" : delta > 0 ? `+${delta}` : `${delta}`;
  const deltaColor = delta > 0 ? "rgba(34,197,94,0.95)" : "rgba(248,113,113,0.95)";

  return (
    <div style={{ display: "grid", gridTemplateColumns: "42px 1fr 56px", columnGap: 10, alignItems: "center" }}>
      <div
        style={{
          fontSize: "var(--app-table-header-font-size)",
          fontWeight: "var(--app-table-header-font-weight)",
          letterSpacing: "0.35px",
          color: "var(--text-secondary)",
        }}
      >
        {label}
      </div>
      <RatingBar value={n} meanValue={meanValue} accentHex={accentHex} />
      <div style={{ width: 56, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
        <span>{n == null ? "-" : n}</span>
        {show ? (
          <span style={{ marginLeft: 6, color: deltaColor }}>
            {deltaText}
          </span>
        ) : null}
      </div>
    </div>
  );
}

export default function PlayerRatings({
  embeddedProfile, ratingsSeasonYear, setRatingsSeasonYear, availableRatingSeasons, showRatingProg,
  setShowRatingProg, ratingsRow, prevRatingsRow, posRatingMeans, teamAccentHex,
}) {
  return (
    <div style={{ display: "flex", justifyContent: "center" }}>
      <div className="card profileSection playerProfileRatings" style={{ marginBottom: 0, width: "100%", maxWidth: embeddedProfile ? 1138 : 1000, padding: "0" }}>
        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: 10 }}>
          <div className={embeddedProfile ? "kicker infoCardTitle" : "profileSectionTitle"}>Player Ratings</div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div className="muted" style={{ fontSize: 12 }}>
              Season
            </div>
            <select
              value={ratingsSeasonYear ?? ""}
              onChange={(e) => setRatingsSeasonYear(Number(e.target.value))}
              className="toggleBtn"
              style={{
                height: 30,
                padding: "0 10px",
                fontSize: 12,
                borderRadius: "var(--app-control-radius)",
                background: "var(--panel-elevated)",
                border: "1px solid var(--border)",
                color: "var(--text)",
                cursor: "pointer",
              }}
            >
              {availableRatingSeasons.map((y) => (
                <option key={y} value={y} style={{ color: "var(--text)" }}>
                  {y}
                </option>
              ))}
            </select>
            <button
              type="button"
              className={`toggleBtn${showRatingProg ? " primary" : ""}`}
              onClick={() => setShowRatingProg((v) => !v)}
              style={{ height: 30, padding: "0 12px", fontSize: 12, borderRadius: "var(--app-control-radius)" }}
              title="Show year-over-year progression"
            >
              Prog
            </button>
          </div>
        </div>
        <div className="profileSectionDivider" style={{ height: 1, background: "var(--border)", marginBottom: 12 }} />

        {(() => {
          const ordered = [
            ["SPD", "pspd"],
            ["STR", "pstr"],
            ["AWR", "pawr"],
            ["AGI", "pagi"],
            ["ACC", "pacc"],
            ["CTH", "pcth"],
            ["CAR", "pcar"],
            ["JMP", "pjmp"],
            ["BTK", "pbtk"],
            ["TAK", "ptak"],
            ["THP", "pthp"],
            ["THA", "ptha"],
            ["PBK", "ppbk"],
            ["RBK", "prbk"],
            ["KPW", "pkpr"],
            ["KAC", "pkac"],
            ["STA", "psta"],
          ].map(([label, key]) => {
            const current = ratingsRow?.[key];
            const prev = prevRatingsRow?.[key];
            const delta =
              Number.isFinite(Number(current)) && Number.isFinite(Number(prev))
                ? Number(current) - Number(prev)
                : null;
            return [label, key, current, posRatingMeans?.[key] ?? null, delta];
          });

          const targetRowsPerColumn = 6;
          const columnCount = Math.max(1, Math.ceil(ordered.length / targetRowsPerColumn));
          const baseSize = Math.floor(ordered.length / columnCount);
          const extra = ordered.length % columnCount;
          const columns = [];
          let cursor = 0;
          for (let i = 0; i < columnCount; i++) {
            const size = baseSize + (i < extra ? 1 : 0);
            columns.push(ordered.slice(cursor, cursor + size));
            cursor += size;
          }

          return (
            <>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))`,
                  columnGap: 26,
                  rowGap: 14,
                }}
              >
                {columns.map((col, idx) => (
                  <div key={idx} style={{ minWidth: 0 }}>
                    <div style={{ display: "grid", gap: 8 }}>
                      {col.map(([label, key, value, meanValue, deltaValue]) => (
                        <RatingRow
                          key={key}
                          label={label}
                          value={value}
                          meanValue={meanValue}
                          deltaValue={deltaValue}
                          showDelta={showRatingProg}
                          accentHex={teamAccentHex}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </>
          );
        })()}
      </div>
    </div>
  );
}
