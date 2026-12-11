import { Link } from "react-router-dom";

export default function CardActionLink({ to, children }) {
  return <Link className="cardActionLink" to={to}>{children} <span aria-hidden="true">↗</span></Link>;
}
