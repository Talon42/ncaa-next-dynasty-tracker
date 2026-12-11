import { Link } from "react-router-dom";

export default function CardActionLink({ to, children, replace }) {
  return <Link className="cardActionLink" to={to} replace={replace}>{children} <span aria-hidden="true">↗</span></Link>;
}
