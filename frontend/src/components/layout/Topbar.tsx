import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, LogOut, Menu, Search, Settings, User as UserIcon } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useLayoutTheme } from "@/context/LayoutTheme";
import { cn } from "@/utils/cn";

function useClickOutside<T extends HTMLElement>(onOutside: () => void) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onOutside();
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [onOutside]);
  return ref;
}

export function Topbar({ onMenu }: { onMenu: () => void }) {
  const { user, logout } = useAuth();
  const light = useLayoutTheme() === "light";
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const notifRef = useClickOutside<HTMLDivElement>(() => setNotifOpen(false));
  const profileRef = useClickOutside<HTMLDivElement>(() => setProfileOpen(false));

  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    navigate(`/history?q=${encodeURIComponent(query.trim())}`);
  };

  const initial = (user?.username ?? "U").charAt(0).toUpperCase();
  const iconBtn = light ? "text-slate-600 hover:bg-brand-100" : "text-slate-300 hover:bg-white/10";

  return (
    <header
      className={cn(
        "sticky top-0 z-20 flex h-16 items-center gap-3 border-b px-4 backdrop-blur-xl sm:px-6",
        light ? "border-brand-100 bg-white/60" : "border-white/10 bg-navy-900/60",
      )}
    >
      <button onClick={onMenu} aria-label="Open menu" className={cn("rounded-lg p-2 lg:hidden", iconBtn)}>
        <Menu className="h-5 w-5" />
      </button>

      <form onSubmit={onSearch} role="search" className="relative max-w-md flex-1">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search activity history…"
          aria-label="Search activity history"
          className={cn(
            "h-10 w-full rounded-full border pl-10 pr-4 text-sm placeholder:text-slate-400 focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-500/30",
            light ? "border-brand-200 bg-white text-navy-900" : "border-white/10 bg-white/5 text-white",
          )}
        />
      </form>

      <div className="ml-auto flex items-center gap-1.5">
        <div ref={notifRef} className="relative">
          <button
            onClick={() => {
              setNotifOpen((o) => !o);
              setProfileOpen(false);
            }}
            aria-label="Notifications"
            className={cn("rounded-xl p-2.5", iconBtn)}
          >
            <Bell className="h-5 w-5" />
          </button>
          {notifOpen && (
            <div className="absolute right-0 mt-2 w-72 rounded-2xl border border-white/10 bg-navy-800 p-4 shadow-soft">
              <p className="text-sm font-semibold text-white">Notifications</p>
              <p className="mt-2 text-sm text-slate-400">You're all caught up. Security alerts will appear here.</p>
            </div>
          )}
        </div>

        <div ref={profileRef} className="relative">
          <button
            onClick={() => {
              setProfileOpen((o) => !o);
              setNotifOpen(false);
            }}
            aria-label="User menu"
            className={cn("flex items-center gap-2 rounded-full p-1 sm:pr-3", iconBtn)}
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-indigo-600 text-sm font-bold text-white">
              {initial}
            </span>
            <span className={cn("hidden max-w-[10rem] truncate text-sm font-medium sm:block", light ? "text-navy-900" : "text-slate-200")}>
              {user?.username}
            </span>
          </button>
          {profileOpen && (
            <div className="absolute right-0 mt-2 w-60 overflow-hidden rounded-2xl border border-white/10 bg-navy-800 shadow-soft">
              <div className="border-b border-white/10 p-4">
                <p className="flex items-center gap-2 truncate text-sm font-semibold text-white">
                  <UserIcon className="h-4 w-4 text-brand-300" />
                  {user?.username}
                </p>
                <p className="mt-0.5 truncate text-xs text-slate-400">{user?.email}</p>
              </div>
              <button
                onClick={() => {
                  setProfileOpen(false);
                  navigate("/settings");
                }}
                className="flex w-full items-center gap-2 px-4 py-2.5 text-sm text-slate-300 hover:bg-white/5"
              >
                <Settings className="h-4 w-4" /> Settings
              </button>
              <button
                onClick={() => {
                  logout();
                  navigate("/login");
                }}
                className="flex w-full items-center gap-2 px-4 py-2.5 text-sm text-rose-300 hover:bg-white/5"
              >
                <LogOut className="h-4 w-4" /> Logout
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
