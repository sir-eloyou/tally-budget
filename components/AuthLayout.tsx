import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

interface AuthLayoutProps {
  eyebrow: string;
  title: ReactNode;
  intro: string;
  children: ReactNode;
  back?: { href: string; label: string };
}

export function AuthLayout({
  eyebrow,
  title,
  intro,
  children,
  back,
}: AuthLayoutProps) {
  return (
    <div className="container auth-page">
      <div className="auth-card">
        <div className="auth-main">
          {back ? (
            <Link href={back.href} className="auth-back">
              <ArrowLeft size={15} aria-hidden="true" />
              {back.label}
            </Link>
          ) : null}
          <span className="eyebrow">
            <span className="eyebrow-dot" aria-hidden="true" />
            {eyebrow}
          </span>
          <h1>{title}</h1>
          <p className="auth-intro">{intro}</p>
          {children}
        </div>
        <figure className="auth-photo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/meetinghouse.jpg"
            alt="A red-brick Latter-day Saint meetinghouse with a white steeple on a sunny morning"
            width={1024}
            height={768}
          />
          <figcaption>
            <strong>Ward activity budgets, kept in order.</strong>
            Leaders plan and log receipts, the ward clerk verifies them, and
            the bishopric approves every budget.
          </figcaption>
        </figure>
      </div>
    </div>
  );
}
