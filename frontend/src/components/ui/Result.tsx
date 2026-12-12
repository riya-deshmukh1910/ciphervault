import type { ReactNode } from "react";
import { AlertTriangle, Check, ShieldCheck } from "lucide-react";
import { cn } from "@/utils/cn";

type PanelState = "idle" | "success" | "warning";

/** Tinted result card (green on success, amber for warnings, dashed when empty). */
export function ResultPanel({ state, children, className }: { state: PanelState; children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "rounded-2xl border p-5 sm:p-6",
        state === "success" && "border-emerald-200 bg-emerald-50/80 shadow-[0_12px_32px_-18px_rgba(5,150,105,0.5)]",
        state === "warning" && "border-amber-200 bg-amber-50/80 shadow-[0_12px_32px_-18px_rgba(217,119,6,0.5)]",
        state === "idle" && "border-dashed border-brand-300 bg-white/60",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Big check mark with a title — the header of a success panel. */
export function ResultHeader({ title, tone = "success" }: { title: string; tone?: "success" | "warning" }) {
  return (
    <div className="flex flex-col items-center text-center">
      <span
        className={cn(
          "flex h-14 w-14 items-center justify-center rounded-full text-white shadow-lg",
          tone === "success" ? "bg-emerald-500 shadow-emerald-500/40" : "bg-amber-500 shadow-amber-500/40",
        )}
      >
        {tone === "success" ? <Check className="h-8 w-8" strokeWidth={3} /> : <AlertTriangle className="h-7 w-7" />}
      </span>
      <h3 className="mt-3 text-lg font-bold text-navy-900">{title}</h3>
    </div>
  );
}

/** Empty-state content for a ResultPanel. */
export function ResultIdle({ icon, title, text }: { icon?: ReactNode; title: string; text?: string }) {
  return (
    <div className="flex min-h-[220px] flex-col items-center justify-center text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-100 text-brand-500">
        {icon ?? <ShieldCheck className="h-7 w-7" />}
      </span>
      <p className="mt-3 font-semibold text-navy-900">{title}</p>
      {text && <p className="mt-1 max-w-xs text-sm text-slate-500">{text}</p>}
    </div>
  );
}

/** Green info strip shown at the bottom of a success panel. */
export function InfoStrip({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center gap-3 rounded-xl bg-emerald-100/80 p-3 text-sm text-emerald-900">
      <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-600" />
      <p>{children}</p>
    </div>
  );
}
