import { useEffect, useRef } from "react";
import type { TouchEvent } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from "lucide-react";
import { Card } from "./Card";
import { iso, monthDays } from "../lib/dates";
import type { Logs } from "../types";

type Props = {
  selected: string;
  today: string;
  view: Date;
  logs: Logs;
  habitsTotal: number;
  onSelect: (date: string) => void;
  onViewChange: (date: Date) => void;
  onToday: () => void;
};

const spokenDate = new Intl.DateTimeFormat("ru-RU", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});

export function CalendarCard({
  selected,
  today,
  view,
  logs,
  habitsTotal,
  onSelect,
  onViewChange,
  onToday,
}: Props) {
  const days = monthDays(view);
  const dayRefs = useRef(new Map<string, HTMLButtonElement>());
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  // Свайп по сетке на телефоне: влево — следующий день, вправо — предыдущий.
  // Срабатывает только на явно горизонтальном жесте, вертикальная прокрутка
  // страницы не страдает.
  const shiftDay = (delta: number) => {
    const next = new Date(`${selected}T12:00:00`);
    next.setDate(next.getDate() + delta);
    onSelect(iso(next));
    if (
      next.getMonth() !== view.getMonth() ||
      next.getFullYear() !== view.getFullYear()
    ) {
      onViewChange(new Date(next.getFullYear(), next.getMonth(), 1));
    }
  };

  const handleTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    const touch = event.touches[0];
    if (touch) touchStart.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    const start = touchStart.current;
    touchStart.current = null;
    const touch = event.changedTouches[0];
    if (!start || !touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    shiftDay(dx < 0 ? 1 : -1);
  };
  // День, на который нужно перевести фокус после ближайшего рендера.
  const pendingFocus = useRef<string | null>(null);

  // Фокус ставим в эффекте после коммита: к этому моменту кнопки нового
  // месяца уже смонтированы, и мы не зависим от таймингов requestAnimationFrame.
  useEffect(() => {
    const key = pendingFocus.current;
    if (!key) return;
    pendingFocus.current = null;
    dayRefs.current.get(key)?.focus();
  });

  const moveTo = (date: Date) => {
    const key = iso(date);
    pendingFocus.current = key;
    onViewChange(new Date(date.getFullYear(), date.getMonth(), 1));
    onSelect(key);
  };

  const handleDayKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    day: Date,
  ) => {
    const offsets: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -7,
      ArrowDown: 7,
    };
    if (event.key in offsets) {
      event.preventDefault();
      const next = new Date(
        day.getFullYear(),
        day.getMonth(),
        day.getDate() + offsets[event.key],
      );
      moveTo(next);
      return;
    }
    if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      moveTo(
        event.key === "Home"
          ? new Date(day.getFullYear(), day.getMonth(), 1)
          : new Date(day.getFullYear(), day.getMonth() + 1, 0),
      );
    }
  };
  const monthName = new Intl.DateTimeFormat("ru-RU", { month: "long" }).format(
    view,
  );
  // «декабрь» и «2026» разнесены по краям строки — как в референсе.

  return (
    <Card
      id="calendar"
      className="calendar-card"
      eyebrow="ПЛАН НА ДЕНЬ"
      title="Календарь"
      icon={
        <CalendarDays className="muted-icon" size={22} aria-hidden="true" />
      }
    >
      <div className="calendar-nav" role="group" aria-label="Выбор месяца">
        <button
          className="round-button"
          type="button"
          onClick={() =>
            onViewChange(new Date(view.getFullYear(), view.getMonth() - 1, 1))
          }
          aria-label="Предыдущий месяц"
        >
          <ChevronLeft size={17} aria-hidden="true" />
        </button>
        <strong aria-live="polite">{monthName}</strong>
        <span className="calendar-year" aria-hidden="true">
          {view.getFullYear()}
        </span>
        <button
          className="round-button"
          type="button"
          onClick={() =>
            onViewChange(new Date(view.getFullYear(), view.getMonth() + 1, 1))
          }
          aria-label="Следующий месяц"
        >
          <ChevronRight size={17} aria-hidden="true" />
        </button>
      </div>
      <div className="weekdays" aria-hidden="true">
        {["пн", "вт", "ср", "чт", "пт", "сб", "вс"].map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>
      <div
        className="calendar-grid"
        role="group"
        aria-label={`${monthName} ${view.getFullYear()}`}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {days.map((day, index) => {
          const key = day ? iso(day) : `blank-${index}`;
          if (!day)
            return (
              <span className="day day-empty" key={key} aria-hidden="true" />
            );
          const todayLabel = key === today ? " — сегодня" : "";
          const marked = Object.values(logs[key] || {}).filter(Boolean).length;
          const loggedLabel = marked
            ? habitsTotal
              ? ` — отмечено ${marked} из ${habitsTotal}`
              : ` — отмечено ${marked}`
            : "";
          return (
            <button
              key={key}
              className={`day ${key === selected ? "selected" : ""} ${key === today ? "today" : ""} ${loggedLabel ? "has-log" : ""}`}
              type="button"
              ref={(node) => {
                if (node) dayRefs.current.set(key, node);
                else dayRefs.current.delete(key);
              }}
              onClick={() => onSelect(key)}
              onKeyDown={(event) => handleDayKeyDown(event, day)}
              tabIndex={key === selected ? 0 : -1}
              aria-label={`${spokenDate.format(day)}${todayLabel}${loggedLabel}`}
              title={`${spokenDate.format(day)}${todayLabel}${loggedLabel}`}
              aria-pressed={key === selected}
              aria-current={key === today ? "date" : undefined}
            >
              {day.getDate()}
            </button>
          );
        })}
      </div>
      <button className="text-button" type="button" onClick={onToday}>
        Вернуться к сегодня <RotateCcw size={14} aria-hidden="true" />
      </button>
    </Card>
  );
}
