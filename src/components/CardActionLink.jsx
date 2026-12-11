import { Link } from "react-router-dom";
import NavigationArrow from "./NavigationArrow";

export default function CardActionLink({ to, children, replace }) {
  return <Link className="navigationAction cardActionLink" to={to} replace={replace}>{children} <NavigationArrow /></Link>;
}
