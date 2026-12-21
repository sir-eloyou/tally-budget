import "@fontsource-variable/manrope";
import "@fontsource-variable/fraunces";
import "@fontsource-variable/fraunces/wght-italic.css";
import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { GitBranch, Heart, Mail, Plus, ReceiptText } from "lucide-react";
import { SignOutButton } from "@/components/SignOutButton";
import { getCurrentUser } from "@/lib/auth";
import { canManageTeam, canViewFinancials } from "@/lib/permissions";
import { ROLE_LABELS } from "@/lib/types";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Protect Church Funds — ward activity budgets with receipts",
    template: "%s · Protect Church Funds",
  },
  description:
    "Plan a Latter-day Saint ward or auxiliary activity, set a budget, and record every expense with its receipt attached. No receipt, no expense.",
};

export const viewport: Viewport = {
  themeColor: "#f3efe5",
};

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return `${parts[0][0]}${parts.length > 1 ? parts[parts.length - 1][0] : ""}`.toUpperCase();
}

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const user = await getCurrentUser();
  const roleLabel = user
    ? `${ROLE_LABELS[user.role]}${user.organization ? ` · ${user.organization}` : ""}`
    : "";

  return (
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning>
      <body>
        <header className="site-header">
          <div className="container header-inner">
            <Link
              href={user ? "/" : "/login"}
              className="brand"
              aria-label="Protect Church Funds home"
            >
              <span className="brand-mark" aria-hidden="true">
                <ReceiptText size={20} strokeWidth={2.4} />
              </span>
              <span className="brand-name">Protect Church Funds</span>
              <span className="brand-tag">ward activity budgets</span>
            </Link>

            {user ? (
              <>
                <nav className="site-nav" aria-label="Main navigation">
                  <Link href="/" className="nav-link">
                    Activities
                  </Link>
                  {canViewFinancials(user) ? (
                    <Link href="/budget" className="nav-link">
                      Budget
                    </Link>
                  ) : null}
                  {canManageTeam(user) ? (
                    <Link href="/team" className="nav-link">
                      Team
                    </Link>
                  ) : null}
                  {user.role !== "member" ? (
                    <Link
                      href="/activities/new"
                      className="button button-primary button-small"
                    >
                      <Plus size={16} strokeWidth={2.6} aria-hidden="true" />
                      New activity
                    </Link>
                  ) : null}
                </nav>
                <div className="header-account">
                  <span className="user-chip">
                    <span className="user-chip-avatar" aria-hidden="true">
                      {initials(user.name)}
                    </span>
                    <span className="user-chip-copy">
                      <strong>{user.name}</strong>
                      <span>{roleLabel}</span>
                    </span>
                  </span>
                  <SignOutButton />
                </div>
              </>
            ) : null}
          </div>
        </header>

        <main className="site-main">{children}</main>

        <footer className="site-footer">
          <div className="container footer-inner">
            <div className="footer-lead">
              <Link href={user ? "/" : "/login"} className="footer-brand-link">
                <span className="footer-mark" aria-hidden="true">
                  <ReceiptText size={18} strokeWidth={2.4} />
                </span>
                <span className="footer-brand">Protect Church Funds</span>
              </Link>
              <p className="footer-tagline">
                Ward activity budgets, with a receipt for every expense.
              </p>
              <p className="footer-vibe">
                <Heart size={13} strokeWidth={2.6} aria-hidden="true" />
                Vibe coded by Angelo Caringal
              </p>
            </div>

            <nav className="footer-links" aria-label="Contact and source">
              <a
                className="footer-link"
                href="mailto:angelobcaringal@gmail.com"
              >
                <Mail size={16} strokeWidth={2.2} aria-hidden="true" />
                <span>angelobcaringal@gmail.com</span>
              </a>
              <a
                className="footer-link"
                href="https://github.com/sir-eloyou/tally-budget"
                target="_blank"
                rel="noreferrer noopener"
              >
                <GitBranch size={16} strokeWidth={2.2} aria-hidden="true" />
                <span>sir-eloyou/tally-budget</span>
              </a>
            </nav>

            <div className="footer-meta">
              <span className="footer-copyright">
                © {new Date().getFullYear()} Angelo Caringal. All rights
                reserved.
              </span>
              <span className="footer-note">
                Not an official publication of The Church of Jesus Christ of
                Latter-day Saints.
              </span>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
