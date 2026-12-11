import { createContext } from "react";
import { Link, useLocation } from "react-router-dom";

export const RouteDetailActive = createContext(false);

// Reuse one history entry when inspecting another entity from inside a popup.
export function useDetailNavigation(state) {
  const location = useLocation();
  const background = location.state?.backgroundLocation;
  return { replace: Boolean(background), state: { ...state, backgroundLocation: background || location } };
}

export default function ProfileLink({ state, ...props }) {
  const navigation = useDetailNavigation(state);
  return <Link {...props} {...navigation} />;
}
