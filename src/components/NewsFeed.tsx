import {
  ChevronDown,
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
import type { MouseEvent as ReactMouseEvent } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { rankNews } from "../lib/newsRanking";
import { copyText } from "../lib/clipboard";
import { isEmbedded } from "../lib/environment";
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
  /** Сообщение для тоста: например, когда песочница не пускает вкладку. */
  onNotify?: (message: string) => void;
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
  onNotify,
}: Props) {
  const [limit, setLimit] = useState(PAGE_SIZE);
  // id раскрытой новости: лид показан целиком, под ним — разбор счёта.
  const [expandedId, setExpandedId] = useState<string | null>(null);
  // Превью лида по наведению: только там, где есть настоящий курсор.
  const [preview, setPreview] = useState<{
    id: string;
    left: number;
    top: number;
    width: number;
    above: boolean;
  } | null>(null);
  const previewTimer = useRef<number | null>(null);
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

  /**
   * Открытие новости. В обычном браузере работает сама ссылка с
   * `target="_blank"`. В песочнице предпросмотра новые вкладки запрещены, и
   * клик молча ничего не делал — тогда копируем ссылку и говорим об этом.
   */
  const openArticle = (
    _event: ReactMouseEvent<HTMLAnchorElement>,
    url: string,
  ) => {
    // В обычной вкладке ничего не перехватываем: target="_blank" открывает
    // новость в новой вкладке сам.
    if (!isEmbedded()) return;
    // Во встроенном окне песочница может запретить новую вкладку. Через
    // полсекунды проверяем фокус: если он остался у нас, вкладка не открылась —
    // копируем ссылку и честно об этом говорим.
    window.setTimeout(() => {
      if (!document.hasFocus()) return;
      void copyText(url).then((copied) =>
        onNotify?.(
          copied
            ? "Встроенное окно не пустило новую вкладку — ссылка скопирована"
            : `Новую вкладку блокирует предпросмотр. Ссылка: ${url}`,
        ),
      );
    }, 600);
  };

  /** Только устройства с настоящим курсором: на тач-экранах наведения нет. */
  const canHover = () =>
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  const hidePreview = () => {
    if (previewTimer.current !== null) {
      window.clearTimeout(previewTimer.current);
      previewTimer.current = null;
    }
    setPreview(null);
  };

  const showPreview = (article: News, element: HTMLElement) => {
    // Раскрытая новость и так показывает лид целиком — превью не нужно.
    if (expandedId === article.id || !canHover()) return;
    if (article.description.length <= 150) return;
    if (previewTimer.current !== null) window.clearTimeout(previewTimer.current);
    previewTimer.current = window.setTimeout(() => {
      const rect = element.getBoundingClientRect();
      const width = Math.min(360, Math.max(240, rect.width - 20));
      const left = Math.max(8, Math.min(rect.left + 6, window.innerWidth - width - 8));
      // Над новостью, если есть место, иначе под ней.
      const above = rect.top > 280;
      setPreview({
        id: article.id,
        left,
        top: above ? rect.top - 10 : rect.bottom + 10,
        width,
        above,
      });
    }, 420);
  };

  // Esc закрывает и раскрытую новость, и превью — как обычная подсказка.
  useEffect(() => {
    if (!expandedId && !preview) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setExpandedId(null);
      hidePreview();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [expandedId, preview]);

  // Превью привязано к месту новости на экране: при прокрутке его надо убрать.
  useEffect(() => {
    if (!preview) return;
    const onScroll = () => hidePreview();
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onScroll);
    };
  }, [preview]);

  useEffect(
    () => () => {
      if (previewTimer.current !== null) window.clearTimeout(previewTimer.current);
    },
    [],
  );

  const previewArticle = preview
    ? news.find((article) => article.id === preview.id)
    : undefined;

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
          «не интересно» −6. «Подробнее» показывает счёт материала и ссылку на
          сайт, при наведении видно начало лида.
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
          {visible.map((article, index) => {
            const ranking = rankNews(article, profile, feedback);
            const expanded = expandedId === article.id;
            const detailsId = `news-details-${index}`;
            const truncated = article.description.length > 150;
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
                className={`news-item${ranking.matchedInterest ? " news-item--matched" : ""}${expanded ? " news-item--open" : ""}`}
                key={article.id}
                onPointerEnter={(event) => showPreview(article, event.currentTarget)}
                onPointerLeave={hidePreview}
              >
                <div className="news-content">
                  <div className="news-title-line">
                    {article.url ? (
                      <a
                        href={article.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(event) => openArticle(event, article.url)}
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
                    <p className="news-lead">
                      {expanded || !truncated
                        ? article.description
                        : `${article.description.slice(0, 150)}…`}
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
                  {/* Разбор счёта и ссылка на сайт: в RSS нет текста статьи,
                      поэтому «подробнее» — это лид целиком плюс объяснение,
                      почему материал оказался на этом месте. */}
                  <div className="news-details" id={detailsId} hidden={!expanded}>
                    <dl className="news-score">
                      <div>
                        <dt>Счёт</dt>
                        <dd>{ranking.score.toFixed(1)}</dd>
                      </div>
                      <div>
                        <dt>Интерес</dt>
                        <dd>
                          {ranking.matchedInterest
                            ? `${ranking.matchedInterest} +6`
                            : "не совпал"}
                        </dd>
                      </div>
                      <div>
                        <dt>Свежесть</dt>
                        <dd>+{ranking.freshness.toFixed(1)}</dd>
                      </div>
                      <div>
                        <dt>Отметка</dt>
                        <dd>
                          {ranking.reaction > 0
                            ? "+4"
                            : ranking.reaction < 0
                              ? "−6"
                              : "нет"}
                        </dd>
                      </div>
                    </dl>
                    {article.url && (
                      <a
                        className="news-open"
                        href={article.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(event) => openArticle(event, article.url)}
                      >
                        Открыть на сайте
                        <ExternalLink size={13} aria-hidden="true" />
                      </a>
                    )}
                  </div>
                  <button
                    className="news-toggle"
                    type="button"
                    aria-expanded={expanded}
                    aria-controls={detailsId}
                    onClick={() => {
                      // Превью висит по наведению и перекрыло бы раскрытый
                      // текст — при раскрытии убираем его сразу.
                      hidePreview();
                      setExpandedId(expanded ? null : article.id);
                    }}
                  >
                    <span>{expanded ? "Свернуть" : "Подробнее"}</span>
                    <ChevronDown size={14} aria-hidden="true" />
                  </button>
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
      {preview &&
        previewArticle &&
        createPortal(
          <div
            className={`news-preview${preview.above ? " news-preview--above" : ""}`}
            style={{ left: preview.left, top: preview.top, width: preview.width }}
            aria-hidden="true"
          >
            <p className="news-preview-lead">
              {previewArticle.description.slice(0, 420)}
              {previewArticle.description.length > 420 ? "…" : ""}
            </p>
            <span className="news-preview-meta">
              {previewArticle.source} · {formatPublishedDate(previewArticle.publishedAt)}
            </span>
          </div>,
          document.body,
        )}
    </Card>
  );
}
