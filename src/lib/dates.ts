export function iso(date: Date) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function isValidIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00`);
  const [year, month, day] = value.split("-").map(Number);
  return (
    Number.isFinite(date.getTime()) &&
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

export function formatDate(value: string) {
  if (!isValidIsoDate(value)) return "Дата не выбрана";
  const date = new Date(`${value}T12:00:00`);
  if (!Number.isFinite(date.getTime())) return "Дата не выбрана";
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

export function monthDays(view: Date) {
  const start = new Date(view.getFullYear(), view.getMonth(), 1);
  const end = new Date(view.getFullYear(), view.getMonth() + 1, 0);
  const offset = (start.getDay() + 6) % 7;
  return [
    ...Array(offset).fill(null),
    ...Array.from(
      { length: end.getDate() },
      (_, i) => new Date(view.getFullYear(), view.getMonth(), i + 1),
    ),
  ];
}

export function daysAgo(value: string, amount: number, now = new Date()) {
  if (!isValidIsoDate(value) || !Number.isFinite(amount) || amount < 1)
    return false;
  const date = new Date(`${value}T12:00:00`);
  const cutoff = new Date(now);
  cutoff.setHours(0, 0, 0, 0);
  cutoff.setDate(cutoff.getDate() - amount + 1);
  const end = new Date(now);
  end.setHours(23, 59, 59, 999);
  return date >= cutoff && date <= end;
}
