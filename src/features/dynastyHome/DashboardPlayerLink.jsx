import ProfileLink from "../../components/football/ProfileLink";

export default function DashboardPlayerLink({ playerUid, year, name }) {
  const props = { className: "playerIdentityPrimary", title: name };
  return playerUid
    ? <ProfileLink {...props} to={`/player/${encodeURIComponent(playerUid)}`} state={{ seasonYear: year }}>{name}</ProfileLink>
    : <span {...props}>{name}</span>;
}
