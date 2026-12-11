import { useEffect, useRef, useSyncExternalStore } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import DynastyDialogs from "../dynasty/DynastyDialogs";
import useDynasties from "../dynasty/useDynasties";
import { writePreviousRoute } from "../utils/previousRoute";
import AppLayout from "./AppLayout";
import AppRoutes from "./AppRoutes";
import { GameBoxScoreProvider } from "../features/gameBoxScore/GameBoxScore";
import useGlobalSearch from "./useGlobalSearch";

// The expanded profile needs room for its close control and readable content.
const PROFILE_MODAL_VIEWPORT = "(min-width: 768px) and (min-height: 560px)";

function subscribeToProfileViewport(onChange) {
  const viewport = window.matchMedia(PROFILE_MODAL_VIEWPORT);
  viewport.addEventListener("change", onChange);
  return () => viewport.removeEventListener("change", onChange);
}

const profileModalFits = () => window.matchMedia(PROFILE_MODAL_VIEWPORT).matches;

export default function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const modalFits = useSyncExternalStore(subscribeToProfileViewport, profileModalFits);
  const requestedBackground = location.state?.backgroundLocation;
  const backgroundLocation = modalFits ? requestedBackground : null;
  const pageLocation = backgroundLocation || location;
  const dynasty = useDynasties(navigate);
  const search = useGlobalSearch(dynasty.activeId, dynasty.clearingStorage);
  const lastRouteRef = useRef("");

  useEffect(() => {
    if (modalFits || !requestedBackground) return;
    // Keep the profile URL and season state. Replace the modal entry so Back
    // returns directly to the dashboard and widening does not reopen a popup.
    const state = { ...location.state };
    delete state.backgroundLocation;
    navigate(
      { pathname: location.pathname, search: location.search, hash: location.hash },
      { replace: true, state },
    );
  }, [location, modalFits, navigate, requestedBackground]);

  useEffect(() => {
    if (backgroundLocation) return;
    const next = `${location.pathname}${location.search}`;
    const prev = lastRouteRef.current;
    if (prev && prev !== next) {
      writePreviousRoute(prev);
    }
    lastRouteRef.current = next;
  }, [location.pathname, location.search, backgroundLocation]);

  return (
    <AppLayout location={location} pageLocation={pageLocation} backgroundLocation={backgroundLocation}
      navigate={navigate} dynasty={dynasty} search={search} dialogs={<DynastyDialogs dynasty={dynasty} />}>
      <GameBoxScoreProvider dynastyId={dynasty.activeId} routeKey={location.key}>
        <AppRoutes location={location} pageLocation={pageLocation} backgroundLocation={backgroundLocation} dynasty={dynasty} />
      </GameBoxScoreProvider>
    </AppLayout>
  );
}
