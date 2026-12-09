import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Command,
  Download,
  Moon,
  Plus,
  Sun,
  Upload,
  UserRound,
  X,
} from "lucide-react";
import type { News, Store } from "./types";
import { ageAndSign, formatAge } from "./lib/astrology";
import { AvatarError, fileToAvatar, isAvatarData } from "./lib/image";
import { formatDate, iso, isValidIsoDate } from "./lib/dates";
import { countMatches, sortNews } from "./lib/newsRanking";
import {
  drawTarot,
  nextHoroscope,
  randomAffirmation,
  rollDice,
} from "./lib/entertainment";
import { CalendarCard } from "./components/CalendarCard";
import { HabitsCard } from "./components/HabitsCard";
import { NewsFeed } from "./components/NewsFeed";
import { EntertainmentCard } from "./components/EntertainmentCard";
import { Celebration } from "./components/Celebration";
import {
  useActiveSection,
  usePrefersReducedMotion,
  useScrolled,
  useTheme,
} from "./hooks/useUi";
import { useCountUp } from "./hooks/useCountUp";
import { CommandPalette } from "./components/CommandPalette";
import { ExportDialog } from "./components/ExportDialog";
import { isRestrictedContext } from "./lib/environment";
import { copyText } from "./lib/clipboard";
import { streak as habitStreak } from "./lib/habits";

const KEY = "my-day-dashboard-v1";
// Выбранный день живёт отдельным ключом: это не данные, а положение курсора.
const DAY_KEY = "my-day-selected-day";

function readSelectedDay(today: string): string {
  try {
    const saved = localStorage.getItem(DAY_KEY);
    if (saved && isValidIsoDate(saved) && saved <= today) return saved;
  } catch {
    // приватный режим — просто открываем сегодня
  }
  return today;
}
const interests = [
  "Технологии",
  "Культура",
  "Наука",
  "Спорт",
  "Путешествия",
  "Кино",
  "Музыка",
  "Бизнес",
];
/** Спокойная палитра привычек: терракота, шалфей, охра, слива. */
// Метки привычек: тёплые и холодные тона, читаемые на сливовом стекле
// и на светлом «рассвете».
const palette = ["#e9bf83", "#d98c72", "#a9c8d8", "#c3a2cf", "#9ec49b"];
const paletteNames: Record<string, string> = {
  "#e9bf83": "кремовый",
  "#d98c72": "терракота",
  "#a9c8d8": "небесный",
  "#c3a2cf": "сирень",
  "#9ec49b": "шалфей",
};
type RecordValue = Record<string, unknown>;
type NewsFeedResponse = {
  status?: unknown;
  feed?: { title?: unknown };
  items?: unknown;
};

function isRecord(value: unknown): value is RecordValue {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function safeString(value: unknown, limit = 200): string {
  return typeof value === "string" ? value.trim().slice(0, limit) : "";
}

function readStringMap(value: unknown): Record<string, string> {
  return Object.fromEntries(
    Object.entries(isRecord(value) ? value : {})
      .filter(([, item]) => typeof item === "string")
      .slice(-365)
      .map(([key, item]) => [key.slice(0, 100), safeString(item, 1000)]),
  );
}

function defaultStore(): Store {
  return {
    profile: {
      name: "",
      birthDate: "",
      interests: ["Технологии", "Культура"],
      avatar: "",
    },
    habits: [],
    logs: {},
    feedback: {},
    tarot: {},
    horoscope: {},
    affirmations: {},
    dice: {},
  };
}

/**
 * Единая проверка стора: принимает что угодно (JSON из localStorage или из
 * импортированного файла) и возвращает допустимый стор. Импорт проходит те же
 * проверки типов, дат, лимитов и аватара, что и загрузка из хранилища.
 */
function sanitizeStore(parsed: unknown): Store {
  const base = defaultStore();
  try {
    const raw: RecordValue = isRecord(parsed) ? parsed : {};
    const profile = isRecord(raw.profile) ? raw.profile : {};
    const rawHabits = Array.isArray(raw.habits) ? raw.habits.slice(0, 200) : [];
    const seenHabitIds = new Set<string>();
    const habits = rawHabits.flatMap((item, index) => {
      if (!isRecord(item)) return [];
      const id = safeString(item.id, 100);
      const title = safeString(item.title, 80);
      if (!id || !title || seenHabitIds.has(id)) return [];
      seenHabitIds.add(id);
      const color =
        typeof item.color === "string" && /^#[\da-f]{6}$/i.test(item.color)
          ? item.color
          : palette[index % palette.length];
      return [
        {
          id,
          title,
          color,
          createdAt:
            typeof item.createdAt === "string" && isValidIsoDate(item.createdAt)
              ? item.createdAt
              : iso(new Date()),
        },
      ];
    });
    const rawLogs = isRecord(raw.logs) ? raw.logs : {};
    const logs: Store["logs"] = {};
    for (const [date, value] of Object.entries(rawLogs)) {
      if (!isValidIsoDate(date) || !isRecord(value)) continue;
      logs[date] = Object.fromEntries(
        Object.entries(value).filter(
          ([habitId, done]) =>
            habits.some((habit) => habit.id === habitId) &&
            typeof done === "boolean",
        ),
      ) as Record<string, boolean>;
    }
    const feedback = Object.fromEntries(
      Object.entries(isRecord(raw.feedback) ? raw.feedback : {})
        .filter(
          (entry): entry is [string, "like" | "dislike"] =>
            entry[1] === "like" || entry[1] === "dislike",
        )
        .slice(-500),
    );
    const rawDice = isRecord(raw.dice) ? raw.dice : {};
    const dice = Object.fromEntries(
      Object.entries(rawDice)
        .filter(
          ([date, values]) => isValidIsoDate(date) && Array.isArray(values),
        )
        .map(([date, values]) => [
          date,
          (values as unknown[])
            .filter(
              (value): value is number =>
                Number.isInteger(value) &&
                Number(value) >= 1 &&
                Number(value) <= 6,
            )
            .slice(-50),
        ]),
    );
    const rawInterests = Array.isArray(profile.interests)
      ? [
          ...new Set(
            profile.interests
              .filter(
                (item): item is string =>
                  typeof item === "string" && item.trim().length > 0,
              )
              .map((item) => item.trim().slice(0, 40)),
          ),
        ].slice(0, 20)
      : base.profile.interests;

    return {
      profile: {
        name: safeString(profile.name, 60),
        birthDate:
          typeof profile.birthDate === "string" &&
          isValidIsoDate(profile.birthDate) &&
          profile.birthDate <= iso(new Date())
            ? profile.birthDate
            : "",
        interests: rawInterests,
        avatar: isAvatarData(profile.avatar) ? profile.avatar : "",
      },
      habits,
      logs,
      feedback,
      tarot: readStringMap(raw.tarot),
      horoscope: readStringMap(raw.horoscope),
      affirmations: readStringMap(raw.affirmations),
      dice,
    };
  } catch {
    return base;
  }
}

function loadStore(): Store {
  try {
    const rawValue = localStorage.getItem(KEY);
    return sanitizeStore(rawValue ? JSON.parse(rawValue) : {});
  } catch {
    // Битый JSON в хранилище не должен ломать приложение.
    return defaultStore();
  }
}

function useStore() {
  const [store, setStore] = useState<Store>(loadStore);
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(store));
    } catch {
      // Keep the dashboard usable when storage is blocked or full.
    }
  }, [store]);
  return [store, setStore] as const;
}

function plainText(value: unknown): string {
  if (typeof value !== "string") return "";
  if (typeof DOMParser !== "undefined") {
    const document = new DOMParser().parseFromString(value, "text/html");
    document
      .querySelectorAll("script, style, iframe, object")
      .forEach((element) => element.remove());
    return document.body.textContent?.replace(/\s+/g, " ").trim() || "";
  }
  return value
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function safeArticleUrl(value: unknown): string {
  if (typeof value !== "string" || value.length > 2048) return "";
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.href
      : "";
  } catch {
    return "";
  }
}

function categoryFor(text: string): string {
  const value = text.toLocaleLowerCase("ru-RU");
  if (/техно|технолог|интернет|гаджет/.test(value)) return "Технологии";
  if (/наук|космос|исследован/.test(value)) return "Наука";
  if (/культур|театр|выставк|литератур/.test(value)) return "Культура";
  if (/спорт|матч|чемпионат/.test(value)) return "Спорт";
  if (/кино|фильм|сериал/.test(value)) return "Кино";
  if (/музык|концерт/.test(value)) return "Музыка";
  if (/бизнес|экономик|рубл|компан/.test(value)) return "Бизнес";
  if (/туризм|путешеств|отдых/.test(value)) return "Путешествия";
  return "Россия";
}

function mapNewsItem(
  value: unknown,
  index: number,
  feedTitle: string,
): News | null {
  if (!isRecord(value)) return null;
  const url = safeArticleUrl(value.link);
  const originalTitle = safeString(value.title, 500);
  if (!url || !originalTitle) return null;

  const splitAt = originalTitle.lastIndexOf(" - ");
  const publisher = splitAt > 0 ? originalTitle.slice(splitAt + 3).trim() : "";
  const title =
    splitAt > 0 ? originalTitle.slice(0, splitAt).trim() : originalTitle;
  // В Google News описание — это список ссылок на другие материалы
  // (<ol><li>…). Показывать и учитывать его нельзя: это чужие заголовки.
  const rawDescription = typeof value.description === "string" ? value.description : "";
  const description = /<ol[\s>]|<ul[\s>]/i.test(rawDescription)
    ? ""
    : plainText(rawDescription)
        // Google News добавляет к описанию служебный хвост.
        .replace(/\s*Ещё заголовки.*$/i, "")
        .replace(/\s*Google Новости.*$/i, "")
        .trim()
        .slice(0, 1000);
  const publishedAtRaw = safeString(value.pubDate, 100);
  // Если описание просто повторяет заголовок (частая история в RSS),
  // показывать его второй раз бессмысленно — это выглядит как дубль.
  const normalize = (text: string) =>
    text
      .toLowerCase()
      .replace(/ё/g, "е")
      .replace(/[^a-zа-я0-9]+/g, " ")
      .trim();
  const cleanDescription = (() => {
    if (!description) return "";
    const descKey = normalize(description);
    const titleKey = normalize(title);
    if (!descKey) return "";
    const duplicate =
      descKey === titleKey ||
      descKey.startsWith(titleKey) ||
      titleKey.startsWith(descKey);
    return duplicate ? "" : description;
  })();
  const publishedTimestamp = Date.parse(publishedAtRaw);
  const publishedAt = Number.isFinite(publishedTimestamp)
    ? new Date(publishedTimestamp).toISOString()
    : new Date().toISOString();

  return {
    id: safeString(value.guid, 300) || url || String(index),
    title,
    source:
      safeString(value.author, 100) ||
      publisher ||
      feedTitle ||
      "Российские СМИ",
    url,
    category: categoryFor(`${originalTitle} ${description}`),
    description: cleanDescription,
    publishedAt,
  };
}

export default function App() {
  const [store, setStore] = useStore();
  const today = iso(new Date());
  const [selected, setSelected] = useState(() => readSelectedDay(today));
  const [view, setView] = useState(() => new Date(`${today}T12:00:00`));
  const [news, setNews] = useState<News[]>([]);
  const [newsState, setNewsState] = useState<
    "loading" | "ready" | "empty" | "error"
  >("loading");
  const [newsReload, setNewsReload] = useState(0);
  const [habitDraft, setHabitDraft] = useState("");
  const [modal, setModal] = useState<"profile" | "interests" | "habit" | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [profileDraft, setProfileDraft] = useState(store.profile);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarError, setAvatarError] = useState("");
  const avatarInputRef = useRef<HTMLInputElement>(null);
  // Резервная копия: текст копии и разобранный файл импорта.
  const [exportDraft, setExportDraft] = useState<{
    fileName: string;
    text: string;
  } | null>(null);
  const [importDraft, setImportDraft] = useState<{
    fileName: string;
    store: Store;
    habits: number;
    days: number;
  } | null>(null);
  const [importError, setImportError] = useState("");
  const importInputRef = useRef<HTMLInputElement>(null);
  const importConfirmRef = useRef<HTMLDivElement>(null);

  // Подтверждение появляется внизу окна — подкручиваем к нему, иначе его
  // легко не заметить.
  useEffect(() => {
    if (!importDraft) return;
    const node = importConfirmRef.current;
    // scrollIntoView есть не везде (например, в jsdom) — проверяем явно.
    if (node && typeof node.scrollIntoView === "function") {
      node.scrollIntoView({ block: "nearest" });
    }
  }, [importDraft]);
  const [habitModalDraft, setHabitModalDraft] = useState({
    title: "",
    color: palette[0],
  });
  const [notice, setNotice] = useState("");
  // Последнее удаление: даём шанс передумать прямо из тоста.
  const [undoDelete, setUndoDelete] = useState<{
    habit: Store["habits"][number];
    index: number;
    logs: Store["logs"];
  } | null>(null);
  const [celebrate, setCelebrate] = useState(false);
  const previousComplete = useRef<boolean | null>(null);
  const celebrationDay = useRef(selected);
  const habitInputRef = useRef<HTMLInputElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem(DAY_KEY, selected);
    } catch {
      // хранилище недоступно — день живёт до перезагрузки
    }
  }, [selected]);

  const dayLogs = store.logs[selected] || {};
  const completedHabits = store.habits.filter(
    (habit) => dayLogs[habit.id],
  ).length;
  const habitProgress = store.habits.length
    ? Math.round((completedHabits / store.habits.length) * 100)
    : 0;
  // Числа в сводке «докручиваются» до нового значения — без прыжка на месте.
  const shownCompleted = useCountUp(completedHabits);
  const shownProgress = useCountUp(habitProgress);
  const selectedLabel = new Intl.DateTimeFormat("ru-RU", {
    weekday: "short",
    day: "numeric",
    month: "long",
  }).format(new Date(`${selected}T12:00:00`));
  const dayNews = useMemo(
    () => sortNews(news, store.profile, store.feedback),
    [news, store.profile, store.feedback],
  );
  const history = useMemo(() => {
    const count = (days: number) => {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      start.setDate(start.getDate() - days + 1);
      const startKey = iso(start);
      return Object.entries(store.logs)
        .filter(([date]) => date >= startKey && date <= today)
        .reduce(
          (total, [, values]) =>
            total + Object.values(values).filter(Boolean).length,
          0,
        );
    };
    return { week: count(7), month: count(30) };
  }, [store.logs, today]);

  const sectionIds = useMemo(
    () => ["calendar", "habits", "news", "rituals"],
    [],
  );
  const activeSection = useActiveSection(sectionIds);
  const scrolled = useScrolled();
  const reducedMotion = usePrefersReducedMotion();
  const { theme, toggle: toggleTheme } = useTheme();

  // Конфетти, когда все привычки дня отмечены — по одному разу на переход.
  useEffect(() => {
    const total = store.habits.length;
    const complete = total > 0 && completedHabits === total;
    // Смена дня не праздник: сначала просто запоминаем состояние нового дня.
    const dayChanged = celebrationDay.current !== selected;
    celebrationDay.current = selected;
    // На первом рендере не празднуем: иначе конфетти встречает при загрузке.
    if (previousComplete.current === null || dayChanged) {
      previousComplete.current = complete;
      return;
    }
    if (complete && !previousComplete.current) {
      previousComplete.current = true;
      setCelebrate(true);
      const timer = window.setTimeout(() => setCelebrate(false), 1900);
      return () => window.clearTimeout(timer);
    }
    if (!complete) previousComplete.current = false;
  }, [completedHabits, store.habits.length, selected]);

  // Палитра команд: Ctrl/⌘ + K.
  useEffect(() => {
    const onPaletteKey = (event: globalThis.KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onPaletteKey);
    return () => window.removeEventListener("keydown", onPaletteKey);
  }, []);

  // Горячие клавиши: n — новая привычка, t — вернуться к сегодня.
  useEffect(() => {
    const onShortcut = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      const isTyping =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable;
      if (isTyping || modal) return;
      if (event.key === "n" || event.key === "т") {
        event.preventDefault();
        habitInputRef.current?.focus();
      } else if (event.key === "d" || event.key === "в") {
        event.preventDefault();
        toggleTheme();
      } else if (event.key === "t" || event.key === "е") {
        event.preventDefault();
        setSelected(today);
        setView(new Date(`${today}T12:00:00`));
        document.getElementById("calendar")?.scrollIntoView({
          behavior: reducedMotion ? "auto" : "smooth",
          block: "start",
        });
      }
    };
    window.addEventListener("keydown", onShortcut);
    return () => window.removeEventListener("keydown", onShortcut);
  }, [modal, today, reducedMotion, toggleTheme]);

  // Подсветка плитки под курсором (CSS-переменные читает visual-polish.css).
  const pointerFrame = useRef(0);
  const handlePointerMove = (event: React.PointerEvent<HTMLElement>) => {
    if (reducedMotion || pointerFrame.current) return;
    const { clientX, clientY, target } = event;
    const card = (target as HTMLElement).closest<HTMLElement>(".card");
    if (!card) return;
    // Один кадр — одно обновление: подсветка не тормозит прокрутку.
    pointerFrame.current = window.requestAnimationFrame(() => {
      pointerFrame.current = 0;
      const rect = card.getBoundingClientRect();
      card.style.setProperty("--pointer-x", `${clientX - rect.left}px`);
      card.style.setProperty("--pointer-y", `${clientY - rect.top}px`);
    });
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Tab")
        document.body.classList.add("keyboard-navigation");
    };
    const onPointerDown = () =>
      document.body.classList.remove("keyboard-navigation");
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointerdown", onPointerDown);
      document.body.classList.remove("keyboard-navigation");
    };
  }, []);

  useEffect(() => {
    if (!modal) return;
    const dialog = modalRef.current;
    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const getFocusable = () =>
      Array.from(
        dialog?.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
        ) || [],
      );
    const initial =
      dialog?.querySelector<HTMLElement>("[data-autofocus]") || getFocusable()[0];
    initial?.focus();

    const handleDialogKeys = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setModal(null);
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = getFocusable();
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", handleDialogKeys);
    return () => {
      document.removeEventListener("keydown", handleDialogKeys);
      previousFocus?.focus();
    };
  }, [modal]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    let timedOut = false;
    setNewsState("loading");
    const feedUrl = "https://news.google.com/rss?hl=ru&gl=RU&ceid=RU:ru";
    // count=30: без него прокси отдаёт только 10 материалов, и подборке
    // не из чего выбирать под интересы пользователя.
    const proxyUrl = `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(feedUrl)}&count=30`;
    const timeout = window.setTimeout(() => {
      if (!active) return;
      timedOut = true;
      controller.abort();
      setNewsState("error");
    }, 12000);

    const loadFeed = async (): Promise<News[]> => {
      const response = await fetch(proxyUrl, { signal: controller.signal });
      if (!response.ok) throw new Error("News feed request failed");
      const data = (await response.json()) as NewsFeedResponse;
      if (data.status !== "ok") throw new Error("News feed returned an error");
      const feedTitle = safeString(data.feed?.title, 100);
      const items = Array.isArray(data.items) ? data.items.slice(0, 30) : [];
      const mapped = items
        .map((item, index) => mapNewsItem(item, index, feedTitle))
        .filter((item): item is News => item !== null);
      // Держим всю ленту (до 30 материалов), а не первые 8: иначе смена
      // интересов не может «поднять» подходящие новости в начало подборки.
      return [...new Map(mapped.map((item) => [item.url, item])).values()].slice(
        0,
        30,
      );
    };

    const run = async () => {
      try {
        let unique: News[];
        try {
          unique = await loadFeed();
        } catch (error) {
          if (controller.signal.aborted) throw error;
          // Публичный RSS-прокси периодически отвечает ошибкой на первый
          // запрос — одна повторная попытка спасает от ложного «недоступно».
          await new Promise((resolve) => window.setTimeout(resolve, 800));
          if (controller.signal.aborted) throw error;
          unique = await loadFeed();
        }
        window.clearTimeout(timeout);
        if (!active || timedOut) return;
        setNews(unique);
        setNewsState(unique.length ? "ready" : "empty");
      } catch {
        window.clearTimeout(timeout);
        // Если компонент ещё на экране, но лента не пришла (таймаут, обрыв,
        // ошибка прокси), показываем честное «недоступно», а не вечный
        // скелетон. При размонтировании состояние трогать незачем.
        if (!active || timedOut) return;
        setNewsState("error");
        setNews([]);
      }
    };
    void run();

    return () => {
      active = false;
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [newsReload]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(
      () => {
        setNotice("");
        setUndoDelete(null);
      },
      undoDelete ? 6000 : 2800,
    );
    return () => window.clearTimeout(timer);
  }, [notice, undoDelete]);

  const update = (patch: Partial<Store>) =>
    setStore((previous) => ({ ...previous, ...patch }));

  /** Единая точка показа уведомлений: любое новое сообщение сбрасывает «Отменить». */
  const notify = (message: string, keepUndo = false) => {
    setNotice(message);
    if (!keepUndo) setUndoDelete(null);
  };

  /**
   * Выгрузка стора в JSON-файл: резервная копия и перенос между устройствами
   * без сервера и аккаунта. Данные никуда не уходят — файл собирается в
   * браузере и сразу скачивается.
   */
  const backup = () =>
    JSON.stringify(
      {
        app: "my-day-dashboard",
        version: 1,
        exportedAt: new Date().toISOString(),
        store,
      },
      null,
      2,
    );

  const backupName = () => `my-day-${iso(new Date())}.json`;

  /** Скачивание файла из строки. Возвращает false, если браузер не дал. */
  const downloadJson = (text: string, fileName: string) => {
    if (typeof URL.createObjectURL !== "function") return false;
    try {
      const url = URL.createObjectURL(
        new Blob([text], { type: "application/json" }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      return true;
    } catch {
      return false;
    }
  };

  const exportStore = () => {
    const text = backup();
    const fileName = backupName();
    // Во встроенном окне песочница может молча заблокировать скачивание,
    // поэтому вместо «ничего не произошло» показываем копию целиком.
    if (isRestrictedContext()) {
      setModal(null);
      setExportDraft({ fileName, text });
      return;
    }
    if (!downloadJson(text, fileName)) {
      setModal(null);
      setExportDraft({ fileName, text });
      return;
    }
    notify("Данные выгружены в JSON");
  };

  const readTextFile = (file: File) =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result ?? ""));
      reader.onerror = () => reject(reader.error);
      reader.readAsText(file);
    });

  /** Разбор выбранного файла: те же проверки, что и у стора из хранилища. */
  const handleImportFile = async (file: File | undefined) => {
    setImportError("");
    if (!file) return;
    if (file.size > 4_000_000) {
      setImportError("Файл больше 4 МБ — это не резервная копия");
      return;
    }
    try {
      const parsed: unknown = JSON.parse(await readTextFile(file));
      const payload: unknown =
        isRecord(parsed) && isRecord(parsed.store) ? parsed.store : parsed;
      const looksLikeBackup =
        isRecord(payload) &&
        (isRecord(parsed) && parsed.app === "my-day-dashboard"
          ? true
          : "habits" in payload || "logs" in payload || "profile" in payload);
      if (!isRecord(payload) || !looksLikeBackup) throw new Error("not a backup");
      const next = sanitizeStore(payload);
      setImportDraft({
        fileName: file.name,
        store: next,
        habits: next.habits.length,
        days: Object.keys(next.logs).length,
      });
    } catch {
      setImportDraft(null);
      setImportError(
        "Не получилось прочитать файл: нужен JSON, сохранённый кнопкой «Экспорт в JSON».",
      );
    }
  };

  const applyImport = () => {
    if (!importDraft) return;
    setStore(importDraft.store);
    setProfileDraft(importDraft.store.profile);
    setUndoDelete(null);
    setImportDraft(null);
    setImportError("");
    setModal(null);
    notify("Данные загружены из файла");
  };

  const clearInterests = () => {
    setStore((previous) => ({
      ...previous,
      profile: { ...previous.profile, interests: [] },
    }));
    setProfileDraft((previous) => ({ ...previous, interests: [] }));
    notify("Интересы сброшены — лента идёт по свежести");
  };

  /** Общая часть двух способов добавления: из строки в плитке и из окна. */
  const createHabit = (rawTitle: string, color: string) => {
    const title = rawTitle.trim().slice(0, 80);
    if (!title) return false;
    if (
      store.habits.some(
        (habit) =>
          habit.title.toLocaleLowerCase("ru-RU") ===
          title.toLocaleLowerCase("ru-RU"),
      )
    ) {
      notify("Такая привычка уже есть");
      return false;
    }
    const id =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    update({
      habits: [...store.habits, { id, title, color, createdAt: today }],
    });
    return true;
  };

  const addHabit = () => {
    if (createHabit(habitDraft, palette[store.habits.length % palette.length])) {
      setHabitDraft("");
    }
  };

  /** Окно «Новая привычка» из сводки дня: название + цвет. */
  const openHabitModal = () => {
    setHabitModalDraft({
      title: habitDraft,
      color: palette[store.habits.length % palette.length],
    });
    setModal("habit");
  };

  const addHabitFromModal = () => {
    if (createHabit(habitModalDraft.title, habitModalDraft.color)) {
      setModal(null);
      notify(`Привычка «${habitModalDraft.title.trim()}» добавлена`);
    }
  };

  const toggleHabit = (id: string) =>
    update({
      logs: { ...store.logs, [selected]: { ...dayLogs, [id]: !dayLogs[id] } },
    });

  const deleteHabit = (id: string) => {
    const index = store.habits.findIndex((habit) => habit.id === id);
    if (index < 0) return;
    const habit = store.habits[index];
    const logs = Object.fromEntries(
      Object.entries(store.logs).map(([date, values]) => [
        date,
        Object.fromEntries(
          Object.entries(values).filter(([habitId]) => habitId !== id),
        ),
      ]),
    );
    setUndoDelete({ habit, index, logs: store.logs });
    update({ habits: store.habits.filter((item) => item.id !== id), logs });
    notify(`Удалили «${habit.title}»`, true);
  };

  const restoreHabit = () => {
    if (!undoDelete) return;
    const habits = [...store.habits];
    habits.splice(undoDelete.index, 0, undoDelete.habit);
    update({ habits, logs: undoDelete.logs });
    setUndoDelete(null);
    notify("Привычка восстановлена");
  };

  const currentStreak = useMemo(
    () => habitStreak(store.logs, store.habits, today),
    [store.logs, store.habits, today],
  );

  const sign = ageAndSign(store.profile.birthDate).sign;

  const entertainment = (kind: "horoscope" | "tarot" | "dice") => {
    if (kind === "horoscope") {
      update({
        horoscope: {
          ...store.horoscope,
          [selected]: nextHoroscope(sign, selected, store.horoscope[selected]),
        },
      });
    } else if (kind === "tarot") {
      update({
        tarot: { ...store.tarot, [selected]: drawTarot() },
      });
    } else {
      update({
        dice: {
          ...store.dice,
          [selected]: [...(store.dice[selected] || []), rollDice()].slice(-50),
        },
      });
    }
  };

  /** Интересы применяются сразу: подборка пересчитывается под модальным окном. */
  const toggleInterestLive = (interest: string) => {
    const next = profileDraft.interests.includes(interest)
      ? profileDraft.interests.filter((item) => item !== interest)
      : [...profileDraft.interests, interest];
    setProfileDraft({ ...profileDraft, interests: next });
    update({ profile: { ...store.profile, interests: next } });
  };

  /** Файл → маленький data URL. Ошибки показываем в самом окне, а не тостом. */
  const handleAvatarFile = async (file: File | undefined) => {
    if (!file) return;
    setAvatarBusy(true);
    setAvatarError("");
    try {
      const data = await fileToAvatar(file);
      setProfileDraft((draft) => ({ ...draft, avatar: data }));
    } catch (error) {
      setAvatarError(
        error instanceof AvatarError
          ? error.message
          : "Не получилось загрузить фото — попробуйте другое",
      );
    } finally {
      setAvatarBusy(false);
    }
  };

  const removeAvatar = () => {
    setAvatarError("");
    setProfileDraft((draft) => ({ ...draft, avatar: "" }));
  };

  const saveProfile = () => {
    if (
      profileDraft.birthDate &&
      (!isValidIsoDate(profileDraft.birthDate) ||
        profileDraft.birthDate > today)
    ) {
      notify("Укажи корректную дату рождения не в будущем");
      return;
    }
    update({
      profile: {
        name: safeString(profileDraft.name, 60),
        birthDate: profileDraft.birthDate,
        interests: [
          ...new Set(
            profileDraft.interests.filter((interest) =>
              interests.includes(interest),
            ),
          ),
        ],
        avatar: isAvatarData(profileDraft.avatar) ? profileDraft.avatar : "",
      },
    });
    setModal(null);
    notify("Профиль обновлён, подборка пересчитывается");
  };

  const goToToday = () => {
    setSelected(today);
    setView(new Date(`${today}T12:00:00`));
    document.getElementById("calendar")?.scrollIntoView({
      behavior: reducedMotion ? "auto" : "smooth",
      block: "start",
    });
  };

  const goToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({
      behavior: reducedMotion ? "auto" : "smooth",
      block: "start",
    });
  };

  const openProfile = () => {
    setProfileDraft(store.profile);
    setModal("profile");
  };

  // Быстрые команды палитры: те же действия, что разбросаны по интерфейсу.
  const commands = useMemo(
    () => [
      {
        id: "habit",
        label: "Новая привычка",
        hint: "n",
        run: () => {
          goToSection("habits");
          window.setTimeout(() => habitInputRef.current?.focus(), 350);
        },
      },
      { id: "today", label: "К сегодняшнему дню", hint: "t", run: goToToday },
      {
        id: "theme",
        label: theme === "aura" ? "Светлая тема «Dawn»" : "Тёмная тема «Aura»",
        hint: "d",
        run: toggleTheme,
      },
      { id: "profile", label: "Открыть профиль", run: openProfile },
      {
        id: "interests",
        label: "Настроить интересы",
        run: () => {
          setProfileDraft(store.profile);
          setModal("interests");
        },
      },
      {
        id: "refresh",
        label: "Обновить новости",
        run: () => setNewsReload((value) => value + 1),
      },
      ...(Object.keys(store.feedback).length
        ? [
            {
              id: "reset-feed",
              label: "Сбросить адаптацию ленты",
              run: () => {
                update({ feedback: {} });
                notify("Адаптация ленты сброшена");
              },
            },
          ]
        : []),
      { id: "go-calendar", label: "К календарю", run: () => goToSection("calendar") },
      { id: "go-habits", label: "К привычкам", run: () => goToSection("habits") },
      { id: "go-news", label: "К новостям", run: () => goToSection("news") },
      { id: "go-pause", label: "К «Лёгкой паузе»", run: () => goToSection("rituals") },
    ],
    // commands зависят от темы и реакций — пересобираем только при их смене
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [theme, store.feedback, store.profile],
  );

  const setFeedback = (id: string, value: "like" | "dislike") => {
    const feedback = { ...store.feedback };
    if (feedback[id] === value) delete feedback[id];
    else feedback[id] = value;
    update({ feedback });
  };

  return (
    <div className="app-shell">
      <a className="skip-link" href="#calendar">
        Перейти к содержимому
      </a>
      <header className={`topbar${scrolled ? " topbar--scrolled" : ""}`}>
        <a className="brand" href="#top">
          <div className="brand-mark">
            <Sun size={19} strokeWidth={2.2} />
          </div>
          <div>
            <strong>мой день</strong>
            <span>личный ритм и новости</span>
          </div>
          <span className="sr-only">— на главную</span>
        </a>
        <nav className="main-nav" aria-label="Основная навигация">
          {[
            { id: "calendar", label: "План" },
            { id: "habits", label: "Привычки" },
            { id: "news", label: "Новости" },
            { id: "rituals", label: "Пауза" },
          ].map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              className={activeSection === item.id ? "is-active" : undefined}
              aria-current={activeSection === item.id ? "true" : undefined}
            >
              {item.label}
            </a>
          ))}
        </nav>
        <div className="top-actions">
          <span className="today-label">
            {new Intl.DateTimeFormat("ru-RU", {
              weekday: "short",
              day: "numeric",
              month: "short",
            }).format(new Date())}
          </span>
          <button
            className="icon-button palette-trigger"
            type="button"
            onClick={() => setPaletteOpen(true)}
            aria-label="Быстрые команды"
            title="Быстрые команды — Ctrl или ⌘ + K"
          >
            <Command size={16} aria-hidden="true" />
          </button>
          <button
            className="icon-button"
            type="button"
            onClick={toggleTheme}
            aria-label={
              theme === "aura" ? "Включить светлую тему" : "Включить тёмную тему"
            }
            aria-pressed={theme === "dawn"}
            title={theme === "aura" ? "Светлая тема" : "Тёмная тема"}
          >
            {theme === "aura" ? (
              <Moon size={16} aria-hidden="true" />
            ) : (
              <Sun size={16} aria-hidden="true" />
            )}
          </button>
          <button
            className="profile-action"
            onClick={openProfile}
            aria-label={
              store.profile.name
                ? `${store.profile.name}: открыть профиль`
                : "Открыть профиль"
            }
          >
            {/* Инициал рисуем через CSS: текстовый узел «А» спорил бы
                с подписью кнопки (WCAG 2.5.3). Фото — декоративное: имя
                уже есть в подписи кнопки. */}
            {store.profile.avatar ? (
              <img
                className="profile-action-avatar"
                src={store.profile.avatar}
                alt=""
                width={28}
                height={28}
              />
            ) : store.profile.name ? (
              <span
                className="profile-action-initial"
                aria-hidden="true"
                data-initial={store.profile.name.trim()[0]?.toUpperCase()}
              />
            ) : (
              <UserRound size={16} />
            )}
            <span>Профиль</span>
          </button>
        </div>
      </header>
      <main id="top" onPointerMove={handlePointerMove}>
        <section className="intro">
          <div>
            <p className="eyebrow">ТВОЙ ДЕНЬ · ПЕРСОНАЛЬНАЯ ЛЕНТА</p>
            <h1>
              {store.profile.name
                ? `Добрый день, ${store.profile.name}`
                : "Собери свой день"}
            </h1>
            <p className="intro-copy">
              Календарь, привычки и новости — всё важное на сегодня.
            </p>
            <p className="shortcut-hint">
              <kbd>n</kbd> — новая привычка, <kbd>t</kbd> — вернуться к
              сегодня, <kbd>d</kbd> — тема
            </p>
          </div>
          <aside className="day-overview" aria-label="Сводка по выбранному дню">
            <div className="overview-head">
              <div>
                <span className="overview-label">
                  {selected === today ? "СЕГОДНЯ" : "ВЫБРАННЫЙ ДЕНЬ"}
                </span>
                <strong>{selectedLabel}</strong>
              </div>
              <div className="overview-count">
                <strong>
                  {shownCompleted}
                  <span>/{store.habits.length}</span>
                </strong>
                <small>привычек</small>
              </div>
            </div>
            <div
              className="overview-progress"
              role="progressbar"
              aria-label="Выполнение привычек"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={habitProgress}
              aria-valuetext={`${completedHabits} из ${store.habits.length} привычек выполнено`}
            >
              <span style={{ width: `${habitProgress}%` }} />
            </div>
            <div className="overview-foot">
              <button
                className="overview-add"
                type="button"
                onClick={openHabitModal}
              >
                <Plus size={14} aria-hidden="true" />
                Добавить привычку
              </button>
              {currentStreak > 0 ? (
                <span className="overview-streak">
                  серия · {currentStreak} дн.
                </span>
              ) : (
                store.habits.length > 0 && <span>{shownProgress}%</span>
              )}
            </div>
          </aside>
        </section>
        <section className="dashboard-grid" aria-label="Панель на день">
          <div className="dashboard-rail">
            <CalendarCard
              selected={selected}
              today={today}
              view={view}
              logs={store.logs}
              habitsTotal={store.habits.length}
              onSelect={setSelected}
              onViewChange={setView}
              onToday={() => {
                setSelected(today);
                setView(new Date(`${today}T12:00:00`));
              }}
            />
            <HabitsCard
              inputRef={habitInputRef}
              selected={selected}
              today={today}
              habits={store.habits}
              logs={dayLogs}
              allLogs={store.logs}
              history={history}
              streak={currentStreak}
              onSelectDay={setSelected}
              draft={habitDraft}
              onDraftChange={setHabitDraft}
              onAdd={addHabit}
              onToggle={toggleHabit}
              onDelete={deleteHabit}
            />
          </div>
          <NewsFeed
            news={dayNews}
            state={newsState}
            profile={store.profile}
            feedback={store.feedback}
            onRetry={() => setNewsReload((value) => value + 1)}
            onRefresh={() => setNewsReload((value) => value + 1)}
            onFeedback={setFeedback}
            onReset={() => update({ feedback: {} })}
            onInterests={() => {
              setProfileDraft(store.profile);
              setModal("interests");
            }}
            onNotify={notify}
          />
          <EntertainmentCard
            selected={selected}
            store={store}
            sign={sign}
            affirmation={store.affirmations[selected]}
            onEntertainment={entertainment}
            onAffirmation={() =>
              update({
                affirmations: {
                  ...store.affirmations,
                  [selected]: randomAffirmation(),
                },
              })
            }
          />
        </section>
      </main>
      <footer className="footer">
        <div className="footer-brand">
          <strong>мой день</strong>
          <span>
            Данные хранятся только в вашем браузере. Новости — открытая лента
            Google News, ссылки ведут на сайты издателей. Гороскоп, Таро,
            установка и кубик — развлекательные элементы, не предсказания.
          </span>
        </div>
        <div className="footer-meta">
          <span>
            <kbd>n</kbd> привычка
          </span>
          <span>
            <kbd>t</kbd> сегодня
          </span>
          <span>
            <kbd>d</kbd> тема
          </span>
          <span>
            <kbd>⌘K</kbd> команды
          </span>
          <span>© {new Date().getFullYear()} личный кабинет</span>
        </div>
      </footer>
      {celebrate && <Celebration />}
      {notice && (
        <div className="toast" role="status" aria-live="polite">
          <Check size={16} aria-hidden="true" />
          <span>{notice}</span>
          {undoDelete && (
            <button className="toast-action" type="button" onClick={restoreHabit}>
              Отменить
            </button>
          )}
        </div>
      )}
      <CommandPalette
        open={paletteOpen}
        commands={commands}
        onClose={() => setPaletteOpen(false)}
      />
      {exportDraft && (
        <ExportDialog
          fileName={exportDraft.fileName}
          text={exportDraft.text}
          onDownload={() => {
            // Двойная страховка: пробуем скачать и сразу кладём JSON в буфер,
            // чтобы заблокированное скачивание не оставило пользователя ни с чем.
            const started = downloadJson(exportDraft.text, exportDraft.fileName);
            void copyText(exportDraft.text).then((copied) => {
              if (!started) {
                notify("Скачивание недоступно — JSON уже в буфере обмена");
                return;
              }
              setExportDraft(null);
              notify(
                copied
                  ? "Файл отправлен на скачивание, JSON ещё и в буфере обмена"
                  : "Файл отправлен на скачивание",
              );
            });
          }}
          onClose={() => setExportDraft(null)}
        />
      )}
      {modal && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setModal(null);
          }}
        >
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-title"
            ref={modalRef}
            onKeyDown={(event) => {
              if (modal !== "habit" || event.key !== "Enter") return;
              // Enter из любого поля окна добавляет привычку; на кнопках
              // Enter и так вызывает click.
              if ((event.target as HTMLElement).tagName === "BUTTON") return;
              event.preventDefault();
              addHabitFromModal();
            }}
          >
            <button
              className="modal-close"
              onClick={() => setModal(null)}
              aria-label="Закрыть окно"
            >
              <X size={18} />
            </button>
            <div className="modal-body">
            <p className="eyebrow">
              {modal === "habit" ? "ПРИВЫЧКИ" : "НАСТРОЙКИ"}
            </p>
            <h2 id="modal-title">
              {modal === "interests"
                ? "Интересы"
                : modal === "habit"
                  ? "Новая привычка"
                  : "Твой профиль"}
            </h2>
            {modal === "profile" && (
              <>
                <div className="avatar-field">
                  <div
                    className={`avatar-preview${profileDraft.avatar ? "" : " avatar-preview--empty"}`}
                  >
                    {profileDraft.avatar ? (
                      <img src={profileDraft.avatar} alt="" width={72} height={72} />
                    ) : (
                      <UserRound size={26} aria-hidden="true" />
                    )}
                  </div>
                  <div className="avatar-actions">
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => avatarInputRef.current?.click()}
                      disabled={avatarBusy}
                    >
                      {avatarBusy
                        ? "Готовим фото…"
                        : profileDraft.avatar
                          ? "Заменить фото"
                          : "Загрузить фото"}
                    </button>
                    {profileDraft.avatar ? (
                      <button
                        type="button"
                        className="ghost-button"
                        onClick={removeAvatar}
                      >
                        Удалить фото
                      </button>
                    ) : null}
                  </div>
                  {/* hidden, а не .sr-only: у скрытого «по пикселю» поля
                      оставался настоящий размер, и окно получало
                      горизонтальную прокрутку. Открываем его кнопкой выше. */}
                  <input
                    ref={avatarInputRef}
                    type="file"
                    hidden
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={(event) => {
                      void handleAvatarFile(event.target.files?.[0]);
                      event.target.value = "";
                    }}
                  />
                  <p className="field-hint">
                    Квадратное фото обрежется по центру и сожмётся до 256 px.
                    Хранится только в вашем браузере.
                  </p>
                  {avatarError ? (
                    <p className="field-hint field-hint--error" role="alert">
                      {avatarError}
                    </p>
                  ) : null}
                </div>
                <label>
                  Имя
                  <input
                    value={profileDraft.name}
                    maxLength={60}
                    onChange={(event) =>
                      setProfileDraft({
                        ...profileDraft,
                        name: event.target.value,
                      })
                    }
                    placeholder="Например, Маша"
                  />
                </label>
                <label>
                  Дата рождения
                  <input
                    type="date"
                    value={profileDraft.birthDate}
                    max={today}
                    onChange={(event) =>
                      setProfileDraft({
                        ...profileDraft,
                        birthDate: event.target.value,
                      })
                    }
                  />
                </label>
                {profileDraft.birthDate ? (
                  // Браузер рисует дату в своём формате — дублируем её
                  // по-русски, чтобы значение читалось однозначно.
                  <p className="field-hint">{formatDate(profileDraft.birthDate)}</p>
                ) : null}
                {profileDraft.birthDate &&
                  (() => {
                    const meta = ageAndSign(profileDraft.birthDate);
                    return meta.age === null ? null : (
                      <div className="profile-result" aria-live="polite">
                        {formatAge(meta.age)} · {meta.sign}
                      </div>
                    );
                  })()}
                <div className="profile-export">
                  {/* Пока файл ждёт подтверждения, кнопки прячем: место нужно
                      самому подтверждению, и выбрать второй файл нельзя. */}
                  {importDraft ? null : (
                    <>
                      <div className="profile-export-actions">
                        <button
                          type="button"
                          className="secondary-button"
                          onClick={exportStore}
                        >
                          <Download size={15} aria-hidden="true" />
                          Экспорт в JSON
                        </button>
                        <button
                          type="button"
                          className="secondary-button"
                          onClick={() => importInputRef.current?.click()}
                        >
                          <Upload size={15} aria-hidden="true" />
                          Импорт из JSON
                        </button>
                      </div>
                      <p className="profile-export-hint">
                        Резервная копия: привычки, отметки, Таро и броски. Файл
                        собирается в браузере и никуда не отправляется.
                      </p>
                    </>
                  )}
                  {/* hidden, а не .sr-only: иначе поле распирает окно. */}
                  <input
                    ref={importInputRef}
                    type="file"
                    accept="application/json,.json"
                    hidden
                    onChange={(event) => {
                      void handleImportFile(event.target.files?.[0]);
                      event.target.value = "";
                    }}
                  />
                  {importDraft ? (
                    <div
                      className="import-confirm"
                      role="group"
                      aria-label="Подтверждение импорта"
                      ref={importConfirmRef}
                    >
                      <p className="import-confirm-file">
                        «{importDraft.fileName}»: привычек — {importDraft.habits},
                        дней с отметками — {importDraft.days}
                      </p>
                      <p className="profile-export-hint">
                        Текущие данные будут заменены целиком. Отменить это
                        нельзя — сначала сделайте экспорт, если не уверены.
                      </p>
                      <div className="import-confirm-actions">
                        <button
                          type="button"
                          className="primary-button"
                          onClick={applyImport}
                        >
                          Заменить данные
                        </button>
                        <button
                          type="button"
                          className="ghost-button"
                          onClick={() => setImportDraft(null)}
                        >
                          Не заменять
                        </button>
                      </div>
                    </div>
                  ) : null}
                  {importError ? (
                    <p className="field-hint field-hint--error" role="alert">
                      {importError}
                    </p>
                  ) : null}
                </div>
              </>
            )}
            {modal === "habit" ? (
              <>
                <label>
                  Название
                  <input
                    data-autofocus
                    value={habitModalDraft.title}
                    maxLength={80}
                    placeholder="Например, прогулка 30 минут"
                    onChange={(event) =>
                      setHabitModalDraft({
                        ...habitModalDraft,
                        title: event.target.value,
                      })
                    }
                  />
                </label>
                <p className="field-label" id="habit-color-label">
                  Цвет в календаре
                </p>
                <div
                  className="habit-color-row"
                  role="group"
                  aria-labelledby="habit-color-label"
                >
                  {palette.map((color) => (
                    <button
                      key={color}
                      type="button"
                      className="habit-color-swatch"
                      style={{ background: color }}
                      aria-label={`Цвет: ${paletteNames[color] ?? color}`}
                      aria-pressed={habitModalDraft.color === color}
                      onClick={() =>
                        setHabitModalDraft({ ...habitModalDraft, color })
                      }
                    />
                  ))}
                </div>
                <p className="field-hint">
                  Отметки пойдут с выбранного дня — {formatDate(selected)}
                </p>
              </>
            ) : (
              <>
            <p className="field-label" id="interest-label">
              Что тебе интересно?
            </p>
            <div
              className="interest-chips"
              role="group"
              aria-labelledby="interest-label"
            >
              {interests.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={
                    profileDraft.interests.includes(item)
                      ? "selected-interest"
                      : ""
                  }
                  aria-pressed={profileDraft.interests.includes(item)}
                  onClick={() =>
                    modal === "interests"
                      ? toggleInterestLive(item)
                      : setProfileDraft({
                          ...profileDraft,
                          interests: profileDraft.interests.includes(item)
                            ? profileDraft.interests.filter(
                                (interest) => interest !== item,
                              )
                            : [...profileDraft.interests, item],
                        })
                  }
                >
                  {item}
                </button>
              ))}
            </div>
            {modal === "interests" ? (
              <button
                type="button"
                className="text-button interest-reset"
                onClick={clearInterests}
                disabled={store.profile.interests.length === 0}
              >
                Сбросить интересы
              </button>
            ) : null}
            {modal === "interests" ? (
              <p className="interest-hint" aria-live="polite">
                {store.profile.interests.length === 0
                  ? "Пока не выбран ни один интерес — лента идёт по свежести."
                  : `Совпадает с интересами: ${countMatches(news, store.profile.interests)} из ${news.length} материалов. Подборка обновляется сразу.`}
              </p>
            ) : null}
              </>
            )}
            </div>
            <div className="modal-footer">
              <button
                className="secondary-button"
                onClick={() => {
                  if (modal === "interests") {
                    setProfileDraft(store.profile);
                    setModal(null);
                    return;
                  }
                  // Закрытие окна профиля отменяет и несохранённое фото.
                  if (modal === "profile") {
                    setProfileDraft(store.profile);
                    setAvatarError("");
                  }
                  setModal(null);
                }}
              >
                {modal === "interests" ? "Готово" : "Отмена"}
              </button>
              {modal === "profile" ? (
                <button className="primary-button" onClick={saveProfile}>
                  Сохранить
                </button>
              ) : null}
              {modal === "habit" ? (
                <button
                  className="primary-button"
                  onClick={addHabitFromModal}
                  disabled={!habitModalDraft.title.trim()}
                >
                  Добавить
                </button>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
