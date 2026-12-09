export default function ProfileTrophyBadge({
  title,
  logoUrl,
  label = "Award",
  featured = false,
  quantity,
  seasonLabel,
  size = 56,
  style,
}) {
  const numericQuantity = Number(quantity);
  const count = Number.isFinite(numericQuantity)
    ? Math.max(0, Math.round(numericQuantity))
    : null;
  const hasSeasonLabel = seasonLabel != null && String(seasonLabel).trim() !== "";

  return (
    <div
      className="profileTrophyBadgeSlot"
      title={title}
      style={{
        "--profile-trophy-size": `${size}px`,
        width: size,
        height: hasSeasonLabel ? "auto" : size,
        flex: `0 0 ${size}px`,
        ...style,
      }}
    >
      <div className={`profileTrophyBadgeVisual${featured ? " isFeatured" : ""}`}>
        {logoUrl ? (
          <img src={logoUrl} alt="" loading="lazy" referrerPolicy="no-referrer" />
        ) : (
          <span className="profileTrophyBadgeLabel">{label}</span>
        )}
      </div>
      {count != null ? <div className="profileTrophyBadgeQuantity">{`x${count}`}</div> : null}
      {hasSeasonLabel ? <span className="profileTrophyBadgeSeason">{seasonLabel}</span> : null}
    </div>
  );
}
