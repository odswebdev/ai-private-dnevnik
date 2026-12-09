import type { CSSProperties, RefObject } from "react";
import { Check, ListChecks, Plus, Sparkles, Trash2 } from "lucide-react";
import { Card } from "./Card";
import { EmptyState } from "./EmptyState";
import { formatDate, iso, monthDays } from "../lib/dates";
import { rhythm as buildRhythm } from "../lib/habits";
import type { Habit, Logs } from "../types";

type Props = {
  inputRef?: RefObject<HTMLInputElement | null>;
  selected: string;
  today: string;
  habits: Habit[];
  logs: Record<string, boolean>;
  allLogs: Logs;
  history: { week: number; month: number };
  streak: number;
  draft: string;
  onDraftChange: (value: string) => void;
  onAdd: () => void;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
  onSelectDay: (date: string) => void;
};

export function HabitsCard({
  inputRef,
  selected,
  today,
  habits,
  logs,
  allLogs,
  history,
  streak,
  draft,
  onDraftChange,
  onAdd,
  onToggle,
  onDelete,
  onSelectDay,
}: Props) {
  const completed = habits.filter((habit) => logs[habit.id]).length;
  const rhythm = buildRhythm(allLogs, habits, selected);
  // Карта месяца: та же информация, что в столбиках за неделю, но видно
  // весь месяц — где провалы, а где ровный ритм.
  const monthStart = new Date(`${selected}T12:00:00`);
  const monthCells = monthDays(monthStart);
  const monthLabel = new Intl.DateTimeFormat("ru-RU", { month: "long" }).format(
    monthStart,
  );

  return (
    <Card
      id="habits"
      className="habits-card"
      eyebrow={formatDate(selected).toLocaleUpperCase("ru-RU")}
      title={
        <>
          Привычки{" "}
          <span
            className="count-badge"
            aria-label={`${completed} из ${habits.length} выполнено`}
          >
            {completed}/{habits.length}
          </span>
        </>
      }
      icon={<ListChecks className="muted-icon" size={18} aria-hidden="true" />}
    >
      <div className="habit-history" aria-label="История выполнений">
        <span>За 7 дней: {history.week}</span>
        <span>За 30 дней: {history.month}</span>
        {streak > 0 && <span>Серия: {streak} дн.</span>}
      </div>
      <div className="habit-list">
        {habits.length === 0 && (
          <EmptyState icon={<Sparkles size={20} aria-hidden="true" />}>
            Добавь первую привычку — маленькие шаги складываются в ритм.
          </EmptyState>
        )}
        {habits.map((habit) => {
          const done = Boolean(logs[habit.id]);
          return (
            <div className={`habit-row ${done ? "done" : ""}`} key={habit.id}>
              <button
                className="check-button"
                type="button"
                style={{ "--habit-color": habit.color } as CSSProperties}
                onClick={() => onToggle(habit.id)}
                aria-label={`${done ? "Снять отметку" : "Отметить"}: ${habit.title}`}
                aria-pressed={done}
              >
                {done && <Check size={14} aria-hidden="true" />}
              </button>
              <span>{habit.title}</span>
              <button
                className="delete-button"
                type="button"
                onClick={() => onDelete(habit.id)}
                aria-label={`Удалить привычку: ${habit.title}`}
              >
                <Trash2 size={14} aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>

      {habits.length > 0 && (
        <div className="rhythm">
          <div className="rhythm-head">
            <span>Ритм недели</span>
            <span>{rhythm.reduce((sum, day) => sum + day.done, 0)} отметок</span>
          </div>
          <div className="rhythm-bars" role="group" aria-label="Ритм за семь дней">
            {rhythm.map((day) => {
              const ratio = day.total ? day.done / day.total : 0;
              return (
                <button
                  type="button"
                  key={day.date}
                  className="rhythm-day"
                  data-selected={day.date === selected}
                  data-last={day.date === today}
                  onClick={() => onSelectDay(day.date)}
                  aria-label={day.label}
                  aria-pressed={day.date === selected}
                  title={day.label}
                >
                  <span className="rhythm-bar" aria-hidden="true">
                    <i style={{ height: `${Math.max(ratio * 100, 4)}%` }} />
                  </span>
                  {/* День недели — декорация для глаза: подпись уже в aria-label,
                      а текстовый узел спорил бы с ней (WCAG 2.5.3). */}
                  <small aria-hidden="true" data-weekday={day.weekday} />
                </button>
              );
            })}
          </div>
        </div>
      )}

      {habits.length > 0 && (
        <div className="heatmap">
          <div className="rhythm-head">
            <span>Карта месяца</span>
            <span>{monthLabel}</span>
          </div>
          <div
            className="heatmap-grid"
            role="group"
            aria-label={`Отметки за ${monthLabel}`}
          >
            {monthCells.map((day, index) => {
              if (!day)
                return (
                  <span
                    className="heatmap-cell heatmap-cell--empty"
                    key={`empty-${index}`}
                    aria-hidden="true"
                  />
                );
              const key = iso(day);
              const done = Object.values(allLogs[key] || {}).filter(
                Boolean,
              ).length;
              const ratio = habits.length ? done / habits.length : 0;
              const level = done === 0 ? 0 : Math.min(4, Math.ceil(ratio * 4));
              const label = `${formatDate(key)} — ${
                habits.length ? `отмечено ${done} из ${habits.length}` : "нет привычек"
              }`;
              return (
                <button
                  key={key}
                  className={`heatmap-cell${key === selected ? " is-selected" : ""}${key === today ? " is-today" : ""}`}
                  type="button"
                  style={{ "--level": level } as CSSProperties}
                  onClick={() => onSelectDay(key)}
                  aria-label={label}
                  aria-pressed={key === selected}
                  title={label}
                />
              );
            })}
          </div>
        </div>
      )}

      <div className="add-habit">
        <input
          ref={inputRef}
          value={draft}
          maxLength={80}
          onChange={(event) => onDraftChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              onAdd();
            }
          }}
          placeholder="Новая привычка..."
          aria-label="Новая привычка"
        />
        <button
          className="primary-small"
          type="button"
          onClick={onAdd}
          disabled={!draft.trim()}
        >
          <Plus size={16} aria-hidden="true" /> Добавить
        </button>
      </div>
    </Card>
  );
}
