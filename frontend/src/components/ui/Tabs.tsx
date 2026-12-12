import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { cn } from "@/utils/cn";
import { useLayoutTheme } from "@/context/LayoutTheme";

export interface TabItem<T extends string> {
  id: T;
  label: string;
  icon?: ReactNode;
}

/** Segmented tab switcher. Adapts to the light or dark page automatically. */
export function Tabs<T extends string>({
  tabs,
  active,
  onChange,
  groupId,
  fullWidth = false,
}: {
  tabs: TabItem<T>[];
  active: T;
  onChange: (id: T) => void;
  /** Unique per page so the animated highlight does not jump between tab groups. */
  groupId: string;
  fullWidth?: boolean;
}) {
  const light = useLayoutTheme() === "light";
  return (
    <div
      role="tablist"
      className={cn(
        "rounded-xl p-1",
        fullWidth ? "grid w-full" : "inline-flex",
        light ? "border border-brand-100 bg-white shadow-sm" : "glass rounded-2xl",
      )}
      style={fullWidth ? { gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` } : undefined}
    >
      {tabs.map((t) => {
        const isActive = t.id === active;
        return (
          <button
            key={t.id}
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(t.id)}
            className={cn(
              "relative flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors",
              isActive ? "text-white" : light ? "text-slate-600 hover:text-brand-700" : "text-slate-400 hover:text-white",
            )}
          >
            {isActive && (
              <motion.span
                layoutId={`tab-${groupId}`}
                className="absolute inset-0 rounded-lg bg-gradient-to-r from-brand-600 to-indigo-600 shadow-md shadow-brand-700/30"
                transition={{ type: "spring", stiffness: 400, damping: 32 }}
              />
            )}
            <span className="relative z-10 flex items-center gap-2">
              {t.icon}
              {t.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
