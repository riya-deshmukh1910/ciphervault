import { NavLink, useNavigate } from "react-router-dom";
import { LogOut, X } from "lucide-react";
import { Logo } from "@/components/ui/Brand";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/utils/cn";
import { NAV_ITEMS } from "./navigation";

export function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const initial = (user?.username ?? "U").charAt(0).toUpperCase();

  return (
    <>
      {/* Mobile backdrop */}
      <div
        onClick={onClose}
        aria-hidden
        className={cn(
          "fixed inset-0 z-30 bg-navy-950/70 backdrop-blur-sm transition-opacity lg:hidden",
          open ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      />
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-white/10 bg-gradient-to-b from-navy-800 via-navy-900 to-navy-950 p-4 transition-transform duration-300",
          "lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
        aria-label="Main navigation"
      >
        <button onClick={onClose} aria-label="Close menu" className="absolute right-3 top-3 rounded-lg p-2 text-slate-400 hover:bg-white/10 lg:hidden">
          <X className="h-5 w-5" />
        </button>

        <div className="px-2 pb-6 pt-4">
          <Logo to="/dashboard" stacked />
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto scroll-thin">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={onClose}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition",
                  isActive
                    ? "bg-gradient-to-r from-brand-600 to-indigo-600 text-white shadow-lg shadow-brand-700/40"
                    : "text-slate-300 hover:bg-white/5 hover:text-white",
                )
              }
            >
              <Icon className="h-[18px] w-[18px]" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="mt-4 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-indigo-600 text-sm font-bold text-white">
            {initial}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">{user?.username}</p>
            <p className="truncate text-xs text-slate-400">{user?.email}</p>
          </div>
          <button
            onClick={() => {
              logout();
              navigate("/login");
            }}
            aria-label="Logout"
            title="Logout"
            className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-rose-300"
          >
            <LogOut className="h-[18px] w-[18px]" />
          </button>
        </div>
      </aside>
    </>
  );
}
