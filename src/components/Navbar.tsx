"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Briefcase,
  Building2,
  ChevronDown,
  History,
  LogIn,
  LogOut,
  Moon,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  User as UserIcon,
  UserPlus,
} from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";
import type { AdminSessionSummary, SessionUserSummary } from "@/lib/auth";

interface NavbarProps {
  initialUser: SessionUserSummary | null;
  initialAdmin?: AdminSessionSummary | null;
}

export function Navbar({ initialUser, initialAdmin = null }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const [query, setQuery] = useState("");
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [user, setUser] = useState<SessionUserSummary | null>(initialUser);
  const [admin, setAdmin] = useState<AdminSessionSummary | null>(initialAdmin);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Refresh session asynchronously on route changes so login/signup updates immediately
  useEffect(() => {
    let active = true;
    fetch("/api/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            user?: SessionUserSummary | null;
            admin?: AdminSessionSummary | null;
          } | null
        ) => {
          if (active && data) {
            if ("user" in data) setUser(data.user ?? null);
            if ("admin" in data) setAdmin(data.admin ?? null);
          }
        }
      )
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [pathname]);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    setMobileSearchOpen(false);
    if (trimmed) {
      router.push(`/jobs?q=${encodeURIComponent(trimmed)}`);
    } else {
      router.push("/jobs");
    }
  }

  async function handleLogout() {
    setMenuOpen(false);
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    router.refresh();
    if (
      pathname === "/dashboard" ||
      pathname === "/profile" ||
      pathname === "/settings"
    ) {
      router.push("/");
    }
  }

  async function handleAdminLogout() {
    setMenuOpen(false);
    await fetch("/api/admin/auth/logout", { method: "POST" });
    setAdmin(null);
    router.refresh();
    if (pathname.startsWith("/admin")) {
      router.push("/admin/login");
    }
  }

  const isJobsActive = pathname === "/" || pathname.startsWith("/jobs");
  const isCompaniesActive = pathname.startsWith("/companies");
  const isVisionActive = pathname.startsWith("/vision");
  const isAccountActive =
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/profile") ||
    pathname.startsWith("/settings");
  const isLoginActive = pathname === "/login" || pathname === "/signup";

  return (
    <header className="sticky top-0 z-40 border-b border-[#e2e8f0] bg-white">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 sm:gap-3 px-3 sm:px-6">
        <div className="flex items-center gap-2.5 sm:gap-4 min-w-0 flex-1">
          <Link
            href="/"
            className="flex items-center gap-2 shrink-0 group transition-transform duration-150 active:scale-[0.98]"
            aria-label="Insiders247 Home"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#4f46e5] text-white font-extrabold text-sm tracking-tight shadow-xs group-hover:bg-[#4338ca] group-hover:shadow-sm transition-all duration-150">
              247
            </div>
            <div className="hidden xs:flex sm:flex flex-col leading-none">
              <span className="text-[15px] font-bold tracking-tight text-[#0f172a]">
                Insiders<span className="text-[#4f46e5]">247</span>
              </span>
              <span className="text-[10px] font-medium text-[#64748b] hidden sm:block">
                Remote &amp; Freelance Jobs
              </span>
            </div>
          </Link>

          <form
            onSubmit={handleSearchSubmit}
            className="relative hidden md:block w-full max-w-sm"
          >
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748b]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search jobs, companies, skills..."
              className="h-9 w-full rounded-md border border-transparent bg-[#eef2ff] pl-9 pr-3 text-sm text-[#0f172a] placeholder:text-[#64748b] focus:border-[#4f46e5] focus:bg-white focus:outline-none transition-all duration-150"
            />
          </form>
        </div>

        <nav className="flex items-center gap-1 sm:gap-2">
          {/* Mobile search toggle */}
          <button
            type="button"
            onClick={() => setMobileSearchOpen((v) => !v)}
            aria-label="Toggle search"
            className="md:hidden inline-flex h-9 w-9 items-center justify-center rounded-full text-[#475569] hover:bg-[#f8fafc] transition-colors duration-150"
          >
            <Search className="h-4 w-4" />
          </button>

          <Link
            href="/jobs"
            className={`relative flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-md text-xs sm:text-sm font-medium transition-all duration-150 ${
              isJobsActive
                ? "text-[#4f46e5] bg-[#eef2ff] font-semibold"
                : "text-[#475569] hover:text-[#0f172a] hover:bg-[#f8fafc]"
            }`}
          >
            <Briefcase className="h-4 w-4 transition-transform duration-150" />
            <span className="hidden sm:inline">Jobs</span>
          </Link>

          <Link
            href="/companies"
            className={`relative flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-md text-xs sm:text-sm font-medium transition-all duration-150 ${
              isCompaniesActive
                ? "text-[#4f46e5] bg-[#eef2ff] font-semibold"
                : "text-[#475569] hover:text-[#0f172a] hover:bg-[#f8fafc]"
            }`}
          >
            <Building2 className="h-4 w-4 transition-transform duration-150" />
            <span className="hidden sm:inline">Companies</span>
          </Link>

          <Link
            href="/vision"
            className={`relative flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-md text-xs sm:text-sm font-medium transition-all duration-150 ${
              isVisionActive
                ? "text-[#4f46e5] bg-[#eef2ff] font-semibold"
                : "text-[#475569] hover:text-[#0f172a] hover:bg-[#f8fafc]"
            }`}
          >
            <Sparkles className="h-4 w-4 transition-transform duration-150" />
            <span className="hidden sm:inline">AI Vision</span>
          </Link>

          {user ? (
            /* Logged-in Profile Dropdown (Theme & Delete Profile reside inside Settings) */
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                className={`inline-flex items-center gap-2 rounded-full border px-2 sm:px-3 py-1 text-xs sm:text-sm font-semibold transition-all duration-150 active:scale-[0.98] ${
                  isAccountActive || menuOpen
                    ? "border-[#4f46e5] bg-[#eef2ff] text-[#4f46e5]"
                    : "border-[#cbd5e1] bg-white text-[#0f172a] hover:bg-[#f8fafc]"
                }`}
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#4f46e5] text-white text-xs font-bold">
                  {user.name.slice(0, 1).toUpperCase()}
                </span>
                <span className="hidden sm:inline max-w-[110px] truncate">
                  {user.name.split(" ")[0]}
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-[#475569] transition-transform duration-200 ${
                    menuOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {menuOpen && (
                <div className="animate-dropdown-in origin-top-right absolute right-0 mt-2 w-60 rounded-xl border border-[#e2e8f0] bg-white p-2 shadow-xl z-50">
                  <div className="border-b border-[#e2e8f0] px-3 py-2.5">
                    <div className="text-sm font-bold text-[#0f172a] truncate">
                      {user.name}
                    </div>
                    <div className="text-xs text-[#5e5e5e] truncate">
                      {user.email}
                    </div>
                    {user.locationLabel && (
                      <div className="mt-0.5 text-[11px] text-[#4f46e5] truncate">
                        {user.locationLabel}
                      </div>
                    )}
                  </div>

                  <div className="py-1.5 space-y-0.5">
                    <Link
                      href="/profile"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-[#0f172a] hover:bg-[#f8fafc]"
                    >
                      <UserIcon className="h-4 w-4 text-[#4f46e5]" />
                      <span>Profile Details</span>
                    </Link>

                    <Link
                      href="/dashboard"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-[#0f172a] hover:bg-[#f8fafc]"
                    >
                      <History className="h-4 w-4 text-[#5e5e5e]" />
                      <span>Applied Jobs</span>
                    </Link>

                    <Link
                      href="/settings"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-[#0f172a] hover:bg-[#f8fafc]"
                    >
                      <Settings className="h-4 w-4 text-[#5e5e5e]" />
                      <span>Settings</span>
                    </Link>

                    {admin && (
                      <Link
                        href="/admin"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-[#4f46e5] hover:bg-[#eef2ff]"
                      >
                        <ShieldCheck className="h-4 w-4 text-[#4f46e5]" />
                        <span>Admin Portal</span>
                      </Link>
                    )}
                  </div>

                  <div className="border-t border-[#e2e8f0] pt-1.5">
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-[#0f172a] hover:bg-[#f8fafc]"
                    >
                      <LogOut className="h-4 w-4 text-[#5e5e5e]" />
                      <span>Logout</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : admin ? (
            /* Logged-in Admin Session: Show Theme toggle + Admin Profile Dropdown (no Sign In / Join Free) */
            <>
              <button
                type="button"
                onClick={toggleTheme}
                title={
                  theme === "dark"
                    ? "Switch to White Theme"
                    : "Switch to Black Theme"
                }
                aria-label="Toggle White or Black theme"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#e2e8f0] text-[#5e5e5e] hover:bg-[#f8fafc] hover:text-[#0f172a] transition-colors"
              >
                {theme === "dark" ? (
                  <Sun className="h-4 w-4 text-amber-400" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </button>

              <div className="relative" ref={menuRef}>
                <button
                  type="button"
                  onClick={() => setMenuOpen((v) => !v)}
                  className={`inline-flex items-center gap-2 rounded-full border px-2 sm:px-3 py-1 text-xs sm:text-sm font-semibold transition-all duration-150 active:scale-[0.98] ${
                    pathname.startsWith("/admin") || menuOpen
                      ? "border-[#4f46e5] bg-[#eef2ff] text-[#4f46e5]"
                      : "border-[#cbd5e1] bg-white text-[#0f172a] hover:bg-[#f8fafc]"
                  }`}
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#4f46e5] text-white text-xs font-bold">
                    {admin.username.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="hidden sm:inline max-w-[110px] truncate">
                    {admin.username}
                  </span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 text-[#475569] transition-transform duration-200 ${
                      menuOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {menuOpen && (
                  <div className="animate-dropdown-in origin-top-right absolute right-0 mt-2 w-60 rounded-xl border border-[#e2e8f0] bg-white p-2 shadow-xl z-50">
                    <div className="border-b border-[#e2e8f0] px-3 py-2.5">
                      <div className="flex items-center gap-1.5 text-sm font-bold text-[#0f172a] truncate">
                        <span>{admin.username}</span>
                        <span className="rounded-full bg-[#eef2ff] px-2 py-0.5 text-[10px] font-bold text-[#4f46e5]">
                          {admin.isPrimary ? "Primary Admin" : "Admin"}
                        </span>
                      </div>
                      {admin.email && (
                        <div className="text-xs text-[#5e5e5e] truncate mt-0.5">
                          {admin.email}
                        </div>
                      )}
                    </div>

                    <div className="py-1.5 space-y-0.5">
                      <Link
                        href="/admin"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-[#0f172a] hover:bg-[#f8fafc]"
                      >
                        <ShieldCheck className="h-4 w-4 text-[#4f46e5]" />
                        <span>Admin Portal</span>
                      </Link>
                      <Link
                        href="/jobs"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-[#0f172a] hover:bg-[#f8fafc]"
                      >
                        <Briefcase className="h-4 w-4 text-[#5e5e5e]" />
                        <span>Public Job Board</span>
                      </Link>
                    </div>

                    <div className="border-t border-[#e2e8f0] pt-1.5">
                      <button
                        type="button"
                        onClick={handleAdminLogout}
                        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-[#0f172a] hover:bg-[#f8fafc]"
                      >
                        <LogOut className="h-4 w-4 text-[#5e5e5e]" />
                        <span>Sign Out Admin</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            /* Logged-out Visitors: Theme toggle + Sign In + Join Free */
            <>
              <button
                type="button"
                onClick={toggleTheme}
                title={
                  theme === "dark"
                    ? "Switch to White Theme"
                    : "Switch to Black Theme"
                }
                aria-label="Toggle White or Black theme"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#e2e8f0] text-[#5e5e5e] hover:bg-[#f8fafc] hover:text-[#0f172a] transition-colors"
              >
                {theme === "dark" ? (
                  <Sun className="h-4 w-4 text-amber-400" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </button>

              <Link
                href="/login"
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs sm:text-sm font-semibold border transition-all duration-150 active:scale-[0.98] ${
                  isLoginActive
                    ? "bg-[#4f46e5] text-white border-[#4f46e5]"
                    : "bg-white text-[#4f46e5] border-[#4f46e5] hover:bg-[#eef2ff]"
                }`}
              >
                <LogIn className="h-4 w-4" />
                <span>Sign In</span>
              </Link>

              <Link
                href="/signup"
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-semibold bg-[#4f46e5] text-white hover:bg-[#4338ca] transition-all duration-150 active:scale-[0.98]"
              >
                <UserPlus className="h-4 w-4" />
                <span>Join Free</span>
              </Link>
            </>
          )}
        </nav>
      </div>

      {/* Mobile Search Drawer */}
      {mobileSearchOpen && (
        <div className="animate-dropdown-in border-t border-[#e2e8f0] bg-white px-3 py-2.5 md:hidden">
          <form onSubmit={handleSearchSubmit} className="flex gap-2">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search jobs, companies, skills..."
              className="h-9 flex-1 rounded-lg border border-[#cbd5e1] px-3 text-sm"
            />
            <button
              type="submit"
              className="rounded-lg bg-[#4f46e5] px-4 text-xs font-semibold text-white"
            >
              Go
            </button>
          </form>
        </div>
      )}
    </header>
  );
}
