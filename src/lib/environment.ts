/**
 * Окружение встроенного окна.
 *
 * Приложение часто открывают в предпросмотре: страница живёт внутри iframe с
 * атрибутом `sandbox`. Даже когда скрипты и хранилище разрешены, песочница
 * может запрещать скачивание файлов (`allow-downloads`) и новые вкладки
 * (`allow-popups`). Снаружи это выглядит как «кнопка нажалась, но ничего не
 * произошло», поэтому такие места должны иметь видимый запасной путь.
 */

/** Страница внутри iframe, а не в собственной вкладке. */
export function isEmbedded(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

/** Непрозрачный origin: `sandbox` без `allow-same-origin`. */
export function hasOpaqueOrigin(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.origin === "null";
  } catch {
    return true;
  }
}

/**
 * Контекст, где браузер может молча заблокировать скачивание файла.
 * В обычной вкладке (top-level) скачивание работает как обычно.
 */
export function isRestrictedContext(): boolean {
  return isEmbedded() || hasOpaqueOrigin();
}
