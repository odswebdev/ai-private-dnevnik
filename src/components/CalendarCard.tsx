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
  onSelect,
  onViewChange,
  onToday,
}: Props) {
  const days = monthDays(view);
  const monthName = new Intl.DateTimeFormat("ru-RU", {
    month: "long",
    year: "numeric",
  }).format(view);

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
      <div className="calendar-grid" role="group" aria-label={monthName}>
        {days.map((day, index) => {
          const key = day ? iso(day) : `blank-${index}`;
          if (!day)
            return (
              <span className="day day-empty" key={key} aria-hidden="true" />
            );
          const todayLabel = key === today ? " — сегодня" : "";
          const loggedLabel = Object.values(logs[key] || {}).some(Boolean)
            ? " — есть отметки"
            : "";
          return (
            <button
              key={key}
              className={`day ${key === selected ? "selected" : ""} ${key === today ? "today" : ""} ${loggedLabel ? "has-log" : ""}`}
              type="button"
              onClick={() => onSelect(key)}
              aria-label={`${spokenDate.format(day)}${todayLabel}${loggedLabel}`}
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
