export default function RecruitingClassInfo({ nationalRank, positionRank, positionName, classYear }) {
  const ranks = [
    Number.isInteger(nationalRank) && nationalRank > 0 ? `#${nationalRank} NATL` : null,
    Number.isInteger(positionRank) && positionRank > 0 && positionName ? `#${positionRank} ${positionName}` : null,
  ].filter(Boolean);
  const year = Number(classYear);
  if (!ranks.length && (!Number.isInteger(year) || year <= 0)) return null;

  return (
    <div className="profileRecruitingClassInfo">
      {ranks.length ? <div className="profileRecruitingRanks">{ranks.join(" · ")}</div> : null}
      {Number.isInteger(year) && year > 0 ? <div className="profileRecruitingClassYear">Class of {year}</div> : null}
    </div>
  );
}
