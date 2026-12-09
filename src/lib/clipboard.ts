/**
 * Копирование текста в буфер обмена с запасным путём.
 *
 * `navigator.clipboard` требует защищённого контекста и разрешения, и в
 * песочнице предпросмотра (origin «null») может отказать. Тогда работает
 * старый способ через скрытую textarea и `execCommand("copy")` — он тоже
 * выполняется по действию пользователя.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Падаем в запасной способ ниже.
  }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.top = "-2000px";
    area.style.opacity = "0";
    document.body.append(area);
    area.select();
    const copied = document.execCommand("copy");
    area.remove();
    return copied;
  } catch {
    return false;
  }
}
