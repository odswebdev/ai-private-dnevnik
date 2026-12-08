import type { ReactNode } from "react";

type ErrorStateProps = {
  title?: string;
  children: ReactNode;
  onRetry?: () => void;
};

export function ErrorState({
  title = "Не удалось загрузить данные",
  children,
  onRetry,
}: ErrorStateProps) {
  return (
    <div className="error-state" role="alert">
      <strong>{title}</strong>
      <span>{children}</span>
      {onRetry && (
        <button className="outline-button" onClick={onRetry}>
          Повторить
        </button>
      )}
    </div>
  );
}
