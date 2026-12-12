import type { ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Info, Loader2, XCircle } from "lucide-react";
import { cn } from "@/utils/cn";

type AlertTone = "info" | "success" | "warning" | "error";

const alertStyles: Record<AlertTone, { box: string; icon: ReactNode }> = {
  info: { box: "border-brand-300 bg-brand-50 text-brand-900", icon: <Info className="h-4 w-4 text-brand-600" /> },
  success: { box: "border-emerald-300 bg-emerald-50 text-emerald-900", icon: <CheckCircle2 className="h-4 w-4 text-emerald-600" /> },
  warning: { box: "border-amber-300 bg-amber-50 text-amber-900", icon: <AlertTriangle className="h-4 w-4 text-amber-600" /> },
  error: { box: "border-rose-300 bg-rose-50 text-rose-900", icon: <XCircle className="h-4 w-4 text-rose-600" /> },
};

/** Inline message box (designed for use on light cards). */
export function Alert({ tone = "info", title, children, className }: { tone?: AlertTone; title?: string; children?: ReactNode; className?: string }) {
  const s = alertStyles[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} className={cn("flex gap-3 rounded-xl border p-3.5 text-sm", s.box, className)}>
      <span className="mt-0.5 shrink-0">{s.icon}</span>
      <div className="min-w-0">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cn(title && "mt-0.5", "break-words")}>{children}</div>}
      </div>
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn("h-5 w-5 animate-spin text-brand-500", className)} />;
}

export function ProgressBar({ value, tone = "brand", label }: { value: number; tone?: "brand" | "danger"; label?: string }) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div>
      {label && <p className="mb-1 text-xs font-medium text-slate-600">{label}</p>}
      <div
        className="h-2.5 w-full overflow-hidden rounded-full bg-brand-200/70"
        role="progressbar"
        aria-valuenow={Math.round(pct)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={cn(
            "h-full rounded-full transition-all duration-500",
            tone === "danger" ? "bg-rose-500" : "bg-gradient-to-r from-brand-500 to-indigo-500",
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function Badge({
  tone = "neutral",
  children,
}: {
  tone?: "neutral" | "success" | "danger" | "warning" | "brand";
  children: ReactNode;
}) {
  const tones = {
    neutral: "bg-slate-200 text-slate-700",
    success: "bg-emerald-100 text-emerald-800",
    danger: "bg-rose-100 text-rose-800",
    warning: "bg-amber-100 text-amber-800",
    brand: "bg-brand-100 text-brand-800",
  } as const;
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium", tones[tone])}>
      {children}
    </span>
  );
}

export function EmptyState({ icon, title, description, action }: { icon: ReactNode; title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-brand-300 px-6 py-10 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-brand-600/10 text-brand-600">{icon}</div>
      <p className="font-semibold text-navy-900">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-slate-600">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
