export default function BackButton({ onClick, title, className = "" }) {
  return (
    <button type="button" className={`appBackButton ${className}`} onClick={onClick} title={title}>
      <span aria-hidden="true">←</span> Back
    </button>
  );
}
