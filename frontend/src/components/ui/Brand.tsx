import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, ChevronRight, ShieldCheck } from "lucide-react";
import { ShieldLogo } from "@/components/illustrations/Illustrations";
import { useLayoutTheme } from "@/context/LayoutTheme";
import { cn } from "@/utils/cn";

export function Logo({ to = "/", stacked = false }: { to?: string; stacked?: boolean }) {
  if (stacked) {
    return (
      <Link to={to} className="flex flex-col items-center text-center" aria-label="CipherVault home">
        <ShieldLogo className="h-16 w-16 drop-shadow-[0_0_18px_rgba(139,92,246,0.7)]" />
        <span className="mt-2 font-display text-2xl font-bold tracking-tight text-white">CipherVault</span>
        <span className="mt-0.5 text-[11px] text-slate-400">Encrypt It. Hide It. Protect It.</span>
      </Link>
    );
  }
  return (
    <Link to={to} className="flex items-center gap-2.5" aria-label="CipherVault home">
      <ShieldLogo className="h-9 w-9 drop-shadow-[0_0_10px_rgba(139,92,246,0.6)]" />
      <span className="font-display text-lg font-bold tracking-tight text-white">CipherVault</span>
    </Link>
  );
}

/** Small white pill shown at the top-right of a page header, e.g. "AES-256". */
export function SecurityPill({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-100 bg-white px-3.5 py-1.5 text-sm font-semibold text-navy-900 shadow-sm">
      <ShieldCheck className="h-4 w-4 text-emerald-500" />
      {children}
    </span>
  );
}

/** Breadcrumb + title block at the top of every feature page. */
export function PageHeader({
  title,
  description,
  icon,
  actions,
  badge,
}: {
  title: string;
  description: string;
  icon?: ReactNode;
  /** Right-aligned controls, e.g. tabs. */
  actions?: ReactNode;
  /** Right-aligned pill, e.g. <SecurityPill>AES-256</SecurityPill>. */
  badge?: ReactNode;
}) {
  const light = useLayoutTheme() === "light";
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mb-6">
      {light && (
        <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-2 text-sm text-slate-500">
          <Link to="/dashboard" className="flex items-center gap-1.5 font-medium hover:text-brand-700">
            <ArrowLeft className="h-4 w-4" /> Dashboard
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="font-semibold text-navy-900">{title}</span>
        </nav>
      )}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          {icon && (
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-600 to-indigo-600 text-white shadow-lg shadow-brand-700/30">
              {icon}
            </div>
          )}
          <div>
            <h1 className={cn("text-2xl font-bold sm:text-3xl", light ? "text-navy-900" : "text-white")}>{title}</h1>
            <p className={cn("mt-1 max-w-2xl text-sm sm:text-base", light ? "text-slate-600" : "text-slate-400")}>{description}</p>
          </div>
        </div>
        {(actions || badge) && (
          <div className="flex items-center gap-3">
            {badge}
            {actions}
          </div>
        )}
      </div>
    </motion.div>
  );
}

const accents = {
  blue: "text-blue-400",
  purple: "text-violet-400",
  sky: "text-sky-400",
  green: "text-emerald-400",
} as const;

/** Glowing statistic tile for the dashboard. `value === null` means the number is unavailable (not zero). */
export function StatCard({
  label,
  value,
  icon,
  loading,
  accent = "blue",
}: {
  label: string;
  value: number | null;
  icon: ReactNode;
  loading?: boolean;
  accent?: keyof typeof accents;
}) {
  return (
    <div className="rounded-2xl border border-sky-300/30 bg-white/[0.06] p-5 text-center shadow-[0_0_32px_-10px_rgba(56,189,248,0.55)] backdrop-blur-xl">
      <span className={cn("mx-auto flex h-10 w-10 items-center justify-center [&>svg]:h-8 [&>svg]:w-8", accents[accent])}>{icon}</span>
      <p className={cn("mt-2 font-display text-3xl font-bold text-white", loading && "animate-pulse text-slate-600")}>
        {loading ? "···" : value === null ? "—" : value.toLocaleString()}
      </p>
      <p className="mt-0.5 text-sm text-slate-300">{label}</p>
    </div>
  );
}
