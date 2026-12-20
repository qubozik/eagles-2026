export default function ErrorState({
  title = 'Something went wrong',
  message = "We couldn't load this data right now. Please try again in a moment.",
  onRetry,
}) {
  return (
    <div className="error-state" role="alert">
      <p className="error-state__title">{title}</p>
      <p className="error-state__message">{message}</p>
      {onRetry ? (
        <button type="button" className="button" onClick={onRetry}>
          Try again
        </button>
      ) : null}
    </div>
  );
}
