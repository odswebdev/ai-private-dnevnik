import { useEffect, useRef, useState } from "react";
import { Check, Copy, Download, X } from "lucide-react";
import { copyText } from "../lib/clipboard";

type Props = {
  fileName: string;
  text: string;
  onDownload: () => void;
  onClose: () => void;
};

/**
 * Запасной путь экспорта: если браузер (или песочница предпросмотра) не даёт
 * скачать файл, JSON показывается целиком — его можно скопировать и сохранить
 * вручную, ничего не теряя.
 */
export function ExportDialog({ fileName, text, onDownload, onClose }: Props) {
  const [copied, setCopied] = useState<"idle" | "ok" | "fail">("idle");
  const dialogRef = useRef<HTMLDivElement>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    areaRef.current?.focus();
    areaRef.current?.select();
  }, []);

  useEffect(() => {
    const node = dialogRef.current;
    if (!node) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
        return;
      }
      if (event.key !== "Tab") return;
      // Ловушка фокуса: из диалога нельзя уйти табом в страницу под ним.
      const items = Array.from(
        node.querySelectorAll<HTMLElement>("button, textarea"),
      ).filter((element) => !element.hasAttribute("disabled"));
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    node.addEventListener("keydown", onKeyDown);
    return () => node.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const copy = async () => {
    const ok = await copyText(text);
    setCopied(ok ? "ok" : "fail");
    window.setTimeout(() => setCopied("idle"), 2400);
  };

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="modal export-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-title"
        ref={dialogRef}
      >
        <button
          className="modal-close"
          type="button"
          onClick={onClose}
          aria-label="Закрыть окно"
        >
          <X size={18} />
        </button>
        <div className="modal-body">
          <p className="eyebrow">РЕЗЕРВНАЯ КОПИЯ</p>
          <h2 id="export-title">Экспорт данных</h2>
          <p className="export-hint">
            Приложение открыто во встроенном окне, и браузер может блокировать
            скачивание. Ниже — вся резервная копия: скопируйте JSON и сохраните
            его как <strong>{fileName}</strong>. В отдельной вкладке файл
            скачается сразу.
          </p>
          <textarea
            ref={areaRef}
            className="export-textarea"
            aria-label="JSON резервной копии"
            value={text}
            readOnly
            spellCheck={false}
            rows={9}
          />
          {copied === "fail" ? (
            <p className="field-hint field-hint--error" role="alert">
              Браузер не дал скопировать — выделите текст выше и нажмите
              Ctrl+C (⌘C).
            </p>
          ) : null}
        </div>
        <div className="modal-footer">
          <button
            className="secondary-button export-download"
            type="button"
            onClick={onDownload}
          >
            <Download size={15} aria-hidden="true" />
            Скачать файл
          </button>
          <button className="primary-button" type="button" onClick={copy}>
            {copied === "ok" ? (
              <Check size={15} aria-hidden="true" />
            ) : (
              <Copy size={15} aria-hidden="true" />
            )}
            {copied === "ok" ? "Скопировано" : "Скопировать"}
          </button>
        </div>
      </div>
    </div>
  );
}
