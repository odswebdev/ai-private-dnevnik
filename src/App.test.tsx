// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import App from "./App";
import { iso } from "./lib/dates";
import { ErrorBoundary } from "./components/ErrorBoundary";

const STORAGE_KEY = "my-day-dashboard-v1";

/** Сколько всего точек нарисовано на кубике (все видимые грани). */
function countHalf(container: HTMLElement) {
  return container.querySelectorAll(".die-face circle").length;
}

// Дата публикации считается от текущего момента, иначе тест на причину
// ранжирования («Свежее: менее суток») начинает падать на следующий день.
function hoursAgo(hours: number) {
  const date = new Date(Date.now() - hours * 3600 * 1000);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:00`;
}

const validItem = {
  guid: "news-1",
  title: "Новый городской проект - РИА Новости",
  link: "https://ria.ru/example",
  author: "",
  pubDate: hoursAgo(2),
  description: "<p>Короткое описание события.</p>",
};

function mockFeed(items = [validItem]) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        status: "ok",
        feed: { title: "Российские СМИ" },
        items,
      }),
    }),
  );
}

beforeEach(() => {
  localStorage.clear();
  mockFeed();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("dashboard scenarios", () => {
  it("loads Russian news, rejects unsafe article URLs and renders descriptions as text", async () => {
    const user = userEvent.setup();
    mockFeed([
      {
        ...validItem,
        description:
          "<p>Короткое описание события.</p><script>window.pwned = true</script>",
      },
      {
        ...validItem,
        guid: "unsafe",
        title: "Опасная ссылка",
        link: "javascript:alert(1)",
      },
    ]);
    render(<App />);
    expect(
      (
        await screen.findByRole("link", { name: "Новый городской проект" })
      ).getAttribute("href"),
    ).toBe("https://ria.ru/example");
    expect(screen.getByText("Короткое описание события.")).toBeTruthy();
    expect(screen.queryByText("Опасная ссылка")).toBeNull();
    expect((window as any).pwned).toBeUndefined();

    const like = screen.getByRole("button", { name: "Интересно" });
    await user.click(like);
    expect(like.getAttribute("aria-pressed")).toBe("true");
    await user.click(
      screen.getByRole("button", { name: "Сбросить адаптацию новостей" }),
    );
    expect(like.getAttribute("aria-pressed")).toBe("false");
  });

  it("expands a news lead to the whole RSS summary and closes it with Escape", async () => {
    const user = userEvent.setup();
    // Лид длиннее 150 знаков: в свёрнутом виде конец скрыт.
    const longLead = `${"Подробности события. ".repeat(10)}Финал лида.`;
    mockFeed([{ ...validItem, description: `<p>${longLead}</p>` }]);
    render(<App />);
    await screen.findByRole("link", { name: "Новый городской проект" });

    const toggle = screen.getByRole("button", { name: /Подробнее/i });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByText(/Финал лида/)).toBeNull();

    await user.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText(/Финал лида/)).toBeTruthy();
    // В раскрытом блоке — разбор счёта и ссылка на сайт.
    expect(screen.getByText("Счёт")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Открыть на сайте/i })).toBeTruthy();

    await user.keyboard("{Escape}");
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByText(/Финал лида/)).toBeNull();
  });

  it("exports the store as a JSON file from the profile dialog", async () => {
    const user = userEvent.setup();
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        profile: { name: "Аня", birthDate: "1995-07-25" },
        habits: [{ id: "h1", title: "Прогулка", color: "#e9bf83", createdAt: "2026-12-01" }],
      }),
    );
    const createObjectURL = vi.fn((_blob: Blob) => "blob:my-day");
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, "createObjectURL", {
      value: createObjectURL,
      configurable: true,
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      value: revokeObjectURL,
      configurable: true,
    });
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);

    render(<App />);
    await screen.findByRole("link", { name: "Новый городской проект" });
    await user.click(screen.getByRole("button", { name: /Открыть профиль/i }));
    await user.click(
      await screen.findByRole("button", { name: /Экспорт в JSON/i }),
    );

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    const file = createObjectURL.mock.calls[0][0];
    // jsdom-овский Blob не умеет text(), поэтому читаем через FileReader.
    const raw = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsText(file);
    });
    const payload = JSON.parse(raw);
    expect(payload.app).toBe("my-day-dashboard");
    expect(payload.store.profile.name).toBe("Аня");
    expect(payload.store.habits).toHaveLength(1);
    expect(typeof payload.exportedAt).toBe("string");
    // Файл именно скачивается, а не открывается в той же вкладке.
    expect(click).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("status").textContent).toContain("JSON");

    click.mockRestore();
    delete (URL as unknown as Record<string, unknown>).createObjectURL;
    delete (URL as unknown as Record<string, unknown>).revokeObjectURL;
  });

  it("imports a backup file after confirmation and replaces the store", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("link", { name: "Новый городской проект" });
    await user.click(screen.getByRole("button", { name: /Открыть профиль/i }));

    const input = document.querySelector(
      'input[accept="application/json,.json"]',
    ) as HTMLInputElement;
    expect(input).toBeTruthy();
    const backup = {
      app: "my-day-dashboard",
      version: 1,
      exportedAt: "2026-12-01T10:00:00.000Z",
      store: {
        profile: {
          name: "Импорт",
          birthDate: "1990-02-02",
          interests: ["Наука"],
          avatar: "",
        },
        habits: [
          {
            id: "i1",
            title: "Из файла",
            color: "#9ec49b",
            createdAt: "2026-12-01",
          },
        ],
        logs: { "2026-12-05": { i1: true } },
        feedback: {},
        tarot: {},
        horoscope: {},
        affirmations: {},
        dice: {},
      },
    };
    const file = new File([JSON.stringify(backup)], "backup.json", {
      type: "application/json",
    });
    // Поле скрытое, поэтому меняем его напрямую.
    fireEvent.change(input, { target: { files: [file] } });

    // Перед заменой показываем, что внутри файла.
    expect(await screen.findByText(/привычек — 1/)).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Заменить данные" }));

    expect(await screen.findByText("Из файла")).toBeTruthy();
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)!);
    expect(saved.profile.name).toBe("Импорт");
    expect(saved.habits).toHaveLength(1);
    expect(saved.logs["2026-12-05"]).toEqual({ i1: true });
  });

  it("rejects a file that is not a backup", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("link", { name: "Новый городской проект" });
    await user.click(screen.getByRole("button", { name: /Открыть профиль/i }));
    const input = document.querySelector(
      'input[accept="application/json,.json"]',
    ) as HTMLInputElement;
    const file = new File(["{не json"], "bad.json", {
      type: "application/json",
    });
    fireEvent.change(input, { target: { files: [file] } });
    expect(
      await screen.findByText(/Не получилось прочитать файл/i),
    ).toBeTruthy();
    // Стор не тронут: привычка из прошлого состояния на месте.
    expect(screen.queryByText("Из файла")).toBeNull();
  });

  it("resets interests from the interests dialog", async () => {
    const user = userEvent.setup();
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ profile: { interests: ["Наука", "Кино"] } }),
    );
    render(<App />);
    await screen.findByRole("link", { name: "Новый городской проект" });
    await user.click(
      screen.getByRole("button", { name: /Настроить интересы/i }),
    );
    const reset = await screen.findByRole("button", {
      name: "Сбросить интересы",
    });
    await user.click(reset);
    expect(
      JSON.parse(localStorage.getItem(STORAGE_KEY)!).profile.interests,
    ).toEqual([]);
    expect(screen.getByText(/Пока не выбран ни один интерес/i)).toBeTruthy();
    expect(reset.hasAttribute("disabled")).toBe(true);
  });

  it("passes axe structure checks for the dashboard and profile dialog", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("link", { name: "Новый городской проект" });
    const options = { rules: { "color-contrast": { enabled: false } } };
    const originalGetContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = (() =>
      ({
        canvas: document.createElement("canvas"),
        measureText: () => ({ width: 30 }),
        fillText: () => undefined,
        clearRect: () => undefined,
        getImageData: (
          _x: number,
          _y: number,
          width: number,
          height: number,
        ) => ({ data: new Uint8ClampedArray(width * height * 4) }),
      }) as unknown as CanvasRenderingContext2D) as unknown as typeof HTMLCanvasElement.prototype.getContext;
    try {
      const dashboardResults = await axe.run(document.body, options);
      expect(
        dashboardResults.violations.map(
          (violation) => `${violation.id}: ${violation.help}`,
        ),
      ).toEqual([]);

      await user.click(screen.getByRole("button", { name: /Открыть профиль/i }));
      const dialogResults = await axe.run(document.body, options);
      expect(
        dialogResults.violations.map(
          (violation) => `${violation.id}: ${violation.help}`,
        ),
      ).toEqual([]);
    } finally {
      HTMLCanvasElement.prototype.getContext = originalGetContext;
    }
  });

  it("adds, completes and persists a habit", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("link", { name: "Новый городской проект" });

    const habitInput = screen.getByRole("textbox", { name: "Новая привычка" });
    await user.type(habitInput, "Прогулка{Enter}");
    const toggle = screen.getByRole("button", { name: "Отметить: Прогулка" });
    expect(toggle.getAttribute("aria-pressed")).toBe("false");
    await user.click(toggle);
    expect(
      screen
        .getByRole("button", { name: "Снять отметку: Прогулка" })
        .getAttribute("aria-pressed"),
    ).toBe("true");

    await waitFor(() => {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      expect(saved.habits).toHaveLength(1);
      expect(
        Object.values(saved.logs).some(
          (day: any) => day[saved.habits[0].id] === true,
        ),
      ).toBe(true);
    });

    await user.click(
      screen.getByRole("button", { name: "Удалить привычку: Прогулка" }),
    );
    expect(screen.queryByText("Прогулка")).toBeNull();
    await waitFor(() =>
      expect(
        JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}").habits,
      ).toHaveLength(0),
    );
  });

  it("changes the selected day and returns to today", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("link", { name: "Новый городской проект" });
    const calendar = document.getElementById("calendar")!;
    const todayButton = within(calendar).getByRole("button", {
      current: "date",
    });
    const otherDay = within(calendar)
      .getAllByRole("button")
      .find(
        (button) => button !== todayButton && button.classList.contains("day"),
      );
    expect(otherDay).toBeTruthy();
    await user.click(otherDay!);
    expect(screen.getByText("ВЫБРАННЫЙ ДЕНЬ")).toBeTruthy();
    await user.click(
      screen.getByRole("button", { name: /Вернуться к сегодня/ }),
    );
    expect(screen.getByText("СЕГОДНЯ")).toBeTruthy();
  });

  it("saves the profile and closes the dialog with Escape", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: /Открыть профиль/i }));
    const dialog = screen.getByRole("dialog");
    const closeButton = within(dialog).getByRole("button", {
      name: "Закрыть окно",
    });
    expect(document.activeElement).toBe(closeButton);
    await user.keyboard("{Shift>}{Tab}{/Shift}");
    expect(document.activeElement).toBe(
      within(dialog).getByRole("button", { name: "Сохранить" }),
    );
    await user.keyboard("{Tab}");
    expect(document.activeElement).toBe(closeButton);
    await user.type(within(dialog).getByLabelText("Имя"), "Аня");
    await user.click(
      within(dialog).getByRole("button", { name: "Технологии" }),
    );
    expect(
      within(dialog)
        .getByRole("button", { name: "Технологии" })
        .getAttribute("aria-pressed"),
    ).toBe("false");
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    await user.click(screen.getByRole("button", { name: /Открыть профиль/i }));
    await user.clear(within(screen.getByRole("dialog")).getByLabelText("Имя"));
    await user.type(
      within(screen.getByRole("dialog")).getByLabelText("Имя"),
      "Аня",
    );
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Сохранить",
      }),
    );
    expect(
      await screen.findByRole("heading", { name: "Добрый день, Аня" }),
    ).toBeTruthy();
  });

  it("recovers safely from malformed saved state and retries a failed feed request", async () => {
    const user = userEvent.setup();
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        profile: { interests: "not-an-array", name: 42 },
        habits: [{ id: 7, title: { bad: true } }],
        logs: null,
        feedback: { unsafe: "bad-value" },
      }),
    );
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        // Две ошибки подряд: первая попытка + автоматический повтор.
        .mockRejectedValueOnce(new Error("offline"))
        .mockRejectedValueOnce(new Error("offline"))
        .mockResolvedValue({
          ok: true,
          json: async () => ({
            status: "ok",
            feed: { title: "Российские СМИ" },
            items: [validItem],
          }),
        }),
    );
    render(<App />);
    expect(
      await screen.findByText(/Новости не загрузились/),
    ).toBeTruthy();
    expect(
      screen.getByRole("heading", { name: "Собери свой день" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("textbox", { name: "Новая привычка" }),
    ).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Повторить" }));
    expect(
      await screen.findByRole("link", { name: "Новый городской проект" }),
    ).toBeTruthy();
  });
});

  it("автоматически повторяет запрос, если прокси ответил ошибкой один раз", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockRejectedValueOnce(new Error("proxy hiccup"))
        .mockResolvedValue({
          ok: true,
          json: async () => ({
            status: "ok",
            feed: { title: "Российские СМИ" },
            items: [validItem],
          }),
        }),
    );
    render(<App />);
    expect(
      await screen.findByRole("link", { name: "Новый городской проект" }),
    ).toBeTruthy();
    expect(screen.queryByText(/Новости не загрузились/)).toBeNull();
  });

  it("shows age and zodiac sign while editing and greets by name after saving", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("link", { name: "Новый городской проект" });

    await user.click(screen.getByRole("button", { name: /Открыть профиль/i }));
    const dialog = screen.getByRole("dialog");
    await user.type(within(dialog).getByLabelText("Имя"), "Аня");
    fireEvent.change(within(dialog).getByLabelText("Дата рождения"), {
      target: { value: "1995-07-25" },
    });
    expect(within(dialog).getByText(/31 год · Лев/)).toBeTruthy();
    await user.click(within(dialog).getByRole("button", { name: "Сохранить" }));

    expect(
      await screen.findByRole("heading", { name: "Добрый день, Аня" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: /Аня: открыть профиль/i }),
    ).toBeTruthy();
  });

  it("keeps a single profile entry — the header button — in every state", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("link", { name: "Новый городской проект" });

    // На первом экране вход ровно один: кнопка в шапке.
    expect(screen.getAllByRole("button", { name: /профиль/i })).toHaveLength(1);

    await user.click(screen.getByRole("button", { name: /Открыть профиль/i }));
    const dialog = screen.getByRole("dialog");
    await user.type(within(dialog).getByLabelText("Имя"), "Аня");
    await user.click(within(dialog).getByRole("button", { name: "Сохранить" }));

    // После сохранения кнопка та же, только с именем в подписи.
    expect(
      await screen.findByRole("button", { name: /Аня: открыть профиль/i }),
    ).toBeTruthy();
    expect(screen.getAllByRole("button", { name: /профиль/i })).toHaveLength(1);
  });


  it("shows the uploaded photo as a round avatar in the header", async () => {
    const png =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        profile: {
          name: "Аня",
          birthDate: "1995-07-25",
          interests: ["Наука"],
          avatar: png,
        },
      }),
    );
    const { container } = render(<App />);
    await screen.findByRole("link", { name: "Новый городской проект" });

    const avatar = container.querySelector(".profile-action-avatar");
    expect(avatar?.getAttribute("src")).toBe(png);
    // Фото декоративное: имя уже есть в подписи кнопки — скринридер не дублирует.
    expect(avatar?.getAttribute("alt")).toBe("");
    expect(
      screen.getByRole("button", { name: /Аня: открыть профиль/i }),
    ).toBeTruthy();
  });

  it("ignores a broken avatar from storage and keeps the icon", async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        profile: { name: "Аня", interests: [], avatar: "javascript:alert(1)" },
      }),
    );
    const { container } = render(<App />);
    await screen.findByRole("link", { name: "Новый городской проект" });

    expect(container.querySelector(".profile-action-avatar")).toBeNull();
    expect(container.querySelector(".profile-action-initial")).toBeTruthy();
  });

  it("adds a habit from the «Сегодня» block through a dialog", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("link", { name: "Новый городской проект" });

    await user.click(
      screen.getByRole("button", { name: /Добавить привычку/i }),
    );
    const dialog = screen.getByRole("dialog");
    expect(
      within(dialog).getByRole("heading", { name: "Новая привычка" }),
    ).toBeTruthy();

    const input = within(dialog).getByLabelText("Название");
    expect(document.activeElement).toBe(input);

    await user.type(input, "Прогулка 30 минут");
    const color = within(dialog).getByRole("button", { name: "Цвет: терракота" });
    await user.click(color);
    expect(color.getAttribute("aria-pressed")).toBe("true");

    await user.click(
      within(dialog).getByRole("button", { name: /^Добавить$/ }),
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(await screen.findByText("Прогулка 30 минут")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: /Добавить привычку/i }),
    ).toBeTruthy();
  });

  it("shows the zodiac watermark only when the birth date is set", async () => {
    const { container, unmount } = render(<App />);
    await screen.findByRole("link", { name: "Новый городской проект" });
    expect(container.querySelector(".block-art--zodiac")).toBeNull();
    // Декоративная графика скрыта от скринридера.
    unmount();

    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ profile: { name: "Аня", birthDate: "1995-07-25" } }),
    );
    const second = render(<App />);
    await screen.findByRole("link", { name: "Новый городской проект" });
    const art = second.container.querySelector(".block-art--zodiac");
    expect(art).toBeTruthy();
    expect(art?.getAttribute("aria-hidden")).toBe("true");
    expect(art?.textContent).toContain("♌");
  });

  it("shows the drawn tarot card as a block watermark", async () => {
    const user = userEvent.setup();
    const { container } = render(<App />);
    await screen.findByRole("link", { name: "Новый городской проект" });
    const panel = document.getElementById("rituals")!;
    expect(container.querySelector(".block-art--tarot")).toBeNull();

    await user.click(within(panel).getByRole("button", { name: "Вытянуть карту" }));
    const art = container.querySelector(".block-art--tarot");
    expect(art).toBeTruthy();
    // Номер аркана римскими цифрами; у «Шута» он нулевой — отсюда «0».
    expect(art?.textContent?.trim()).toMatch(/^(0|[IVX]+)$/);
  });

  it("puts the rolled number on the dice button as pips", async () => {
    const user = userEvent.setup();
    const { container } = render(<App />);
    await screen.findByRole("link", { name: "Новый городской проект" });
    const panel = document.getElementById("rituals")!;

    expect(container.querySelectorAll(".die-face circle")).toHaveLength(0);
    await user.click(within(panel).getByRole("button", { name: /Бросить кубик/ }));

    // В кнопке только кубик: число читается по точкам и по подписи.
    const button = within(panel).getByRole("button", { name: /Бросить кубик/ });
    expect(button.textContent).toBe("");
    const value = Number(/бросок: (\d)/.exec(button.getAttribute("aria-label") ?? "")?.[1]);
    expect(value).toBeGreaterThanOrEqual(1);
    expect(value).toBeLessThanOrEqual(6);
    // Выпавшее число лежит на верхней (активной) грани — она и подсвечена.
    const active = container.querySelector('[data-face="top"][data-active="true"]');
    expect(active?.querySelectorAll("circle")).toHaveLength(value);
    // На остальных видимых гранях тоже есть точки, и ни одна не повторяет
    // выпавшее число — как у настоящего кубика.
    const others = Array.from(
      container.querySelectorAll('[data-face]:not([data-active="true"])'),
    ).map((face) => face.querySelectorAll("circle").length);
    expect(others).toHaveLength(2);
    for (const count of others) {
      expect(count).toBeGreaterThanOrEqual(1);
      expect(count).toBeLessThanOrEqual(6);
      expect(count).not.toBe(value);
    }
    expect(countHalf(container)).toBeGreaterThan(value);
    // Неоновая граница обводит именно активную грань.
    expect(container.querySelector(".die-neon-edge")).toBeTruthy();
  });

  it("reveals entertainment only after a click and personalises the horoscope", async () => {
    const user = userEvent.setup();
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ profile: { name: "Аня", birthDate: "1995-07-25" } }),
    );
    render(<App />);
    await screen.findByRole("link", { name: "Новый городской проект" });
    const panel = document.getElementById("rituals")!;
    expect(within(panel).queryByText(/Оставь в дне немного/)).toBeNull();
    expect(within(panel).getByText("Посмотри подсказку для выбранного дня")).toBeTruthy();

    await user.click(within(panel).getByRole("button", { name: "Открыть" }));
    const horoscopePattern =
      /Выбери один приоритет|маленький шаг|пустого времени|Сравнивай себя/;
    const firstText =
      within(panel).getByText(horoscopePattern).textContent || "";
    expect(firstText.length).toBeGreaterThan(40);

    await user.click(within(panel).getByRole("button", { name: "Обновить" }));
    const secondText =
      within(panel).getByText(horoscopePattern).textContent || "";
    expect(secondText).not.toBe(firstText);

    await user.click(
      within(panel).getByRole("button", { name: "Вытянуть карту" }),
    );
    expect(
      within(panel).getByRole("button", { name: "Вытянуть ещё" }),
    ).toBeTruthy();

    const dice = within(panel).getByRole("button", { name: "Бросить кубик" });
    await user.click(dice);
    await user.click(dice);
    expect(within(panel).getByText(/История дня: [1-6] · [1-6]/)).toBeTruthy();
  });

  it("recalculates the feed immediately when an interest is toggled", async () => {
    const user = userEvent.setup();
    mockFeed([
      {
        guid: "tech",
        title: "Xiaomi выпустила новый смартфон - IXBT",
        link: "https://ixbt.com/1",
        author: "",
        pubDate: new Date().toISOString(),
        description: "<p>Гаджеты и технологии</p>",
      },
      {
        guid: "sport",
        title: "Зенит выиграл матч чемпионата - Спорт-Экспресс",
        link: "https://sport-express.ru/1",
        author: "",
        pubDate: new Date().toISOString(),
        description: "<p>Футбольный матч</p>",
      },
    ]);
    // стартуем с интересом «Культура»: ни одна новость под него не подходит
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ profile: { interests: ["Культура"] } }),
    );
    render(<App />);
    const list = await screen.findByLabelText("Список новостей");
    const titles = () =>
      within(list)
        .getAllByRole("link")
        .map((link) => link.textContent);

    expect(titles()[0]).toContain("Xiaomi");

    await user.click(
      screen.getByRole("button", { name: "Настроить интересы" }),
    );
    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Спорт" }));

    // подборка пересчитывается сразу, без кнопки «Сохранить»
    expect(within(dialog).getByText(/Подборка обновляется сразу/)).toBeTruthy();
    expect(titles()[0]).toContain("Зенит");
    expect(screen.getByText(/Интерес: Спорт/)).toBeTruthy();

    await user.click(within(dialog).getByRole("button", { name: "Готово" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("explains why each news item is ranked where it is", async () => {
    render(<App />);
    await screen.findByRole("link", { name: "Новый городской проект" });
    expect(
      screen.getByText(/совпадение с интересом \+6, свежесть до \+3/),
    ).toBeTruthy();
    expect(screen.getByText(/Свежее: менее суток/)).toBeTruthy();
  });

describe("интерактив и устойчивость", () => {
  it("показывает скелетон, пока лента загружается", () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise(() => {})),
    );
    render(<App />);
    expect(screen.getByLabelText("Загружаем новости")).toBeTruthy();
  });

  it("горячая клавиша n ведёт к полю новой привычки", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("link", { name: "Новый городской проект" });
    await user.keyboard("n");
    expect(document.activeElement).toBe(
      screen.getByRole("textbox", { name: "Новая привычка" }),
    );
  });

  it("стрелки и Home в календаре двигают выбранный день", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("link", { name: "Новый городской проект" });
    const calendar = document.getElementById("calendar")!;
    const todayButton = within(calendar).getByRole("button", {
      current: "date",
    });
    todayButton.focus();

    await user.keyboard("{ArrowRight}");
    expect(screen.getByText("ВЫБРАННЫЙ ДЕНЬ")).toBeTruthy();
    expect(document.activeElement?.getAttribute("aria-pressed")).toBe("true");
    const afterArrow = document.activeElement?.textContent;

    await user.keyboard("{Home}");
    expect(document.activeElement?.textContent).toBe("1");
    expect(document.activeElement?.textContent).not.toBe(afterArrow);
    expect(document.activeElement?.getAttribute("aria-pressed")).toBe("true");
  });

  it("конфетти появляется, когда все привычки дня отмечены", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("link", { name: "Новый городской проект" });
    const input = screen.getByRole("textbox", { name: "Новая привычка" });
    await user.type(input, "Разминка{Enter}");
    await user.click(screen.getByRole("button", { name: "Отметить: Разминка" }));
    expect(document.querySelector(".celebration")).toBeTruthy();
  });

  it("удаление привычки можно отменить из уведомления", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("link", { name: "Новый городской проект" });
    await user.type(
      screen.getByRole("textbox", { name: "Новая привычка" }),
      "Прогулка{Enter}",
    );
    await user.click(screen.getByRole("button", { name: "Отметить: Прогулка" }));
    await user.click(
      screen.getByRole("button", { name: "Удалить привычку: Прогулка" }),
    );
    expect(screen.queryByRole("button", { name: /Прогулка$/ })).toBeNull();

    const undo = screen.getByRole("button", { name: "Отменить" });
    await user.click(undo);

    // Привычка вернулась вместе с отметкой на выбранный день.
    expect(
      screen.getByRole("button", { name: "Снять отметку: Прогулка" }),
    ).toBeTruthy();
  });

  it("переключает тему, запоминает выбор и сообщает его скринридеру", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("link", { name: "Новый городской проект" });

    const toggle = screen.getByRole("button", { name: /Включить светлую тему/ });
    expect(toggle.getAttribute("aria-pressed")).toBe("false");
    await user.click(toggle);

    expect(document.documentElement.dataset.theme).toBe("dawn");
    expect(localStorage.getItem("my-day-theme")).toBe("dawn");
    const back = screen.getByRole("button", { name: /Включить тёмную тему/ });
    expect(back.getAttribute("aria-pressed")).toBe("true");

    await user.click(back);
    expect(document.documentElement.dataset.theme).toBe("aura");
    expect(localStorage.getItem("my-day-theme")).toBe("aura");
  });

  it("запоминает выбранный день и игнорирует дату из будущего", async () => {
    const yesterday = iso(new Date(Date.now() - 86400000));
    localStorage.setItem("my-day-selected-day", yesterday);
    const first = render(<App />);
    await screen.findByRole("link", { name: "Новый городской проект" });
    expect(screen.getByText("ВЫБРАННЫЙ ДЕНЬ")).toBeTruthy();
    expect(localStorage.getItem("my-day-selected-day")).toBe(yesterday);
    first.unmount();

    localStorage.setItem(
      "my-day-selected-day",
      iso(new Date(Date.now() + 86400000)),
    );
    render(<App />);
    await screen.findByRole("link", { name: "Новый городской проект" });
    // день из будущего не восстанавливаем — открываем сегодня
    expect(screen.getByText("СЕГОДНЯ")).toBeTruthy();
  });

  it("палитра команд открывается по Ctrl+K, фильтрует и выполняет команду", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("link", { name: "Новый городской проект" });

    await user.keyboard("{Control>}k{/Control}");
    const dialog = await screen.findByRole("dialog", {
      name: "Быстрые команды",
    });
    expect(document.documentElement.dataset.theme).toBe("aura");

    await user.type(
      within(dialog).getByRole("combobox"),
      "светлая тема",
    );
    await user.keyboard("{Enter}");
    await waitFor(() => {
      expect(document.documentElement.dataset.theme).toBe("dawn");
    });
    expect(screen.queryByRole("dialog", { name: "Быстрые команды" })).toBeNull();
  });

  it("карта месяца открывает день по клику", async () => {
    const user = userEvent.setup();
    const today = new Date();
    // берём день, который точно есть в текущем месяце и не сегодняшний
    const otherDay = today.getDate() === 1 ? 2 : 1;
    const target = iso(
      new Date(today.getFullYear(), today.getMonth(), otherDay),
    );
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        habits: [
          { id: "h1", title: "Разминка", color: "#e9bf83", createdAt: target },
        ],
        logs: { [target]: { h1: true } },
      }),
    );
    render(<App />);
    await screen.findByRole("link", { name: "Новый городской проект" });

    const heatmap = screen.getByRole("group", { name: /Отметки за/ });
    await user.click(
      within(heatmap).getByRole("button", { name: new RegExp(`отмечено 1 из 1`) }),
    );
    expect(screen.getByText("ВЫБРАННЫЙ ДЕНЬ")).toBeTruthy();
  });

  it("горячая клавиша d переключает тему", async () => {
    render(<App />);
    await screen.findByRole("link", { name: "Новый городской проект" });
    expect(document.documentElement.dataset.theme).toBe("aura");
    fireEvent.keyDown(window, { key: "d" });
    await waitFor(() => {
      expect(document.documentElement.dataset.theme).toBe("dawn");
    });
    fireEvent.keyDown(window, { key: "d" });
    await waitFor(() => {
      expect(document.documentElement.dataset.theme).toBe("aura");
    });
  });

  it("полоски ритма показывают прогресс дней и переключают дату", async () => {
    const user = userEvent.setup();
    const today = iso(new Date());
    const yesterday = iso(
      new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate() - 1),
    );
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        profile: { name: "Аня", birthDate: "1995-07-25", interests: ["Наука"] },
        habits: [
          { id: "h1", title: "Разминка", color: "#a8402a", createdAt: today },
          { id: "h2", title: "Чтение", color: "#3d5c48", createdAt: today },
        ],
        logs: { [today]: { h1: true }, [yesterday]: { h1: true, h2: true } },
        feedback: {},
        tarot: {},
        horoscope: {},
        affirmations: {},
        dice: {},
      }),
    );
    render(<App />);
    await screen.findByRole("link", { name: "Новый городской проект" });

    const rhythmGroup = within(document.getElementById("habits")!).getByRole(
      "group",
      { name: "Ритм за семь дней" },
    );
    expect(within(rhythmGroup).getAllByRole("button")).toHaveLength(7);
    expect(screen.getByText("Серия: 1 дн.")).toBeTruthy();

    await user.click(
      within(rhythmGroup).getByRole("button", {
        name: /2 из 2 привычек/,
      }),
    );
    expect(screen.getByText("ВЫБРАННЫЙ ДЕНЬ")).toBeTruthy();
  });

  it("смена дня не запускает конфетти для уже закрытого дня", async () => {
    const user = userEvent.setup();
    const today = new Date();
    const other =
      today.getDate() === 1
        ? new Date(today.getFullYear(), today.getMonth(), 2)
        : new Date(today.getFullYear(), today.getMonth(), 1);
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        profile: { name: "Аня", birthDate: "1995-07-25", interests: ["Наука"] },
        habits: [
          { id: "h1", title: "Разминка", color: "#c7ff43", createdAt: iso(today) },
        ],
        // Сегодня пусто, другой день уже закрыт — раньше это давало конфетти
        // прямо при переходе на архивный день.
        logs: { [iso(other)]: { h1: true } },
        feedback: {},
        tarot: {},
        horoscope: {},
        affirmations: {},
        dice: {},
      }),
    );
    render(<App />);
    await screen.findByRole("link", { name: "Новый городской проект" });
    expect(document.querySelector(".celebration")).toBeNull();

    const otherButton = within(document.getElementById("calendar")!)
      .getAllByRole("button")
      .find((button) => button.textContent === String(other.getDate()));
    await user.click(otherButton!);
    expect(screen.getByText("ВЫБРАННЫЙ ДЕНЬ")).toBeTruthy();
    expect(
      within(document.querySelector("aside.day-overview")!).getByText("/1"),
    ).toBeTruthy();
    expect(document.querySelector(".celebration")).toBeNull();
  });

  it("ErrorBoundary показывает экран восстановления вместо пустой страницы", () => {
    const Broken = () => {
      throw new Error("boom");
    };
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    render(
      <ErrorBoundary>
        <Broken />
      </ErrorBoundary>,
    );
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Перезагрузить" }),
    ).toBeTruthy();
    spy.mockRestore();
  });

  it("не повторяет описание, если оно дублирует заголовок", async () => {
    mockFeed([
      {
        ...validItem,
        title: "Новый городской проект - РИА Новости",
        description: "<p>Новый городской проект</p>",
      },
    ]);
    render(<App />);
    await screen.findByRole("link", { name: "Новый городской проект" });
    expect(document.querySelectorAll("#news .news-item p")).toHaveLength(0);
  });

  it("лента показывает первую порцию и подгружает остальные по кнопке", async () => {
    const user = userEvent.setup();
    const many = Array.from({ length: 12 }, (_, index) => ({
      ...validItem,
      guid: `news-${index}`,
      title: `Материал номер ${index} - РИА Новости`,
      link: `https://ria.ru/example-${index}`,
    }));
    mockFeed(many);
    render(<App />);
    await screen.findByRole("link", { name: "Материал номер 0" });
    expect(document.querySelectorAll("#news .news-item")).toHaveLength(8);
    expect(
      screen.getByText(/Показано 8 из 12/),
    ).toBeTruthy();

    await user.click(screen.getByRole("button", { name: /Показать ещё/ }));
    expect(document.querySelectorAll("#news .news-item")).toHaveLength(12);
    expect(screen.queryByRole("button", { name: /Показать ещё/ })).toBeNull();
  });

  it("список новостей доступен с клавиатуры", async () => {
    render(<App />);
    await screen.findByRole("link", { name: "Новый городской проект" });
    const list = screen.getByLabelText("Список новостей");
    expect(list.getAttribute("tabindex")).toBe("0");
  });
});
