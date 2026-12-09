import {
  ExternalLink,
  Newspaper,
  RefreshCw,
  ThumbsDown,
  ThumbsUp,
  Trash2,
} from "lucide-react";
import { Card } from "./Card";
import { EmptyState } from "./EmptyState";
import { ErrorState } from "./ErrorState";
import { NewsSkeleton } from "./NewsSkeleton";
import { useEffect, useMemo, useRef, useState } from "react";
import { rankNews } from "../lib/newsRanking";
import type { Feedback, News, Profile } from "../types";

type Props = {
  news: News[];
  state: "loading" | "ready" | "empty" | "error";
  profile: Profile;
  feedback: Feedback;
  onRetry: () => void;
  onRefresh: () => void;
  onFeedback: (id: string, value: "like" | "dislike") => void;
  onReset: () => void;
  onInterests: () => void;
};

function formatPublishedDate(value: string) {
  const date = new Date(value);
  return Number.isFinite(date.getTime())
    ? new Intl.DateTimeFormat("ru-RU", {
        day: "numeric",
        month: "short",
      }).format(date)
    : "Дата неизвестна";
}

function formatHours(hours: number) {
  if (!Number.isFinite(hours)) return "дата публикации неизвестна";
  const rounded = Math.round(hours);
  if (rounded >= 48) return `${Math.round(rounded / 24)} дн. назад`;
  return `${rounded} ч назад`;
}

/** Первая порция новостей: достаточно, чтобы колонка ожила, но не свалка. */
const PAGE_SIZE = 8;

export function NewsFeed({
  news,
  state,
  profile,
  feedback,
  onRetry,
  onRefresh,
  onFeedback,
  onReset,
  onInterests,
}: Props) {
  const [limit, setLimit] = useState(PAGE_SIZE);
  const listRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  // Новый ответ ленты (обновление) снова начинаем с первой порции.
  useEffect(() => setLimit(PAGE_SIZE), [news]);

  const hasMore = news.length > limit;

  // Подгрузка по скроллу: внутри ленты стоит невидимый маркер, и как только
  // он показался, догружаем следующую порцию. На десктопе корень — сама
  // прокручиваемая лента, на мобильном — окно. Кнопка остаётся для клавиатуры
  // и на случай, если IntersectionObserver недоступен.
  useEffect(() => {
    if (!hasMore || typeof IntersectionObserver === "undefined") return;
    const sentinel = sentinelRef.current;
    if (!sentinel) return;
    const list = listRef.current;
    const scrollable = list && list.scrollHeight > list.clientHeight + 8;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setLimit((value) => Math.min(value + PAGE_SIZE, news.length));
        }
      },
      { root: scrollable ? list : null, rootMargin: "120px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, news.length, limit]);

  const { visible, matchedCount } = useMemo(
    () => ({
      visible: news.slice(0, limit),
      matchedCount: news.filter(
        (article) => rankNews(article, profile, feedback).matchedInterest,
      ).length,
    }),
    [news, profile, feedback, limit],
  );

  return (
    <Card
      id="news"
      className={`news-card${state === "ready" ? " news-card--tall" : ""}`}
      eyebrow="РОССИЙСКИЕ ИЗДАНИЯ"
      title="Новости"
      icon={<Newspaper className="muted-icon" size={20} aria-hidden="true" />}
      actions={
        <>
          <button
            className={`text-button${state === "loading" ? " is-loading" : ""}`}
            type="button"
            onClick={onRefresh}
            aria-label="Обновить новости"
            title="Обновить ленту"
            disabled={state === "loading"}
          >
            <RefreshCw size={14} aria-hidden="true" />
            <span>Обновить</span>
          </button>
          {/* Сбрасывать нечего, пока лента не загрузилась. */}
          {state === "ready" && (
            <button
              className="text-button"
              type="button"
              onClick={onReset}
              aria-label="Сбросить адаптацию новостей"
              title="Сбросить адаптацию"
            >
              <Trash2 size={14} aria-hidden="true" />
              <span>Сбросить адаптацию</span>
            </button>
          )}
        </>
      }
    >
      <div className="news-meta">
        <span aria-live="polite">
          {state === "ready"
            ? `Показано ${visible.length} из ${news.length} · по интересам: ${matchedCount}`
            : state === "loading"
              ? "Загружаем новости на русском…"
              : state === "empty"
                ? "В ленте пока нет новых материалов"
                : "Лента временно недоступна"}
        </span>
        <div>
          <button className="interest-link" type="button" onClick={onInterests}>
            Настроить интересы
          </button>
        </div>
      </div>
      {/* Легенда нужна только когда есть что сортировать. */}
      {state === "ready" && (
        <p className="ranking-legend">
          Порядок: совпадение с интересом +6, свежесть до +3, «интересно» +4,
          «не интересно» −6. Наведите на новость, чтобы увидеть её счёт.
        </p>
      )}
      {state === "loading" && <NewsSkeleton />}
      {state === "error" && (
        <ErrorState title="Новости не загрузились" onRetry={onRetry}>
          Сервис ленты не ответил. Проверь соединение и попробуй ещё раз —
          остальные блоки работают без сети.
        </ErrorState>
      )}
      {state === "empty" && (
        <EmptyState>
          Лента ответила, но пока не вернула новых материалов.
        </EmptyState>
      )}
      {state === "ready" && matchedCount === 0 && (
        <p className="news-nomatch">
          Совпадений с интересами пока нет — показываем самые свежие материалы.
        </p>
      )}
      {state === "ready" && (
        <div
          className="news-list"
          ref={listRef}
          aria-label="Список новостей"
          role="region"
          tabIndex={0}
        >
          {visible.map((article) => {
            const ranking = rankNews(article, profile, feedback);
            const reasons = [
              ranking.matchedInterest && `Интерес: ${ranking.matchedInterest}`,
              ranking.hours <= 24 && "Свежее: менее суток",
              ranking.hours > 24 &&
                ranking.hours <= 48 &&
                `Свежесть: ${formatHours(ranking.hours)}`,
              ranking.reaction > 0 && "Учтена отметка «интересно»",
              ranking.reaction < 0 && "Понижено после «не интересно»",
            ].filter(Boolean);
            return (
              <article
                className={`news-item${ranking.matchedInterest ? " news-item--matched" : ""}`}
                key={article.id}
                title={`Релевантность ${ranking.score.toFixed(1)}: интерес ${ranking.matchedInterest ? "+6" : "0"}, свежесть +${ranking.freshness.toFixed(1)}, реакции ${ranking.reaction > 0 ? "+4" : ranking.reaction < 0 ? "−6" : "0"}`}
              >
                <div className="news-content">
                  <div className="news-title-line">
                    {article.url ? (
                      <a
                        href={article.url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {article.title}
                      </a>
                    ) : (
                      <span className="news-title-text">{article.title}</span>
                    )}
                    {article.url && (
                      <ExternalLink size={14} aria-hidden="true" />
                    )}
                  </div>
                  {article.description && (
                    <p>
                      {article.description.slice(0, 150)}
                      {article.description.length > 150 ? "…" : ""}
                    </p>
                  )}
                  <div className="news-source">
                    <span>{article.source}</span>
                    <span aria-hidden="true">·</span>
                    <time dateTime={article.publishedAt}>
                      {formatPublishedDate(article.publishedAt)}
                    </time>
                    {reasons.length > 0 && (
                      <span className="reason">{reasons.join(" · ")}</span>
                    )}
                  </div>
                </div>
                <div
                  className="feedback"
                  role="group"
                  aria-label={`Оценка новости: ${article.title}`}
                >
                  <button
                    type="button"
                    className={
                      feedback[article.id] === "like" ? "active-like" : ""
                    }
                    onClick={() => onFeedback(article.id, "like")}
                    aria-label="Интересно"
                    aria-pressed={feedback[article.id] === "like"}
                  >
                    <ThumbsUp size={15} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className={
                      feedback[article.id] === "dislike" ? "active-dislike" : ""
                    }
                    onClick={() => onFeedback(article.id, "dislike")}
                    aria-label="Не интересно"
                    aria-pressed={feedback[article.id] === "dislike"}
                  >
                    <ThumbsDown size={15} aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
          <div className="news-sentinel" ref={sentinelRef} aria-hidden="true" />
        </div>
      )}
      {state === "ready" && hasMore && (
        <button
          className="text-button news-more"
          type="button"
          onClick={() => setLimit((value) => value + PAGE_SIZE)}
        >
          Показать ещё {Math.min(PAGE_SIZE, news.length - visible.length)} из{" "}
          {news.length}
        </button>
      )}
    </Card>
  );
}
