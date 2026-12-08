import type { ReactNode } from "react";

type CardProps = {
  children: ReactNode;
  className?: string;
  id?: string;
  title?: ReactNode;
  eyebrow?: string;
  icon?: ReactNode;
  actions?: ReactNode;
  /** "inline" — иконка стоит рядом с заголовком, "end" — справа в шапке. */
  iconPosition?: "inline" | "end";
};

export function Card({
  children,
  className = "",
  id,
  title,
  eyebrow,
  icon,
  actions,
  iconPosition = "inline",
}: CardProps) {
  const titleId = id ? `${id}-title` : undefined;
  const inlineIcon = iconPosition === "inline" && icon;
  const endIcon = iconPosition === "end" && icon;

  return (
    <article
      id={id}
      className={`card ${className}`.trim()}
      aria-labelledby={title ? titleId : undefined}
    >
      {(title || eyebrow || icon || actions) && (
        <div className="card-heading">
          <div className="card-title-group">
            <div>
              {eyebrow && <p className="eyebrow">{eyebrow}</p>}
              <div className="card-title-line">
                {inlineIcon}
                {title && <h2 id={titleId}>{title}</h2>}
              </div>
            </div>
          </div>
          {(endIcon || actions) && (
            <div className="card-tools">
              {endIcon}
              {actions}
            </div>
          )}
        </div>
      )}
      {children}
    </article>
  );
}
