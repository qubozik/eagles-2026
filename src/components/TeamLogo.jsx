import { useEffect, useState } from 'react';

export default function TeamLogo({
  logo,
  abbreviation = '',
  name = '',
  size = 40,
  className = '',
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [logo]);

  const label = name || abbreviation || 'Team';
  const style = { width: size, height: size };

  if (!logo || failed) {
    return (
      <span
        className={`team-logo team-logo--fallback ${className}`.trim()}
        style={style}
        role="img"
        aria-label={`${label} logo`}
      >
        {abbreviation || '?'}
      </span>
    );
  }

  return (
    <img
      className={`team-logo ${className}`.trim()}
      src={logo}
      alt={`${label} logo`}
      width={size}
      height={size}
      style={style}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}
