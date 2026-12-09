import { Coffee, Dices, Moon, Sparkles, Star } from "lucide-react";
import { Card } from "./Card";
import type { Store } from "../types";
import { DieFace, TarotEmblem, ZodiacEmblem } from "./Symbols";
import { tarotReading } from "../lib/entertainment";

type Props = {
  selected: string;
  store: Store;
  affirmation?: string;
  sign: string;
  onEntertainment: (kind: "horoscope" | "tarot" | "dice") => void;
  onAffirmation: () => void;
};

// После тире предложение продолжается — первая буква строчная.
function lowerFirst(value: string) {
  return value.charAt(0).toLowerCase() + value.slice(1);
}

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
          {/* Полупрозрачный знак зодиака на весь блок — только когда есть дата рождения. */}
          {sign ? <ZodiacEmblem sign={sign} /> : null}
          <div className="ent-head">
            <span className="ent-icon" aria-hidden="true">
              <Star size={17} />
            </span>
            <strong>Гороскоп{sign ? ` · ${sign}` : ""}</strong>
          </div>
          <span
            key={store.horoscope[selected] || "empty"}
            className="horoscope-reveal"
          >
            {store.horoscope[selected] || "Посмотри подсказку для выбранного дня"}
          </span>
          <small className="rule-note">
            Зависит от знака и даты. «Обновить» — следующий из 24 вариантов.
          </small>
          <button
            className="outline-button"
            onClick={() => onEntertainment("horoscope")}
          >
            {store.horoscope[selected] ? "Обновить" : "Открыть"}
          </button>
        </div>

        <div className="entertainment-block tarot">
          {/* Карта, которая выпала, — та же, что названа в описании. */}
          {tarot ? <TarotEmblem name={tarot.name} reversed={tarot.reversed} /> : null}
          <div className="ent-head">
            <span className="ent-icon" aria-hidden="true">
              <Moon size={17} />
            </span>
            <strong>Карта дня</strong>
          </div>
          <span
            key={store.tarot[selected] || "empty"}
            className={`tarot-reveal${store.tarot[selected] ? " tarot-reveal--flip" : ""}`}
          >
            {tarot
              ? `«${tarot.name}»${tarot.reversed ? " (перевёрнутая)" : ""} — ${lowerFirst(tarot.meaning)}`
              : "Вытяни карту, когда захочется"}
          </span>
          <button
            className="outline-button"
            onClick={() => onEntertainment("tarot")}
          >
            {tarot ? "Вытянуть ещё" : "Вытянуть карту"}
          </button>
        </div>

        <div className="entertainment-block affirmation">
          <div className="ent-head">
            <span className="ent-icon" aria-hidden="true">
              <Sparkles size={17} />
            </span>
            <strong>Установка дня</strong>
          </div>
          <span key={affirmation || "empty"} className="affirmation-reveal">
            {affirmation || "Поддерживающая мысль для выбранной даты"}
          </span>
          <button className="outline-button" onClick={onAffirmation}>
            {affirmation ? "Другая мысль" : "Открыть установку"}
          </button>
        </div>

        <div className="dice-block">
          <div className="ent-head">
            <span className="ent-icon" aria-hidden="true">
              <Dices size={17} />
            </span>
            <strong>Кубик решений</strong>
          </div>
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
            Бросок случаен и сохраняется по выбранной дате.
          </small>
          <button
            className="dice-button"
            onClick={() => onEntertainment("dice")}
            aria-label={
              lastDice
                ? `Бросить кубик, последний бросок: ${lastDice}`
                : "Бросить кубик"
            }
            title="Бросить кубик"
          >
            {/* Кубик на всю кнопку; выпавшее число читается по точкам,
                дублируется в подписи кнопки и в тексте блока выше. */}
            <DieFace key={`roll-${rolls.length}-${lastDice}`} value={lastDice} />
          </button>
        </div>
      </div>
    </Card>
  );
}
