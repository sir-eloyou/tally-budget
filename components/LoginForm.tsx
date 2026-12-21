"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CircleAlert, LoaderCircle } from "lucide-react";
import { ResendConfirmation } from "@/components/ResendConfirmation";

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [unverified, setUnverified] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }

    setSubmitting(true);
    setError(null);
    setUnverified(false);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const result = (await response.json().catch(() => null)) as
        | { error?: string; code?: string }
        | null;
      if (!response.ok) {
        setUnverified(result?.code === "email_unverified");
        throw new Error(result?.error || "Could not sign in. Please try again.");
      }
      router.push("/");
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not sign in. Please try again.",
      );
      setSubmitting(false);
    }
  }

  return (
    <form className="auth-form" onSubmit={handleSubmit} noValidate>
      {error ? (
        <div className="alert alert-error" role="alert">
          <CircleAlert size={17} aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}

      {unverified ? (
        <>
          <p className="auth-hint">
            Need a link? <Link href="/forgot-password">Reset your password</Link>{" "}
            — that confirms the address too.
          </p>
          <ResendConfirmation email={email} />
        </>
      ) : null}

      <div className="field">
        <label htmlFor="login-email">
          Email <span className="req">*</span>
        </label>
        <input
          id="login-email"
          name="email"
          className="input"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="you@ward.org"
          autoComplete="username"
          autoFocus
        />
      </div>

      <div className="field">
        <label htmlFor="login-password">
          Password <span className="req">*</span>
        </label>
        <input
          id="login-password"
          name="password"
          className="input"
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="Your password"
          autoComplete="current-password"
        />
      </div>

      <button
        type="submit"
        className="button button-primary button-large auth-submit"
        disabled={submitting}
        aria-busy={submitting}
      >
        {submitting ? (
          <>
            <LoaderCircle size={18} className="spin" aria-hidden="true" />
            Signing in…
          </>
        ) : (
          <>
            Sign in
            <ArrowRight size={18} aria-hidden="true" />
          </>
        )}
      </button>
      <p className="auth-hint">
        Accounts are created by invitation from the bishopric or ward clerk.
      </p>
    </form>
  );
}
