import type { ReactNode } from "react";

type EmptyStateProps = {
  title?: string;
  children: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
};

export function EmptyState({
  title,
  children,
  icon,
  action,
  className = "",
}: EmptyStateProps) {
  return (
    <div className={`empty-state ${className}`.trim()}>
      {icon && <div className="empty-state-icon">{icon}</div>}
      {title && <strong>{title}</strong>}
      <span>{children}</span>
      {action}
    </div>
  );
}
