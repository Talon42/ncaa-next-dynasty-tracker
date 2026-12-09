import StarGlyphs from "./StarGlyphs";

const sourceDescriptions = {
  rcpt: "Original recruiting caliber",
  calculated: "Original recruiting caliber calculated from in-season recruiting",
  estimated: "Estimated recruiting caliber",
};

export default function RecruitingStars({ count, source, profile = false, title }) {
  if (!Number.isInteger(count) || count < 1 || count > 5) return null;
  const description = sourceDescriptions[source] ?? "Recruiting caliber";
  const accessibleDescription = `${description}: ${count} star${count === 1 ? "" : "s"}`;
  return <StarGlyphs count={count} ariaLabel={`${count} out of 5 stars`}
    title={title ?? (source ? accessibleDescription : undefined)} profile={profile} />;
}
