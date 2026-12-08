/**
 * Скелетон ленты: держит высоту карточки во время загрузки,
 * поэтому при появлении новостей ничего не «прыгает».
 */
export function NewsSkeleton() {
  return (
    <div
      className="news-skeleton"
      role="status"
      aria-live="polite"
      aria-label="Загружаем новости"
    >
      {[0, 1, 2, 3].map((row) => (
        <div className="skeleton-row" key={row}>
          <span className="skeleton-line skeleton-line--title" />
          <span className="skeleton-line skeleton-line--text" />
          <span className="skeleton-line skeleton-line--meta" />
        </div>
      ))}
    </div>
  );
}
