import { useEffect, useState } from "react";

/**
 * Активный пункт меню: секция, которая сейчас занимает верхнюю часть экрана.
 * Считаем по позициям заголовков — это точнее IntersectionObserver, когда
 * на экране одновременно видны две секции.
 */
export function useActiveSection(ids: string[], enabled = true): string {
  const [active, setActive] = useState(ids[0] ?? "");

  useEffect(() => {
    if (!enabled) return;
    let frame = 0;

    const measure = () => {
      frame = 0;
      const line = window.innerHeight * 0.32;
      let current = "";
      for (const id of ids) {
        const element = document.getElementById(id);
        if (!element) continue;
        const { top } = element.getBoundingClientRect();
        if (top - line <= 0) current = id;
      }
      if (!current) current = ids[0] ?? "";
      setActive((previous) => (previous === current ? previous : current));
    };

    const schedule = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(measure);
    };

    measure();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [ids, enabled]);

  return active;
}

/** Признак «страница прокручена» для компактной шапки. */
export function useScrolled(threshold = 12): boolean {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > threshold);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [threshold]);

  return scrolled;
}

/** Уважение к системной настройке «меньше движения». */
export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener?.("change", update);
    return () => query.removeEventListener?.("change", update);
  }, []);

  return reduced;
}

export type Theme = "paper" | "night";

const THEME_KEY = "my-day-theme";

function readTheme(): Theme {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "paper" || saved === "night") return saved;
  } catch {
    // приватный режим — просто идём по системной настройке
  }
  if (typeof window.matchMedia === "function") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "night"
      : "paper";
  }
  return "paper";
}

/**
 * Тема интерфейса: «paper» (тёплая бумага) или «night» (чернильная ночь).
 * Выбор сохраняется, а самый первый рендер до гидратации ставит
 * data-theme инлайн-скрипт в index.html — поэтому вспышки светлого экрана нет.
 */
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(readTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // хранилище недоступно — тема просто живёт до перезагрузки
    }
  }, [theme]);

  const toggle = () =>
    setTheme((current) => (current === "paper" ? "night" : "paper"));

  return { theme, toggle } as const;
}
