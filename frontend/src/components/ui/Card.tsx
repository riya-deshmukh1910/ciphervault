import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/utils/cn";

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  /** "light" = lavender card with dark text (default). "glass" = translucent card on the dark background. */
  variant?: "light" | "glass";
  padded?: boolean;
}

export function Card({ variant = "light", padded = true, className, children, ...rest }: CardProps) {
  return (
    <div
      className={cn(
        variant === "light" ? "card-light" : "glass rounded-2xl text-slate-200 shadow-soft",
        padded && "p-5 sm:p-6",
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  description,
  action,
  icon,
  tone = "light",
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  icon?: ReactNode;
  tone?: "light" | "dark";
}) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div className="flex items-start gap-3">
        {icon && (
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-600/15 text-brand-700">
            {icon}
          </div>
        )}
        <div>
          <h3 className={cn("text-base font-semibold", tone === "light" ? "text-navy-900" : "text-white")}>{title}</h3>
          {description && (
            <p className={cn("mt-0.5 text-sm", tone === "light" ? "text-slate-600" : "text-slate-400")}>
              {description}
            </p>
          )}
        </div>
      </div>
      {action}
    </div>
  );
}
