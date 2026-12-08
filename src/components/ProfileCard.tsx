import { ChevronRight, UserRound } from "lucide-react";
import type { Profile } from "../types";
import { ageAndSign, formatAge } from "../lib/astrology";
import { formatDate } from "../lib/dates";

type Props = { profile: Profile; onOpen: () => void };

export function ProfileCard({ profile, onOpen }: Props) {
  const meta = ageAndSign(profile.birthDate);
  const age = formatAge(meta.age);

  const details = [
    age,
    meta.sign,
    profile.interests.length
      ? `${profile.interests.length} интерес${profile.interests.length === 1 ? "" : profile.interests.length < 5 ? "а" : "ов"}`
      : "",
  ]
    .filter(Boolean)
    .join(" · ");

  const title = profile.birthDate
    ? `Профиль: ${profile.name || "без имени"} · дата рождения ${formatDate(profile.birthDate)}`
    : "Профиль не заполнен: укажите имя и дату рождения";

  return (
    <button
      className="profile-pill"
      onClick={onOpen}
      aria-label="Открыть настройки профиля"
      title={title}
    >
      <div className="avatar" aria-hidden="true">
        {profile.name?.[0]?.toUpperCase() || <UserRound size={16} />}
      </div>
      <div>
        <strong>{profile.name || "Добавить профиль"}</strong>
        <span>
          {details ||
            (profile.birthDate
              ? "Возраст и знак зодиака появятся после сохранения"
              : "Дата рождения и интересы")}
        </span>
      </div>
      <ChevronRight size={17} aria-hidden="true" />
    </button>
  );
}
