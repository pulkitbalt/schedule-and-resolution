import { useEffect, useRef } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { commonCopy } from "../constants/copy";
import { getUserTimeZone } from "../utils/time";

export function AppShell() {
  const { pathname } = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  const timeZone = getUserTimeZone();

  useEffect(() => {
    mainRef.current?.focus();
  }, [pathname]);

  return (
    <div className="min-h-screen bg-paper text-ink">
      <header className="border-b border-ink/10 bg-ink text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-4 py-4 sm:px-6 lg:px-8">
          <NavLink to="/schedules" className="flex items-center gap-3 font-serif text-xl font-bold tracking-tight">
            <span aria-hidden="true" className="grid size-9 place-items-center rounded-full bg-lime text-sm text-ink">OC</span>
            On Clock
          </NavLink>
          <nav aria-label="Main navigation" className="flex rounded-lg bg-white/10 p-1 text-sm font-semibold">
            <NavLink
              to="/schedules"
              className={({ isActive }) => `rounded-md px-3 py-2 transition ${isActive ? "bg-white text-ink" : "text-white/75 hover:text-white"}`}
            >
              Schedules
            </NavLink>
            <NavLink
              to="/reports"
              className={({ isActive }) => `rounded-md px-3 py-2 transition ${isActive ? "bg-white text-ink" : "text-white/75 hover:text-white"}`}
            >
              Reports
            </NavLink>
          </nav>
        </div>
      </header>
      <main ref={mainRef} tabIndex={-1} className="mx-auto max-w-7xl px-4 py-8 outline-none sm:px-6 lg:px-8 lg:py-12">
        <Outlet />
      </main>
      <footer className="mx-auto max-w-7xl px-4 pb-8 text-xs text-ink/50 sm:px-6 lg:px-8">
        {commonCopy.timeZoneNotice(timeZone)}
      </footer>
    </div>
  );
}
