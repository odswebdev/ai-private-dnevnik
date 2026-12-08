/**
 * Короткая вспышка конфетти, когда все привычки дня отмечены.
 * Чисто декоративная, поэтому aria-hidden и отключается при
 * prefers-reduced-motion средствами CSS.
 */
const COLORS = ["#c7ff43", "#72e5ff", "#c19bff", "#ff9b79", "#f4d35e"];
const PIECES = 26;

export function Celebration() {
  return (
    <div className="celebration" aria-hidden="true">
      {Array.from({ length: PIECES }, (_, index) => {
        const left = (index * 97) % 100;
        const delay = ((index * 37) % 40) / 100;
        const duration = 0.9 + ((index * 13) % 60) / 100;
        const color = COLORS[index % COLORS.length];
        return (
          <span
            key={index}
            className="confetti"
            style={{
              left: `${left}%`,
              animationDelay: `${delay}s`,
              animationDuration: `${duration}s`,
              background: color,
            }}
          />
        );
      })}
    </div>
  );
}
