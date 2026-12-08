import type { Feedback, News, Profile } from "../types";

export function rankNews(
  article: News,
  profile: Profile,
  feedback: Feedback,
  now = Date.now(),
) {
  const category =
    typeof article.category === "string"
      ? article.category.toLocaleLowerCase()
      : "";
  const matchedInterest = (
    Array.isArray(profile.interests) ? profile.interests : []
  )
    .filter((interest): interest is string => typeof interest === "string")
    .find((interest) => category.includes(interest.toLocaleLowerCase()));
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
