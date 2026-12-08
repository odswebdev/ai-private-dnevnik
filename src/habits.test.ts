import { describe, expect, it } from "vitest";
import { completedOn, rhythm, streak } from "./lib/habits";
import type { Habit } from "./types";

const habits: Habit[] = [
  { id: "h1", title: "Разминка", color: "#a8402a", createdAt: "2026-12-01" },
  { id: "h2", title: "Чтение", color: "#3d5c48", createdAt: "2026-12-01" },
];

describe("привычки: подсчёты для ритма и серии", () => {
  it("считает выполненные привычки за день", () => {
    expect(completedOn({ "2026-12-08": { h1: true } }, habits, "2026-12-08")).toBe(1);
    expect(completedOn({}, habits, "2026-12-08")).toBe(0);
    expect(completedOn({ "2026-12-08": { h1: true, h2: true } }, habits, "2026-12-08")).toBe(2);
  });

  it("строит семь дней ритма, заканчивая выбранной датой", () => {
    const logs = { "2026-12-08": { h1: true }, "2026-12-07": { h1: true, h2: true } };
    const days = rhythm(logs, habits, "2026-12-08");
    expect(days).toHaveLength(7);
    expect(days[6].date).toBe("2026-12-08");
    expect(days[6].done).toBe(1);
    expect(days[5].done).toBe(2);
    expect(days[0].date).toBe("2026-12-02");
    expect(days[6].weekday).toMatch(/^[а-я]{2}$/);
  });

  it("переходит через границу месяца", () => {
    const days = rhythm({}, habits, "2026-03-02");
    expect(days.map((day) => day.date)).toEqual([
      "2026-02-24",
      "2026-02-25",
      "2026-02-26",
      "2026-02-27",
      "2026-02-28",
      "2026-03-01",
      "2026-03-02",
    ]);
  });

  it("считает серию и не обрывает её из-за незакрытого сегодня", () => {
    const logs = {
      "2026-12-08": { h1: true }, // сегодня ещё не всё отмечено
      "2026-12-07": { h1: true, h2: true },
      "2026-12-06": { h1: true, h2: true },
      "2026-12-05": { h1: true },
    };
    expect(streak(logs, habits, "2026-12-08")).toBe(2);
  });

  it("серия равна нулю, если вчера и позавчера день не закрыт", () => {
    expect(streak({ "2026-12-08": { h1: true, h2: true } }, habits, "2026-12-08")).toBe(1);
    expect(streak({}, habits, "2026-12-08")).toBe(0);
    expect(streak({}, [], "2026-12-08")).toBe(0);
  });
});
