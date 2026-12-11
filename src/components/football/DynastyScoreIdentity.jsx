export function DynastyTeamRank({ rank, title }) {
  if (rank == null) return null;
  return <small className="dynastyHomeRank" title={title}>{rank}</small>;
}

export default function DynastyScoreIdentity({ name, rank, record }) {
  return <span className="dynastyHomeScoreIdentity">
    <span className="dynastyHomeScoreName">
      <DynastyTeamRank rank={rank} title={`No. ${rank} in the latest saved Coaches Poll`} />
      <span className="matchupTeamName playerIdentityPrimary" title={name}>{name}</span>
    </span>
    {record && <small className="playerIdentitySecondary" title="Record after this game">({record})</small>}
  </span>;
}
