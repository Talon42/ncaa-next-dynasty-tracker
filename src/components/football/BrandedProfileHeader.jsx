import { useEffect, useState } from "react";
import HeaderLogo from "./HeaderLogo";
import { TEAM_LOGO_FALLBACK } from "./teamLogoFallback";
import { pickTeamPrimaryColor } from "../../services/teamColorService";

export default function BrandedProfileHeader({
  teamName,
  logoUrl,
  logoAlt,
  identity,
  status,
}) {
  const [primaryColor, setPrimaryColor] = useState(null);

  useEffect(() => {
    let active = true;
    setPrimaryColor(null);

    if (!teamName) return () => { active = false; };

    pickTeamPrimaryColor(teamName).then((color) => {
      if (active) setPrimaryColor(color);
    });

    return () => { active = false; };
  }, [teamName]);

  const style = primaryColor ? {
    "--branded-profile-primary-color": primaryColor,
    "--branded-profile-stripe-color": primaryColor,
  } : undefined;

  return (
    <header className="brandedProfileHeader" style={style}>
      <div className="brandedProfileWatermark" aria-hidden="true">
        <img src={logoUrl || TEAM_LOGO_FALLBACK} alt="" loading="lazy" referrerPolicy="no-referrer" />
      </div>
      <div className="brandedProfileLogo">
        <HeaderLogo
          src={logoUrl || TEAM_LOGO_FALLBACK}
          fallbackSrc={TEAM_LOGO_FALLBACK}
          alt={logoAlt || teamName || "Team"}
          size={112}
        />
      </div>
      <div className="brandedProfileIdentity">{identity}</div>
      <div className="brandedProfileStatus">{status}</div>
    </header>
  );
}
