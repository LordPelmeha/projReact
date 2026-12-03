export default function ErrorState({ message, onRetry }) {
  return (
    <div className="error-state">
      <p>{message}</p>
      <button type="button" onClick={onRetry}>
        Повторить
      </button>
    </div>
  )
}
