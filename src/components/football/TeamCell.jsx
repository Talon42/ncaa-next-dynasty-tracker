import { useEffect, useState } from "react";
import { TEAM_LOGO_FALLBACK } from "./teamLogoFallback";

export default function TeamCell({ name, logoUrl }) {
  const [src, setSrc] = useState(logoUrl || TEAM_LOGO_FALLBACK);

  useEffect(() => {
    setSrc(logoUrl || TEAM_LOGO_FALLBACK);
  }, [logoUrl]);

  return (
    <div className="teamCell">
      <img
        className="teamLogo"
        src={src}
        alt=""
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => {
          if (src !== TEAM_LOGO_FALLBACK) setSrc(TEAM_LOGO_FALLBACK);
        }}
      />
      <span>{name}</span>
    </div>
  );
}
