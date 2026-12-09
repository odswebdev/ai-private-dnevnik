import { ChevronRight, Plus, Sparkles } from "lucide-react";
import type { Profile } from "../types";
import { ageAndSign, formatAge } from "../lib/astrology";
import { formatDate } from "../lib/dates";

type Props = { profile: Profile; onOpen: () => void };

export function ProfileCard({ profile, onOpen }: Props) {
  const meta = ageAndSign(profile.birthDate);
  const age = formatAge(meta.age);
  const filled = Boolean(profile.name || profile.birthDate);
  const initial = profile.name?.trim()?.[0]?.toUpperCase();

  const details = [
    age,
    meta.sign,
    profile.interests.length
      ? `${profile.interests.length} интерес${profile.interests.length === 1 ? "" : profile.interests.length < 5 ? "а" : "ов"}`
      : "",
  ]
    .filter(Boolean)
    .join(" · ");

  const secondLine = filled
    ? details ||
      (profile.birthDate
        ? "Возраст и знак зодиака появятся после сохранения"
        : "Добавьте дату рождения")
    : "Дата рождения и интересы";

  const title = profile.birthDate
    ? `Профиль: ${profile.name || "без имени"} · дата рождения ${formatDate(profile.birthDate)}`
    : "Профиль не заполнен: укажите имя и дату рождения";

  return (
    <button
      className={`profile-pill${filled ? "" : " profile-pill--empty"}`}
      onClick={onOpen}
      title={title}
    >
      <div className="avatar" aria-hidden="true">
        {initial ?? (filled ? <Sparkles size={17} /> : <Plus size={18} />)}
      </div>
      <div className="profile-text">
        <strong>{profile.name || "Добавить профиль"}</strong>
        <span>{secondLine}</span>
      </div>
      <ChevronRight className="profile-chevron" size={17} aria-hidden="true" />
      {/*
        Название кнопки = видимый текст + подсказка действия: aria-label,
        не содержащий видимый текст, нарушает WCAG 2.5.3 (label in name).
      */}
      <span className="sr-only">
        {filled ? "Открыть настройки профиля" : "Добавить профиль"}
      </span>
    </button>
  );
}
