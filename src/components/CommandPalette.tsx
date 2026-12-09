import { useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent } from "react";

export type Command = {
  id: string;
  label: string;
  hint?: string;
  run: () => void;
};

type Props = {
  open: boolean;
  commands: Command[];
  onClose: () => void;
};

/**
 * Палитра команд (Ctrl/⌘ + K): быстрый доступ к действиям дашборда.
 * Разметка по паттерну combobox + listbox: фокус остаётся в поле ввода,
 * активный пункт объявляется через aria-activedescendant.
 */
export function CommandPalette({ open, commands, onClose }: Props) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase("ru-RU");
    if (!needle) return commands;
    return commands.filter((command) =>
      `${command.label} ${command.hint ?? ""}`
        .toLocaleLowerCase("ru-RU")
        .includes(needle),
    );
  }, [commands, query]);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActive(0);
    // Поле получает фокус после открытия — палитра работает сразу с клавиатуры.
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    setActive(0);
  }, [query]);

  if (!open) return null;

  const runCommand = (command: Command | undefined) => {
    if (!command) return;
    onClose();
    command.run();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!filtered.length) return;
      const delta = event.key === "ArrowDown" ? 1 : -1;
      setActive((index) => (index + delta + filtered.length) % filtered.length);
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      runCommand(filtered[active]);
      return;
    }
    if (event.key === "Tab") {
      // Фокус не должен уходить из палитры.
      event.preventDefault();
    }
  };

  return (
    <div
      className="modal-backdrop palette-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="palette"
        role="dialog"
        aria-modal="true"
        aria-label="Быстрые команды"
      >
        <input
          ref={inputRef}
          className="palette-input"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Куда идём? Привычка, тема…"
          aria-label="Поиск по командам"
          role="combobox"
          aria-expanded="true"
          aria-controls="palette-list"
          aria-autocomplete="list"
          aria-activedescendant={
            filtered[active] ? `palette-${filtered[active].id}` : undefined
          }
        />
        <ul id="palette-list" className="palette-list" role="listbox" aria-label="Команды">
          {filtered.map((command, index) => (
            <li
              key={command.id}
              id={`palette-${command.id}`}
              role="option"
              aria-selected={index === active}
              className="palette-item"
              onMouseEnter={() => setActive(index)}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => runCommand(command)}
            >
              <span>{command.label}</span>
              {command.hint ? <kbd>{command.hint}</kbd> : null}
            </li>
          ))}
          {filtered.length === 0 && (
            <li className="palette-empty" role="presentation">
              Ничего не нашлось — попробуй другое слово.
            </li>
          )}
        </ul>
        <p className="palette-foot">
          <span className="palette-hint-keys">
            <kbd>↑</kbd> <kbd>↓</kbd> выбор · <kbd>Enter</kbd> выполнить ·{" "}
            <kbd>Esc</kbd> закрыть
          </span>
          <span className="palette-hint-touch">
            Нажмите на пункт, чтобы выполнить
          </span>
        </p>
      </div>
    </div>
  );
}
