import ProfileTrophyBadge from "../../components/football/ProfileTrophyBadge";

export default function PlayerHonors({ embeddedProfile, trophyBadges }) {
  return (
    <div className={`card profileSection playerProfileHonors${embeddedProfile ? "" : " profileTrophyRoom"}`} style={{ marginBottom: 0, flex: embeddedProfile ? "1 1 320px" : "1 1 100%", maxWidth: embeddedProfile ? 560 : "none", padding: embeddedProfile ? undefined : "10px 0" }}>
      <div
        className="profileTrophyRoomTitle profileSectionTitle"
        style={{
          display: "flex",
          alignItems: "baseline",
          justifyContent: "space-between",
          marginBottom: 10,
        }}
      >
        <div className={embeddedProfile ? "kicker infoCardTitle" : "profileSectionTitle"}>Trophy Room</div>
      </div>
      <div className={`${embeddedProfile ? "" : "profileTrophyDivider"} profileSectionDivider`} style={{ height: 1, background: "var(--border)", marginBottom: 12 }} />
      {!trophyBadges.length ? (
        <p className="kicker" style={{ margin: 0 }}>
          No trophies yet.
        </p>
      ) : (
        <div className="profileTrophyContent" style={{ display: "flex" }}>
          <div className="profileTrophyBadges" style={{ display: "flex", flexWrap: "wrap", gap: 10, paddingLeft: 2, paddingRight: 2 }}>
            {trophyBadges.map((badge) => (
              <ProfileTrophyBadge
                key={badge.key}
                title={badge.title}
                logoUrl={badge.logoUrl}
                label={badge.label}
                featured={badge.isHeisman}
                quantity={badge.quantity}
                seasonLabel={!embeddedProfile && Number(badge.seasonYear) > 0 ? badge.seasonYear : null}
                size={embeddedProfile ? 42 : 56}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
