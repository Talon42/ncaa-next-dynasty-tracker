import { Link, useLocation } from "react-router-dom";

export default function ProfileLink({ state, ...props }) {
  const location = useLocation();
  const isProfileModal = Boolean(location.state?.backgroundLocation);
  const nextState = isProfileModal ? state : { ...state, backgroundLocation: location };
  return <Link {...props} state={nextState} />;
}
