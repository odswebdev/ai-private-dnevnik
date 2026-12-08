import type { RefObject } from "react";
import { Check, ListChecks, Plus, Sparkles, Trash2 } from "lucide-react";
import { Card } from "./Card";
import { EmptyState } from "./EmptyState";
import { formatDate } from "../lib/dates";
import type { Habit } from "../types";

type Props = {
  inputRef?: RefObject<HTMLInputElement | null>;
  selected: string;
  habits: Habit[];
  logs: Record<string, boolean>;
  history: { week: number; month: number };
  draft: string;
  onDraftChange: (value: string) => void;
  onAdd: () => void;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
};

export function HabitsCard({
  inputRef,
  selected,
  habits,
  logs,
  history,
  draft,
  onDraftChange,
  onAdd,
  onToggle,
  onDelete,
}: Props) {
  const completed = habits.filter((habit) => logs[habit.id]).length;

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
      icon={<ListChecks className="muted-icon" size={21} aria-hidden="true" />}
    >
      <div className="habit-history" aria-label="История выполнений">
        <span>За 7 дней: {history.week}</span>
        <span>За 30 дней: {history.month}</span>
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
                style={{
                  borderColor: habit.color,
                  background: done ? habit.color : undefined,
                }}
                onClick={() => onToggle(habit.id)}
                aria-label={`${done ? "Снять отметку" : "Отметить"}: ${habit.title}`}
                aria-pressed={done}
              >
                {done && <Check size={15} aria-hidden="true" />}
              </button>
              <span>{habit.title}</span>
              <button
                className="delete-button"
                type="button"
                onClick={() => onDelete(habit.id)}
                aria-label={`Удалить привычку: ${habit.title}`}
              >
                <Trash2 size={15} aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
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
