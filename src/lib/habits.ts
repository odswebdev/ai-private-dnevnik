import { iso } from "./dates";
import type { Habit, Logs } from "../types";

export type RhythmDay = {
  date: string;
  done: number;
  total: number;
  /** Короткое имя дня недели: «пн», «вт»… */
  weekday: string;
  /** Подпись для скринридера. */
  label: string;
};

const weekdayFormat = new Intl.DateTimeFormat("ru-RU", { weekday: "short" });
const dayFormat = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "long",
});

/** Сколько привычек выполнено в конкретный день. */
export function completedOn(logs: Logs, habits: Habit[], date: string) {
  const day = logs[date] || {};
  return habits.filter((habit) => day[habit.id]).length;
}

/**
 * Полоски «ритма» за последние дни, включая endDate.
 * Возвращает массив от самого раннего дня к endDate.
 */
export function rhythm(
  logs: Logs,
  habits: Habit[],
  endDate: string,
  days = 7,
): RhythmDay[] {
  const end = new Date(`${endDate}T12:00:00`);
  if (!Number.isFinite(end.getTime())) return [];
  const result: RhythmDay[] = [];
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const date = new Date(
      end.getFullYear(),
      end.getMonth(),
      end.getDate() - offset,
    );
    const key = iso(date);
    const done = completedOn(logs, habits, key);
    const total = habits.length;
    result.push({
      date: key,
      done,
      total,
      weekday: weekdayFormat.format(date),
      label: `${dayFormat.format(date)} — ${done} из ${total} привычек`,
    });
  }
  return result;
}

/**
 * Длина серии: сколько дней подряд закрыто полностью.
 * Незакрытый сегодняшний день серию не обрывает — он ещё идёт.
 */
export function streak(logs: Logs, habits: Habit[], today: string): number {
  if (habits.length === 0) return 0;
  const isComplete = (date: Date) =>
    habits.every((habit) => Boolean((logs[iso(date)] || {})[habit.id]));

  const cursor = new Date(`${today}T12:00:00`);
  if (!Number.isFinite(cursor.getTime())) return 0;
  if (!isComplete(cursor)) cursor.setDate(cursor.getDate() - 1);

  let count = 0;
  while (count < 366 && isComplete(cursor)) {
    count += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return count;
}
