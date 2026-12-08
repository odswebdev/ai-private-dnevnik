import type { Feedback, News, Profile } from "../types";

/**
 * Ключевые слова для каждого интереса. Сопоставление идёт по заголовку,
 * описанию и категории: короткой категории из классификатора недостаточно,
 * иначе смена интересов почти никогда не меняла подборку.
 */
export const interestKeywords: Record<string, RegExp> = {
  Технологии:
    /техно|технолог|интернет|гаджет|смартфон|приложен|нейросет|искусственн\w* интеллект|робот|цифров|айти|it-|компьютер|программ|электрон|чип|xiaomi|samsung|huawei|iphone|android|apple|openai|chatgpt|геймер|видеоигр/,
  Культура:
    /культур|театр|выставк|музе|литератур|книг|поэт|архитектур|искусств|библиотек|фотограф/,
  Наука:
    /наук|исследован|косм|учён|учен|экспедиц|археолог|лаборатор|физик|биолог|астроном|телескоп|спутник/,
  Спорт:
    /спорт|матч|чемпион|кубок|олимпиад|футбол|хокке|теннис|баскетбол|бокс|лига|тренер|сборн|гол(?![а-яё])|пловц|турнир|соревнован|медал|фигурист|биатлон|лыж|зенит|спартак|цска|динамо/,
  Путешествия:
    /туризм|путешеств|курорт|рейс|авиакомпани|отел|гостиниц|виз[аыу](?![а-яё])|маршрут|поездк/,
  Кино: /кино|фильм|сериал|премьер|режисс|актёр|актер|оскар|прокат/,
  Музыка:
    /музык|концерт|альбом|певиц|певец|сингл|оркестр|фестивал[ья](?![а-яё])/,
  Бизнес:
    /бизнес|экономик|рубл|доллар|евро(?![а-яё])|компани|рынок|банк|акци|инвест|курс|санкц|налог|доход|бирж|нефт|инфляц/,
};

function normalize(value: string): string {
  return value.toLocaleLowerCase("ru-RU");
}

/**
 * Возвращает интерес, который совпал с материалом, или undefined.
 * Сначала проверяются ключевые слова, затем — прямое вхождение названия
 * интереса в текст (на случай своих формулировок).
 */
export function matchInterest(
  article: News,
  interests: readonly string[],
): string | undefined {
  // Только заголовок и собственное описание материала. Категорию не берём:
  // она выводится из этого же текста и лишь добавляет шума.
  const text = normalize(`${article.title} ${article.description}`);
  return interests.find((interest) => {
    const keywords = interestKeywords[interest];
    if (keywords) return keywords.test(text);
    const plain = normalize(interest).trim();
    return plain.length > 1 && text.includes(plain);
  });
}

export function rankNews(
  article: News,
  profile: Profile,
  feedback: Feedback,
  now = Date.now(),
) {
  const interests = Array.isArray(profile.interests) ? profile.interests : [];
  const matchedInterest = matchInterest(article, interests);
  const published = Date.parse(article.publishedAt);
  const hours = Number.isFinite(published)
    ? Math.max(0, (now - published) / 36e5)
    : Number.POSITIVE_INFINITY;
  const freshness = Math.max(0, 3 - hours / 48);
  const reaction =
    feedback[article.id] === "like"
      ? 4
      : feedback[article.id] === "dislike"
        ? -6
        : 0;
  return {
    score: (matchedInterest ? 6 : 0) + freshness + reaction,
    matchedInterest,
    freshness,
    reaction,
    hours,
  };
}

export function sortNews(
  news: News[],
  profile: Profile,
  feedback: Feedback,
  now = Date.now(),
) {
  return news
    .map((article, index) => ({
      article,
      index,
      score: rankNews(article, profile, feedback, now).score,
    }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map(({ article }) => article);
}

/** Сколько материалов в наборе совпадает с интересами профиля. */
export function countMatches(news: News[], interests: readonly string[]) {
  return news.filter((article) => matchInterest(article, interests)).length;
}
