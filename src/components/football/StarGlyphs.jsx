export default function StarGlyphs({ count, ariaLabel, title, profile = false }) {
  if (!Number.isInteger(count) || count < 1) return null;

  return (
    <span
      className={`starGlyphs${profile ? " starGlyphsProfile" : ""}`}
      aria-label={ariaLabel}
      role="img"
      title={title}
    >
      {"\u2605".repeat(count)}
    </span>
  );
}
