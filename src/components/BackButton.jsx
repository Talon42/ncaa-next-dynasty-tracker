import NavigationArrow from "./NavigationArrow";

export default function BackButton({ onClick, title, className = "" }) {
  return (
    <button type="button" className={`navigationAction ${className}`} onClick={onClick} title={title}>
      <NavigationArrow back /> Back
    </button>
  );
}
