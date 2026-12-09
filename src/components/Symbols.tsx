/**
 * Полупрозрачная графика для развлекательных плиток: водяные знаки знака
 * зодиака и карты Таро, а также грань кубика с выпавшим числом.
 *
 * Всё нарисовано инлайн-SVG — без внешних картинок: интерфейс одинаково
 * выглядит офлайн, в песочнице предпросмотра и на медленной сети, а бандл
 * не тянет мегабайты иллюстраций. Вся графика декоративная (`aria-hidden`):
 * смысл уже в тексте рядом.
 */

const zodiacGlyph: Record<string, string> = {
  Овен: "♈",
  Телец: "♉",
  Близнецы: "♊",
  Рак: "♋",
  Лев: "♌",
  Дева: "♍",
  Весы: "♎",
  Скорпион: "♏",
  Стрелец: "♐",
  Козерог: "♑",
  Водолей: "♒",
  Рыбы: "♓",
};

/** Медальон со знаком зодиака — на весь блок гороскопа. */
export function ZodiacEmblem({ sign }: { sign: string }) {
  const glyph = zodiacGlyph[sign] ?? "✶";
  const ticks = Array.from({ length: 12 }, (_, index) => index * 30);
  return (
    <svg
      className="block-art block-art--zodiac"
      viewBox="0 0 120 120"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="60" cy="60" r="56" fill="none" stroke="currentColor" strokeWidth="0.8" />
      <circle
        cx="60"
        cy="60"
        r="46"
        fill="none"
        stroke="currentColor"
        strokeWidth="0.6"
        strokeDasharray="2 5"
      />
      {ticks.map((angle) => (
        <line
          key={angle}
          x1="60"
          y1="6"
          x2="60"
          y2="12"
          stroke="currentColor"
          strokeWidth="1"
          transform={`rotate(${angle} 60 60)`}
        />
      ))}
      <text
        x="60"
        y="60"
        textAnchor="middle"
        dominantBaseline="central"
        fontSize="60"
        fill="currentColor"
      >
        {glyph}
      </text>
    </svg>
  );
}

type GlyphName =
  | "feather"
  | "wand"
  | "eye"
  | "flower"
  | "crown"
  | "key"
  | "heart"
  | "arrow"
  | "flame"
  | "lantern"
  | "wheel"
  | "scales"
  | "anchor"
  | "skull"
  | "cup"
  | "chain"
  | "tower"
  | "star"
  | "moon"
  | "sun"
  | "wing"
  | "globe";

/** Простой линейный знак для каждой карты: одинаковый язык, разный сюжет. */
function CardGlyph({ name }: { name: GlyphName }) {
  const common = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  switch (name) {
    case "feather":
      return <path {...common} d="M6 30C6 16 16 6 30 6c0 14-10 24-24 24Zm0 0 10-10" />;
    case "wand":
      return (
        <>
          <path {...common} d="M8 28 24 12" />
          <path {...common} d="M20 6l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" />
        </>
      );
    case "eye":
      return (
        <>
          <path {...common} d="M4 18c5-7 9-10 14-10s9 3 14 10c-5 7-9 10-14 10S9 25 4 18Z" />
          <circle {...common} cx="18" cy="18" r="4" />
        </>
      );
    case "flower":
      return (
        <>
          <circle {...common} cx="18" cy="18" r="4" />
          {[0, 60, 120, 180, 240, 300].map((angle) => (
            <ellipse
              key={angle}
              {...common}
              cx="18"
              cy="10"
              rx="4"
              ry="6"
              transform={`rotate(${angle} 18 18)`}
            />
          ))}
        </>
      );
    case "crown":
      return <path {...common} d="M5 24 8 9l7 7 5-9 5 9 7-7 3 15Z" />;
    case "key":
      return (
        <>
          <circle {...common} cx="10" cy="10" r="5" />
          <path {...common} d="M13 13l12 12M21 21l-3 3M25 25l-3 3" />
        </>
      );
    case "heart":
      return (
        <path
          {...common}
          d="M18 29S5 21 5 13a7 7 0 0 1 13-4 7 7 0 0 1 13 4c0 8-13 16-13 16Z"
        />
      );
    case "arrow":
      return <path {...common} d="M6 30 30 6M19 6h11v11" />;
    case "flame":
      return (
        <path
          {...common}
          d="M18 4c6 6 9 10 9 15a9 9 0 0 1-18 0c0-4 2-7 5-10 1 3 2 4 4 5 0-4 0-7 0-10Z"
        />
      );
    case "lantern":
      return (
        <>
          <path {...common} d="M12 10h12l2 16H10Z" />
          <path {...common} d="M18 10V5M14 5h8M18 16v4" />
        </>
      );
    case "wheel":
      return (
        <>
          <circle {...common} cx="18" cy="18" r="12" />
          <circle {...common} cx="18" cy="18" r="3" />
          {[0, 45, 90, 135].map((angle) => (
            <line
              key={angle}
              {...common}
              x1="18"
              y1="6"
              x2="18"
              y2="30"
              transform={`rotate(${angle} 18 18)`}
            />
          ))}
        </>
      );
    case "scales":
      return (
        <>
          <path {...common} d="M18 6v24M8 30h20M18 12 8 18M18 12l10 6" />
          <path {...common} d="M4 18a4 4 0 0 0 8 0M24 18a4 4 0 0 0 8 0" />
        </>
      );
    case "anchor":
      return (
        <>
          <circle {...common} cx="18" cy="8" r="3" />
          <path {...common} d="M18 11v19M10 18H6a12 12 0 0 0 24 0h-4" />
        </>
      );
    case "skull":
      return (
        <>
          <path {...common} d="M9 22a9 9 0 1 1 18 0v5H9Z" />
          <circle {...common} cx="14" cy="20" r="2" />
          <circle {...common} cx="22" cy="20" r="2" />
          <path {...common} d="M14 27v4M18 27v4M22 27v4" />
        </>
      );
    case "cup":
      return (
        <>
          <path {...common} d="M9 7h18v6a9 9 0 0 1-18 0Z" />
          <path {...common} d="M18 22v8M12 30h12" />
        </>
      );
    case "chain":
      return (
        <>
          <rect {...common} x="5" y="14" width="14" height="8" rx="4" />
          <rect {...common} x="17" y="14" width="14" height="8" rx="4" />
        </>
      );
    case "tower":
      return (
        <>
          <path {...common} d="M10 30V12l8-6 8 6v18Z" />
          <path {...common} d="M15 30v-8h6v8" />
        </>
      );
    case "star":
      return (
        <path
          {...common}
          d="m18 5 4 8 9 1-7 6 2 9-8-5-8 5 2-9-7-6 9-1Z"
        />
      );
    case "moon":
      return <path {...common} d="M23 6a13 13 0 1 0 0 24 14 14 0 0 1 0-24Z" />;
    case "sun":
      return (
        <>
          <circle {...common} cx="18" cy="18" r="7" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
            <line
              key={angle}
              {...common}
              x1="18"
              y1="4"
              x2="18"
              y2="8"
              transform={`rotate(${angle} 18 18)`}
            />
          ))}
        </>
      );
    case "wing":
      return (
        <path
          {...common}
          d="M6 26c9 0 18-4 24-12-2 10-8 16-18 18M6 26h8"
        />
      );
    case "globe":
      return (
        <>
          <circle {...common} cx="18" cy="18" r="12" />
          <ellipse {...common} cx="18" cy="18" rx="5" ry="12" />
          <path {...common} d="M6 18h24" />
        </>
      );
    default:
      return <circle {...common} cx="18" cy="18" r="10" />;
  }
}

/** Знак в круге — своя пиктограмма и номер для каждой карты колоды. */
const cardGlyph: Record<string, GlyphName> = {
  Шут: "feather",
  Маг: "wand",
  Жрица: "eye",
  Императрица: "flower",
  Император: "crown",
  Иерофант: "key",
  Влюблённые: "heart",
  Колесница: "arrow",
  Сила: "flame",
  Отшельник: "lantern",
  "Колесо Фортуны": "wheel",
  Справедливость: "scales",
  Повешенный: "anchor",
  Смерть: "skull",
  Умеренность: "cup",
  Дьявол: "chain",
  Башня: "tower",
  Звезда: "star",
  Луна: "moon",
  Солнце: "sun",
  Суд: "wing",
  Мир: "globe",
};

const cardOrder = Object.keys(cardGlyph);

const roman = ["0", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];

function romanNumeral(index: number): string {
  if (index <= 10) return roman[index] ?? "";
  const tens = ["", "X", "XX"];
  const units = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX"];
  return `${tens[Math.floor(index / 10)]}${units[index % 10]}`;
}

/** Карта Таро: рамка, номер и знак, перевёрнутая — вверх ногами. */
export function TarotEmblem({
  name,
  reversed,
}: {
  name: string;
  reversed: boolean;
}) {
  const index = Math.max(0, cardOrder.indexOf(name));
  const glyph = cardGlyph[name] ?? "star";
  return (
    <svg
      className={`block-art block-art--tarot${reversed ? " is-reversed" : ""}`}
      viewBox="0 0 100 150"
      aria-hidden="true"
      focusable="false"
    >
      <rect
        x="4"
        y="4"
        width="92"
        height="142"
        rx="10"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <rect
        x="10"
        y="10"
        width="80"
        height="130"
        rx="7"
        fill="none"
        stroke="currentColor"
        strokeWidth="0.7"
        strokeDasharray="3 4"
      />
      <text
        x="50"
        y="26"
        textAnchor="middle"
        fontSize="11"
        letterSpacing="1"
        fill="currentColor"
      >
        {romanNumeral(index)}
      </text>
      {/* Знак карты — крупно по центру, под номером аркана. */}
      <g transform="translate(14 42) scale(2.05)">
        <CardGlyph name={glyph} />
      </g>
    </svg>
  );
}

/** Точки на грани кубика в локальной сетке 0–100. */
const pipLayout: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72],
  ],
  3: [
    [28, 28],
    [50, 50],
    [72, 72],
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ],
  5: [
    [28, 28],
    [72, 28],
    [50, 50],
    [28, 72],
    [72, 72],
  ],
  6: [
    [28, 25],
    [72, 25],
    [28, 50],
    [72, 50],
    [28, 75],
    [72, 75],
  ],
};

/**
 * Кубик в изометрии: три грани, у каждой свои точки.
 * Матрицы «укладывают» плоскую сетку точек на наклонные грани — точки
 * становятся эллипсами, и кубик читается объёмным, а не нарисованным «в лоб».
 * Выпавшее число лежит на верхней грани: при броске кубик переворачивается,
 * и сверху оказывается активная сторона — с неоновой границей.
 */
/** левая (передняя) грань: u → вправо-вниз, v → вниз */
const frontMatrix = "matrix(0.16 0.08 0 0.2 8 14)";
/** верхняя грань: u → вправо-вверх, v → вправо-вниз */
const topMatrix = "matrix(0.16 -0.08 0.16 0.08 8 14)";
/** правая грань */
const sideMatrix = "matrix(0.16 -0.08 0 0.2 24 22)";

/** Ромб верхней грани — контур активной стороны. */
const topPath = "M24 6 40 14 24 22 8 14Z";

export function DieFace({ value }: { value?: number }) {
  const empty = !value;
  // Соседние грани не повторяют выпавшее число — как у настоящего кубика,
  // у которого видно сразу три стороны.
  const frontValue = value ? (value % 6) + 1 : 0;
  const sideValue = value ? ((value + 1) % 6) + 1 : 0;
  const pips = value ? pipLayout[value] ?? [] : [];
  const frontPips = frontValue ? pipLayout[frontValue] ?? [] : [];
  const sidePips = sideValue ? pipLayout[sideValue] ?? [] : [];

  return (
    <svg
      className={`die-face${empty ? " die-face--empty" : ""}`}
      viewBox="0 0 48 48"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id="die-top" x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0" stopColor="currentColor" stopOpacity="1" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0.82" />
        </linearGradient>
        <linearGradient id="die-front" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="currentColor" stopOpacity="0.94" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0.72" />
        </linearGradient>
        <linearGradient id="die-side" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="currentColor" stopOpacity="0.5" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0.34" />
        </linearGradient>
      </defs>

      {empty ? (
        <g
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeDasharray="3.2 3.2"
          strokeLinejoin="round"
        >
          <path d="M24 6 40 14v20L24 42 8 34V14Z" />
          <path d="M8 14l16 8 16-8M24 22v20" />
        </g>
      ) : (
        <>
          {/* тень под кубиком — мягко «ставит» его на плитку */}
          <ellipse cx="24" cy="44.5" rx="14" ry="2.6" fill="currentColor" opacity="0.18" />
          {/* правая грань — в тени */}
          <path d="M40 14v20l-16 8V22Z" fill="url(#die-side)" />
          <g data-face="side" transform={sideMatrix} opacity="0.72">
            {sidePips.map(([x, y], index) => (
              <circle
                key={`side-${x}-${y}-${index}`}
                cx={x}
                cy={y}
                r="8"
                fill="var(--die-pip, #2a1020)"
              />
            ))}
          </g>
          {/* левая грань */}
          <path d="M8 14v20l16 8V22Z" fill="url(#die-front)" />
          <g data-face="front" transform={frontMatrix} opacity="0.92">
            {frontPips.map(([x, y], index) => (
              <circle
                key={`front-${x}-${y}-${index}`}
                cx={x}
                cy={y}
                r="8"
                fill="var(--die-pip, #2a1020)"
              />
            ))}
          </g>
          {/* тонкий контур рёбер, чтобы грани не сливались */}
          <path
            d="M24 6 40 14v20L24 42 8 34V14Z M8 14l16 8 16-8M24 22v20"
            fill="none"
            stroke="currentColor"
            strokeWidth="0.7"
            strokeOpacity="0.45"
            strokeLinejoin="round"
          />
          {/* активная грань: на ней лежит выпавшее число */}
          <path d={topPath} fill="url(#die-top)" />
          <path className="die-neon-fill" d={topPath} />
          <g data-face="top" data-active="true" transform={topMatrix}>
            {pips.map(([x, y], index) => (
              <circle
                key={`top-${x}-${y}-${index}`}
                cx={x}
                cy={y}
                r="8"
                fill="var(--die-pip, #2a1020)"
              />
            ))}
          </g>
          {/* неоновая граница активной грани: бегущий пунктир + пульс */}
          <path className="die-neon-edge" d={topPath} />
        </>
      )}
    </svg>
  );
}
