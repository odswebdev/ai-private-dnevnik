import type { ReactNode } from "react";

type CardProps = {
  children: ReactNode;
  className?: string;
  id?: string;
  title?: ReactNode;
  eyebrow?: string;
  icon?: ReactNode;
  actions?: ReactNode;
};

export function Card({
  children,
  className = "",
  id,
  title,
  eyebrow,
  icon,
  actions,
}: CardProps) {
  const titleId = id ? `${id}-title` : undefined;
  return (
    <article
      id={id}
      className={`card ${className}`.trim()}
      aria-labelledby={title ? titleId : undefined}
    >
      {(title || eyebrow || icon || actions) && (
        <div className="card-heading">
          <div>
            {eyebrow && <p className="eyebrow">{eyebrow}</p>}
            {title && <h2 id={titleId}>{title}</h2>}
          </div>
          {actions && icon ? (
            <div className="card-tools">
              {icon}
              {actions}
            </div>
          ) : (
            actions || icon
          )}
        </div>
      )}
      {children}
    </article>
  );
}
