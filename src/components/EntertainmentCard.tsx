import { Coffee, Moon, Sparkles, Star } from "lucide-react";
import { Card } from "./Card";
import type { Store } from "../types";
import { tarotReading } from "../lib/entertainment";

type Props = {
  selected: string;
  store: Store;
  affirmation?: string;
  sign: string;
  onEntertainment: (kind: "horoscope" | "tarot" | "dice") => void;
  onAffirmation: () => void;
};

export function EntertainmentCard({
  selected,
  store,
  affirmation,
  sign,
  onEntertainment,
  onAffirmation,
}: Props) {
  const rolls = store.dice[selected] || [];
  const lastDice = rolls[rolls.length - 1];
  const lastRolls = rolls.slice(-5).reverse();
  const tarot = store.tarot[selected]
    ? tarotReading(store.tarot[selected])
    : null;

  return (
    <Card
      id="rituals"
      className="astro-card"
      eyebrow="ЛЁГКАЯ ПАУЗА"
      title="Для настроения"
      icon={<Coffee className="purple-icon" size={20} aria-hidden="true" />}
    >
      <p className="disclaimer">
        Гороскоп, установка и Таро — развлекательные элементы, не предсказания и
        не рекомендации. Кубик — просто случайное число.
      </p>
      <div className="entertainment-grid">
        <div className="entertainment-block horoscope">
          <div className="ent-icon" aria-hidden="true">
            <Star size={18} />
          </div>
          <div>
            <strong>Гороскоп{sign ? ` · ${sign}` : ""}</strong>
            <span>
              {store.horoscope[selected] ||
                "Посмотри подсказку для выбранного дня"}
            </span>
            <small className="rule-note">
              Текст зависит от знака и даты. «Обновить» выдаёт следующий вариант
              из 24 — они идут по кругу.
            </small>
          </div>
          <button
            className="outline-button"
            onClick={() => onEntertainment("horoscope")}
          >
            {store.horoscope[selected] ? "Обновить" : "Открыть"}
          </button>
        </div>
        <div className="entertainment-block tarot">
          <div className="ent-icon" aria-hidden="true">
            <Moon size={18} />
          </div>
          <div>
            <strong>Карта дня</strong>
            <span>
              {tarot
                ? `«${tarot.name}»${tarot.reversed ? " (перевёрнутая)" : ""} — ${tarot.meaning}`
                : "Вытяни карту, когда захочется"}
            </span>
          </div>
          <button
            className="outline-button"
            onClick={() => onEntertainment("tarot")}
          >
            {tarot ? "Вытянуть ещё" : "Вытянуть карту"}
          </button>
        </div>
        <div className="entertainment-block affirmation">
          <div className="ent-icon" aria-hidden="true">
            <Sparkles size={18} />
          </div>
          <div>
            <strong>Установка дня</strong>
            <span>
              {affirmation || "Поддерживающая мысль для выбранной даты"}
            </span>
          </div>
          <button className="outline-button" onClick={onAffirmation}>
            {affirmation ? "Другая мысль" : "Открыть установку"}
          </button>
        </div>
        <div className="dice-block">
          <div>
            <strong>Кубик решений</strong>
            <span>
              {lastDice
                ? `Последний бросок: ${lastDice}`
                : "Случайное число от 1 до 6"}
            </span>
            {lastRolls.length > 1 && (
              <small className="rule-note">
                История дня: {lastRolls.join(" · ")}
              </small>
            )}
            <small className="rule-note">
              Каждый бросок случаен и сохраняется по выбранной дате.
            </small>
          </div>
          <button
            className="dice-button"
            onClick={() => onEntertainment("dice")}
            aria-label="Бросить кубик"
          >
            {lastDice || "—"}
          </button>
        </div>
      </div>
    </Card>
  );
}
