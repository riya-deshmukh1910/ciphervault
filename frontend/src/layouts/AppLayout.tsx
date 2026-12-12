import { useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { FlaskConical } from "lucide-react";
import { Sidebar } from "@/components/layout/Sidebar";
import { Topbar } from "@/components/layout/Topbar";
import { LeafDecor } from "@/components/illustrations/Illustrations";
import { useAuth } from "@/context/AuthContext";
import { LayoutThemeProvider, type LayoutThemeName } from "@/context/LayoutTheme";
import { cn } from "@/utils/cn";

/**
 * Shell for all authenticated pages: dark sidebar + top bar + animated page area.
 * The dashboard has a dark page; every other page has a light lavender page.
 */
export default function AppLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { isPreview } = useAuth();
  const location = useLocation();
  const theme: LayoutThemeName = location.pathname === "/dashboard" ? "dark" : "light";
  const light = theme === "light";

  return (
    <LayoutThemeProvider value={theme}>
      <div className={cn("min-h-screen", light && "page-light text-navy-900")} style={light ? { colorScheme: "light" } : undefined}>
        <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} />
        <div className="relative lg:pl-72">
          {light && <LeafDecor className="pointer-events-none absolute right-0 top-16 h-48 w-60 sm:h-56 sm:w-72" />}
          <Topbar onMenu={() => setMenuOpen(true)} />
          {isPreview && (
            <div
              className={cn(
                "relative z-10 flex items-center gap-2 border-b px-4 py-2 text-xs sm:px-6",
                light ? "border-amber-200 bg-amber-100 text-amber-900" : "border-amber-400/30 bg-amber-400/10 text-amber-200",
              )}
            >
              <FlaskConical className="h-4 w-4 shrink-0" />
              UI preview mode — the backend isn't connected yet, so actions will show an error and statistics appear as "—". This banner disappears once you sign in with a real account.
            </div>
          )}
          <main className="relative z-10 mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
            <AnimatePresence mode="wait">
              <motion.div
                key={location.pathname}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                <Outlet />
              </motion.div>
            </AnimatePresence>
          </main>
        </div>
      </div>
    </LayoutThemeProvider>
  );
}
