export default function PageHeader({ category, context, title }) {
  const label = [category, context].filter(Boolean).join(" / ");

  return (
    <header className="pageHeader">
      <p className="pageHeaderContext">{label}</p>
      <h2 className="pageHeaderTitle">{title}</h2>
    </header>
  );
}
