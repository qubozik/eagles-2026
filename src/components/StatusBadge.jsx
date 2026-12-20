const TONE_BY_STATUS = {
  w: 'win',
  win: 'win',
  active: 'win',
  probable: 'win',
  l: 'loss',
  loss: 'loss',
  out: 'loss',
  'injured reserve': 'loss',
  ir: 'loss',
  t: 'neutral',
  tie: 'neutral',
  final: 'neutral',
  questionable: 'warning',
  doubtful: 'warning',
  'day-to-day': 'warning',
  'day to day': 'warning',
  'in progress': 'live',
  'in-progress': 'live',
  live: 'live',
};

function resolveTone(children) {
  const label = String(Array.isArray(children) ? children.join(' ') : children ?? '')
    .trim()
    .toLowerCase();
  return TONE_BY_STATUS[label] || 'neutral';
}

export default function StatusBadge({ children, tone, className = '' }) {
  const resolvedTone = tone || resolveTone(children);

  return (
    <span className={`badge badge--${resolvedTone} ${className}`.trim()}>
      {children}
    </span>
  );
}
