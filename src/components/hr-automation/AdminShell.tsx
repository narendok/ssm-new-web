import React, { useEffect, useRef, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  Briefcase,
  Users,
  FileSignature,
  Award,
  Mail,
  Activity,
  ExternalLink,
  ArrowLeft,
  Moon,
  Sun,
} from "lucide-react";

const ADMIN_NAV_ITEMS = [
  { to: "/admin/jobs", label: "Vacancies", icon: Briefcase },
  { to: "/admin/applications", label: "Applications", icon: Users },
  { to: "/admin/offer-letters", label: "Offer Letters", icon: FileSignature },
  { to: "/admin/certificates", label: "Certificates", icon: Award },
  { to: "/admin/emails", label: "SMTP & Emails", icon: Mail },
  { to: "/admin/activity", label: "Activity Log", icon: Activity },
] as const;

export interface AdminShellProps {
  title: string;
  subtitle: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

export const AdminShell: React.FC<AdminShellProps> = ({
  title,
  subtitle,
  actions,
  children,
}) => {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [darkMode, setDarkMode] = useState(false);
  const themeInitialized = useRef(false);

  useEffect(() => {
    if (!themeInitialized.current) {
      themeInitialized.current = true;
      const savedTheme = window.localStorage.getItem("XYZ Pvt Ltd-scms-theme");
      const resolvedTheme = savedTheme !== "light";
      setDarkMode(resolvedTheme);
      document.documentElement.classList.toggle("dark", resolvedTheme);
      return;
    }
    document.documentElement.classList.toggle("dark", darkMode);
    window.localStorage.setItem("XYZ Pvt Ltd-scms-theme", darkMode ? "dark" : "light");
  }, [darkMode]);

  return (
    <div className={`${darkMode ? "dark" : ""} min-h-screen bg-background text-foreground`}>
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <a
              href="/?workspace=hr_admin"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              HR Management
            </a>
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-md border border-primary/20 bg-primary/10 px-2 py-0.5 text-[10px] font-semibold tracking-[0.12em] text-primary">
                  HR MANAGEMENT
                </span>
                <h1 className="text-base font-semibold text-foreground sm:text-lg">{title}</h1>
              </div>
              <p className="text-xs text-muted-foreground">{subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {actions}
            <button
              type="button"
              onClick={() => setDarkMode((value) => !value)}
              aria-label={`Switch to ${darkMode ? "light" : "dark"} mode`}
              title={`Switch to ${darkMode ? "light" : "dark"} mode`}
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-border bg-card text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <Link
              to="/careers"
              target="_blank"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              Public Careers
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        <nav aria-label="HR automation sections" className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 pb-2 sm:px-6">
          {ADMIN_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? "bg-primary/10 text-primary ring-1 ring-primary/25"
                    : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6 sm:py-6">{children}</main>
    </div>
  );
};
