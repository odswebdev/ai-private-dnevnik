import {
  ExternalLink,
  Newspaper,
  RefreshCw,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import { Card } from "./Card";
import { EmptyState } from "./EmptyState";
import { ErrorState } from "./ErrorState";
import { LoadingState } from "./LoadingState";
import { rankNews } from "../lib/newsRanking";
import type { Feedback, News, Profile } from "../types";

type Props = {
  news: News[];
  state: "loading" | "ready" | "empty" | "error";
  profile: Profile;
  feedback: Feedback;
  onRetry: () => void;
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

function formatNewsCount(count: number) {
  const lastTwo = count % 100;
  const last = count % 10;
  const noun =
    lastTwo >= 11 && lastTwo <= 14
      ? "материалов"
      : last === 1
        ? "материал"
        : last >= 2 && last <= 4
          ? "материала"
          : "материалов";
  return `${count} ${noun}`;
}

export function NewsFeed({
  news,
  state,
  profile,
  feedback,
  onRetry,
  onFeedback,
  onReset,
  onInterests,
}: Props) {
  return (
    <Card
      id="news"
      className="news-card"
      eyebrow="РОССИЙСКИЕ ИЗДАНИЯ"
      title="Новости"
      icon={<Newspaper className="muted-icon" size={20} aria-hidden="true" />}
      actions={
        <button
          className="text-button"
          type="button"
          onClick={onReset}
          aria-label="Сбросить адаптацию новостей"
          title="Сбросить адаптацию"
        >
          <RefreshCw size={14} aria-hidden="true" />
          <span>Сбросить адаптацию</span>
        </button>
      }
    >
      <div className="news-meta">
        <span aria-live="polite">
          {state === "ready"
            ? formatNewsCount(news.length)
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
      <p className="ranking-legend">
        Порядок: совпадение с интересом +6, свежесть до +3,
        «интересно» +4, «не интересно» −6. Наведите на новость, чтобы увидеть
        её счёт.
      </p>
      {state === "loading" && (
        <LoadingState label="Получаем российские новости…" />
      )}
      {state === "error" && (
        <ErrorState onRetry={onRetry}>
          Российская новостная лента временно недоступна. Попробуй обновить её
          позже.
        </ErrorState>
      )}
      {state === "empty" && (
        <EmptyState>
          Лента ответила, но пока не вернула новых материалов.
        </EmptyState>
      )}
      {state === "ready" && (
        <div className="news-list" aria-label="Список новостей">
          {news.map((article) => {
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
                className="news-item"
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
        </div>
      )}
    </Card>
  );
}
