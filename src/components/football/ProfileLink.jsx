import { createContext } from "react";
import { Link, useLocation } from "react-router-dom";

export const RouteDetailActive = createContext(false);

// Reuse one history entry when inspecting another entity from inside a popup.
export function useDetailNavigation(state) {
  const location = useLocation();
  const { backgroundLocation, detailTrail = [], detailFrameKey, ...detailState } = location.state ?? {};
  const previous = { pathname: location.pathname, search: location.search, hash: location.hash,
    key: detailFrameKey || location.key, state: detailState };
  return {
    replace: Boolean(backgroundLocation),
    state: { ...state, backgroundLocation: backgroundLocation || location,
      ...(backgroundLocation && { detailTrail: [...detailTrail, previous].slice(-12) }) },
  };
}

export default function ProfileLink({ state, ...props }) {
  const navigation = useDetailNavigation(state);
  return <Link {...props} {...navigation} />;
}
