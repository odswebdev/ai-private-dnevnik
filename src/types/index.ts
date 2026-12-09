export type Profile = {
  name: string;
  birthDate: string;
  interests: string[];
  /** Круглое фото-аватар: data URL (jpeg/webp, 256×256). Пустая строка — иконка. */
  avatar: string;
};
export type Habit = {
  id: string;
  title: string;
  color: string;
  createdAt: string;
};
export type Logs = Record<string, Record<string, boolean>>;
export type Feedback = Record<string, "like" | "dislike">;
export type News = {
  id: string;
  title: string;
  source: string;
  url: string;
  category: string;
  description: string;
  publishedAt: string;
};
export type Store = {
  profile: Profile;
  habits: Habit[];
  logs: Logs;
  feedback: Feedback;
  tarot: Record<string, string>;
  horoscope: Record<string, string>;
  affirmations: Record<string, string>;
  dice: Record<string, number[]>;
};
