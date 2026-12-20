export default function EmptyState({
  title = 'Nothing here yet',
  message = 'Check back soon.',
}) {
  return (
    <div className="empty-state">
      <p className="empty-state__title">{title}</p>
      <p className="empty-state__message">{message}</p>
    </div>
  );
}
