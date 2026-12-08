import { Component, type ErrorInfo, type ReactNode } from "react";

type Props = { children: ReactNode };
type State = { error: Error | null };

/**
 * Страховка от «белого экрана»: если рендер упал, пользователь видит
 * понятное сообщение и кнопку перезагрузки, а не пустую страницу.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Dashboard crashed:", error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="crash-screen" role="alert">
        <p className="eyebrow">ЧТО-ТО ПОШЛО НЕ ТАК</p>
        <h1>Страница не смогла отрисоваться</h1>
        <p className="crash-copy">
          Данные в браузере сохранены — просто перезагрузите страницу. Если
          ошибка повторится, сбросьте локальные настройки кнопкой ниже.
        </p>
        <div className="crash-actions">
          <button
            className="primary-button"
            type="button"
            onClick={() => window.location.reload()}
          >
            Перезагрузить
          </button>
          <button
            className="secondary-button"
            type="button"
            onClick={() => {
              try {
                localStorage.removeItem("my-day-dashboard-v1");
              } catch {
                // Storage may be unavailable — reload still helps.
              }
              window.location.reload();
            }}
          >
            Сбросить настройки
          </button>
        </div>
        <details className="crash-details">
          <summary>Технические детали</summary>
          <pre>{this.state.error.message}</pre>
        </details>
      </div>
    );
  }
}
