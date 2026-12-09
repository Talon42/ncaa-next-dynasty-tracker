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
  variant = "standard",
  fallbackLogo = true,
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

  const resolvedLogo = logoUrl || (fallbackLogo ? TEAM_LOGO_FALLBACK : "");
  const compact = variant === "compact";

  return (
    <header
      className={`brandedProfileHeader${compact ? " brandedProfileHeaderCompact" : ""}`}
      data-has-logo={compact ? Boolean(resolvedLogo) : undefined}
      style={style}
    >
      {resolvedLogo ? (
        <>
          <div className="brandedProfileWatermark" aria-hidden="true">
            <img src={resolvedLogo} alt="" loading="lazy" referrerPolicy="no-referrer" />
          </div>
          <div className="brandedProfileLogo">
            <HeaderLogo
              src={resolvedLogo}
              fallbackSrc={fallbackLogo ? TEAM_LOGO_FALLBACK : undefined}
              alt={logoAlt || teamName || "Team"}
              size={compact ? 72 : 112}
            />
          </div>
        </>
      ) : null}
      <div className="brandedProfileIdentity">{identity}</div>
      <div className="brandedProfileStatus">{status}</div>
    </header>
  );
}
