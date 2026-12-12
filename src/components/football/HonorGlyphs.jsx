export function ImpactPlayerGlyph() {
  return <svg className="impactPlayerGlyph" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path d="M12 1.8 22.2 12 12 22.2 1.8 12 12 1.8Z" fill="currentColor" fillOpacity=".14" stroke="currentColor" strokeWidth="1.4" />
    <path d="m13.1 5.8-5.8 7h4l-.7 5.4 5.9-7h-4.1l.7-5.4Z" fill="currentColor" />
  </svg>;
}

export function TrophyGlyph({ className }) {
  return <svg className={className} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
    <path d="M12 8H6v6c0 6 4 9 10 9M36 8h6v6c0 6-4 9-10 9" fill="none" stroke="currentColor" strokeWidth="2" />
    <path d="M12 4h24v11c0 7-5 13-12 13s-12-6-12-13V4Z" fill="currentColor" fillOpacity=".24" stroke="currentColor" strokeWidth="2" />
    <path d="M24 28v8m-7 0h14l3 6H14l3-6Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    <path d="m24 8 1.7 4.1 4.4.4-3.3 3 .9 4.3-3.7-2.2-3.7 2.2.9-4.3-3.3-3 4.4-.4L24 8Z" fill="currentColor" />
  </svg>;
}
