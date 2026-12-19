export function PageHeader({ eyebrow, title, intro, reveal = true }) {
  return (
    <header className="page-header" data-reveal={reveal || undefined}>
      <p className="eyebrow">{eyebrow}</p>
      <h1>{title}</h1>
      <p>{intro}</p>
    </header>
  );
}
