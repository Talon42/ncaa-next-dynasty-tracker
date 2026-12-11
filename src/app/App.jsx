import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import DynastyDialogs from "../dynasty/DynastyDialogs";
import useDynasties from "../dynasty/useDynasties";
import { writePreviousRoute } from "../utils/previousRoute";
import AppLayout from "./AppLayout";
import AppRoutes from "./AppRoutes";
import { GameBoxScoreProvider } from "../features/gameBoxScore/GameBoxScore";
import useGlobalSearch from "./useGlobalSearch";

export default function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const backgroundLocation = location.state?.backgroundLocation;
  const pageLocation = backgroundLocation || location;
  const dynasty = useDynasties(navigate);
  const search = useGlobalSearch(dynasty.activeId, dynasty.clearingStorage);
  const lastRouteRef = useRef("");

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
