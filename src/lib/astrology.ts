export function ageAndSign(value: string, now = new Date()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return { age: null, sign: "" };
  const [inputYear, inputMonth, inputDay] = value.split("-").map(Number);
  const birth = new Date(inputYear, inputMonth - 1, inputDay, 12);
  if (
    !Number.isFinite(birth.getTime()) ||
    birth.getFullYear() !== inputYear ||
    birth.getMonth() !== inputMonth - 1 ||
    birth.getDate() !== inputDay ||
    new Date(inputYear, inputMonth - 1, inputDay) >
      new Date(now.getFullYear(), now.getMonth(), now.getDate())
  )
    return { age: null, sign: "" };
  const year = birth.getFullYear(),
    month = birth.getMonth(),
    day = birth.getDate();
  let age = now.getFullYear() - year;
  if (now < new Date(now.getFullYear(), month, day)) age--;
  const signs = [
    ["Козерог", 1222, 119],
    ["Водолей", 120, 218],
    ["Рыбы", 219, 320],
    ["Овен", 321, 419],
    ["Телец", 420, 520],
    ["Близнецы", 521, 620],
    ["Рак", 621, 722],
    ["Лев", 723, 822],
    ["Дева", 823, 922],
    ["Весы", 923, 1022],
    ["Скорпион", 1023, 1121],
    ["Стрелец", 1122, 1221],
  ] as const;
  const dateCode = (month + 1) * 100 + day;
  const sign =
    signs.find(([, start, end]) =>
      start <= end
        ? dateCode >= start && dateCode <= end
        : dateCode >= start || dateCode <= end,
    )?.[0] || "Козерог";
  return { age, sign };
}

/**
 * Склонение возраста: 21 год, 22 года, 25 лет.
 * Возвращает пустую строку, если возраст неизвестен.
 */
export function formatAge(age: number | null | undefined): string {
  if (typeof age !== "number" || !Number.isFinite(age) || age < 0) return "";
  const lastTwo = age % 100;
  const last = age % 10;
  const noun =
    lastTwo >= 11 && lastTwo <= 14
      ? "лет"
      : last === 1
        ? "год"
        : last >= 2 && last <= 4
          ? "года"
          : "лет";
  return `${age} ${noun}`;
}
