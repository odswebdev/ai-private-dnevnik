import { describe, expect, it } from "vitest";
import {
  ageAndSign,
  formatAge,
  iso,
  isValidIsoDate,
  monthDays,
  sortNews,
} from "./utils";
import { countMatches, matchInterest } from "./lib/newsRanking";
import {
  drawTarot,
  horoscopeOptions,
  nextHoroscope,
  tarotDeck,
  tarotReading,
} from "./lib/entertainment";
import { isAvatarData, AVATAR_MAX_DATA_LENGTH, fileToAvatar } from "./lib/image";
import type { News } from "./types";

describe("ageAndSign", () => {
  it("calculates age before birthday correctly", () => {
    expect(ageAndSign("2000-12-30", new Date("2026-12-29T12:00:00"))).toEqual({
      age: 25,
      sign: "Козерог",
    });
  });

  it("calculates age after birthday and zodiac sign", () => {
    expect(ageAndSign("1995-07-25", new Date("2026-12-29T12:00:00"))).toEqual({
      age: 31,
      sign: "Лев",
    });
  });

  it("handles zodiac boundaries and rejects invalid or future dates", () => {
    expect(ageAndSign("2000-01-20", new Date("2026-12-29T12:00:00")).sign).toBe(
      "Водолей",
    );
    expect(ageAndSign("2000-12-22", new Date("2026-12-29T12:00:00")).sign).toBe(
      "Козерог",
    );
    expect(ageAndSign("not-a-date")).toEqual({ age: null, sign: "" });
    expect(ageAndSign("2000-02-31")).toEqual({ age: null, sign: "" });
    expect(ageAndSign("2030-01-01", new Date("2026-12-29T12:00:00"))).toEqual({
      age: null,
      sign: "",
    });
  });
});

describe("calendar and ranking", () => {
  it("formats local dates without UTC day shifts and validates leap days", () => {
    const localDate = new Date(2026, 11, 8, 0, 30);
    expect(iso(localDate)).toBe("2026-12-08");
    expect(isValidIsoDate("2024-02-29")).toBe(true);
    expect(isValidIsoDate("2025-02-29")).toBe(false);
  });

  it("creates a leap-year calendar", () => {
    expect(
      monthDays(new Date("2024-02-15T12:00:00")).filter(Boolean),
    ).toHaveLength(29);
  });
  it("puts interested and disliked news in the expected order", () => {
    const items: News[] = [
      {
        id: "a",
        title: "A",
        source: "S",
        url: "#",
        category: "Наука",
        description: "",
        publishedAt: new Date().toISOString(),
      },
      {
        id: "b",
        title: "B",
        source: "S",
        url: "#",
        category: "Спорт",
        description: "",
        publishedAt: new Date().toISOString(),
      },
    ];
    const profile = { name: "", birthDate: "", interests: ["Наука"], avatar: "" };
    expect(sortNews(items, profile, { b: "dislike" })[0].id).toBe("a");
  });
});

describe("formatAge", () => {
  it("declines the age noun correctly", () => {
    expect(formatAge(21)).toBe("21 год");
    expect(formatAge(22)).toBe("22 года");
    expect(formatAge(25)).toBe("25 лет");
    expect(formatAge(11)).toBe("11 лет");
    expect(formatAge(0)).toBe("0 лет");
    expect(formatAge(null)).toBe("");
  });
});

describe("entertainment generators", () => {
  it("builds horoscope options per zodiac element", () => {
    expect(horoscopeOptions("Лев")).toHaveLength(24);
    expect(horoscopeOptions("Лев")).not.toEqual(horoscopeOptions("Рак"));
    expect(horoscopeOptions("Неизвестный знак")).toHaveLength(24);
  });

  it("returns a deterministic first horoscope and cycles through variants", () => {
    const first = nextHoroscope("Лев", "2026-12-08");
    expect(nextHoroscope("Лев", "2026-12-08")).toBe(first);
    const second = nextHoroscope("Лев", "2026-12-08", first);
    expect(second).not.toBe(first);
    expect(horoscopeOptions("Лев")).toContain(second);
  });

  it("draws a card from the deck and explains it", () => {
    const card = drawTarot(() => 0.5);
    expect(tarotDeck.map((item) => item.name)).toContain(card);
    expect(card).not.toContain("перевёрнутая");
    const reading = tarotReading(card);
    expect(reading.meaning.length).toBeGreaterThan(10);
    expect(reading.reversed).toBe(false);
  });

  it("parses reversed cards", () => {
    const reading = tarotReading("Солнце (перевёрнутая)");
    expect(reading.name).toBe("Солнце");
    expect(reading.reversed).toBe(true);
    expect(reading.meaning).toContain("Радость");
  });
});

describe("interest matching", () => {
  const article = (title: string, description = "", category = "Россия"): News => ({
    id: title,
    title,
    source: "Тест",
    url: "https://example.com",
    category,
    description,
    publishedAt: new Date().toISOString(),
  });

  it("matches interests by keywords in title and description", () => {
    expect(
      matchInterest(article("Зенит победил в матче чемпионата"), ["Спорт"]),
    ).toBe("Спорт");
    expect(
      matchInterest(article("Xiaomi показала новый смартфон"), ["Технологии"]),
    ).toBe("Технологии");
    expect(
      matchInterest(article("Премьера фильма прошла в столице"), ["Кино"]),
    ).toBe("Кино");
    expect(
      matchInterest(article("Учёные описали новый вид"), ["Наука"]),
    ).toBe("Наука");
    expect(matchInterest(article("Курс рубля вырос"), ["Спорт"])).toBeUndefined();
  });

  it("counts matching articles for the live hint", () => {
    const news = [
      article("Матч закончился вничью"),
      article("Курс рубля вырос"),
    ];
    expect(countMatches(news, ["Спорт"])).toBe(1);
    expect(countMatches(news, [])).toBe(0);
  });
});

describe("isAvatarData", () => {
  const png =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

  it("accepts a base64 image data url", () => {
    expect(isAvatarData(png)).toBe(true);
    expect(isAvatarData("data:image/webp;base64,UklGRiIAAABXRUJQVlA4")).toBe(true);
  });

  it("rejects anything that is not an image data url", () => {
    expect(isAvatarData("")).toBe(false);
    expect(isAvatarData("javascript:alert(1)")).toBe(false);
    expect(isAvatarData("https://example.com/a.png")).toBe(false);
    expect(isAvatarData("data:text/html;base64,PHNjcmlwdD4=")).toBe(false);
    expect(isAvatarData(42)).toBe(false);
    expect(isAvatarData(null)).toBe(false);
  });

  it("rejects an avatar that would not fit into localStorage", () => {
    const huge = `data:image/png;base64,${"A".repeat(AVATAR_MAX_DATA_LENGTH)}`;
    expect(isAvatarData(huge)).toBe(false);
  });
});

describe("fileToAvatar", () => {
  it("refuses a file that is not an image before touching the canvas", async () => {
    const file = new File(["hello"], "notes.txt", { type: "text/plain" });
    await expect(fileToAvatar(file)).rejects.toThrow(/не изображение/i);
  });

  it("refuses an image larger than the limit", async () => {
    const big = new File([new Uint8Array(9 * 1024 * 1024)], "big.jpg", {
      type: "image/jpeg",
    });
    await expect(fileToAvatar(big)).rejects.toThrow(/8 МБ/);
  });
});
