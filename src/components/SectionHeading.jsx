export default function SectionHeading({
  as: Heading = 'h2',
  title,
  subtitle,
  id,
  className = '',
}) {
  return (
    <header className={`section-heading ${className}`.trim()}>
      <Heading id={id} className="section-heading__title">
        {title}
      </Heading>
      {subtitle ? <p className="section-heading__subtitle">{subtitle}</p> : null}
    </header>
  );
}
