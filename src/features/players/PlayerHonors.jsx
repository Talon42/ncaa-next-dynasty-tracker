export default function PlayerHonors({ embeddedProfile, trophyBadges }) {
  return (
    <div className={`card profileSection playerProfileHonors${embeddedProfile ? "" : " playerProfileTrophyStrip"}`} style={{ marginBottom: 0, flex: embeddedProfile ? "1 1 320px" : "1 1 100%", maxWidth: embeddedProfile ? 560 : "none", padding: embeddedProfile ? undefined : "10px 0" }}>
      <div
        className="playerProfileTrophyTitle profileSectionTitle"
        style={{
          display: "flex",
          alignItems: "baseline",
          justifyContent: "space-between",
          marginBottom: 10,
        }}
      >
        <div className="kicker infoCardTitle">Trophy Room</div>
      </div>
      <div className={`${embeddedProfile ? "playerProfileTrophyDivider" : "playerProfileTrophyDivider playerProfileTrophyDividerCompact"} profileSectionDivider`} style={{ height: 1, background: "var(--border)", marginBottom: 12 }} />
      {!trophyBadges.length ? (
        <p className="kicker" style={{ margin: 0 }}>
          No trophies yet.
        </p>
      ) : (
        <div className="playerProfileTrophyContent" style={{ display: "flex" }}>
          <div className="playerProfileTrophyBadges" style={{ display: "flex", flexWrap: "wrap", gap: 10, paddingLeft: 2, paddingRight: 2 }}>
            {(() => {
              const size = embeddedProfile ? 42 : 56;
              const renderBadge = ({ key, title, logoUrl, label, isHeisman, quantity }) => {
                const champBorder = "rgba(216,180,90,0.95)";
                const qty = Number.isFinite(Number(quantity)) ? Math.max(0, Math.round(Number(quantity))) : null;
                return (
                  <div
                    key={key}
                    title={title}
                    style={{
                      position: "relative",
                      width: size,
                      height: size,
                      overflow: "visible",
                      flex: "0 0 auto",
                    }}
                  >
                    <div
                      style={{
                        width: size,
                        height: size,
                        borderRadius: 999,
                        overflow: "hidden",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        background: isHeisman
                          ? "linear-gradient(135deg, rgba(216,180,90,0.24), rgba(255,255,255,0.06))"
                          : "var(--panel-elevated)",
                        border: isHeisman ? `1px solid ${champBorder}` : "1px solid var(--border)",
                        boxShadow: isHeisman
                          ? "0 0 0 1px rgba(216,180,90,0.55), 0 2px 10px rgba(216,180,90,0.25), 0 2px 8px rgba(0,0,0,0.25)"
                          : "0 2px 8px rgba(0,0,0,0.25)",
                        position: "relative",
                        zIndex: 1,
                      }}
                    >
                      {logoUrl ? (
                        <img
                          src={logoUrl}
                          alt=""
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          style={{ width: "100%", height: "100%", objectFit: "contain", padding: 6 }}
                        />
                      ) : (
                        <span
                          style={{
                            fontSize: 10,
                            lineHeight: 1.1,
                            textAlign: "center",
                            padding: 6,
                            fontWeight: 600,
                            color: "var(--text)",
                          }}
                        >
                          {label || "Award"}
                        </span>
                      )}
                    </div>
                    {qty != null ? (
                      <div
                        style={{
                          position: "absolute",
                          top: -5,
                          right: -5,
                          minWidth: 22,
                          height: 18,
                          padding: "0 5px",
                          borderRadius: 999,
                          border: "1px solid var(--border)",
                          background: "var(--panel-elevated)",
                          boxShadow: "0 2px 8px rgba(0,0,0,0.35)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: 11,
                          fontWeight: 900,
                          lineHeight: 1,
                          fontVariantNumeric: "tabular-nums",
                          whiteSpace: "nowrap",
                          zIndex: 2,
                        }}
                      >
                        {`x${qty}`}
                      </div>
                    ) : null}
                  </div>
                );
              };

              return trophyBadges.map((badge) =>
                renderBadge({
                  key: badge.key,
                  title: badge.title,
                  logoUrl: badge.logoUrl,
                  label: badge.label,
                  isHeisman: badge.isHeisman,
                  quantity: badge.quantity,
                }),
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
