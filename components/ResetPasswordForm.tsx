"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CircleAlert, LoaderCircle } from "lucide-react";

type LinkState = "checking" | "ready" | "invalid";

type RecoveryCredential =
  | { accessToken: string }
  | { tokenHash: string };

function readRecoveryCredential(): RecoveryCredential | null {
  // Layout B: Supabase's recommended ?token_hash=...&type=recovery link.
  const query = new URLSearchParams(window.location.search);
  if (query.get("error")) return null;
  const tokenHash = query.get("token_hash");
  if (tokenHash && (!query.get("type") || query.get("type") === "recovery")) {
    return { tokenHash };
  }
  // Layout A: default email template redirects with the session in the fragment.
  const hash = window.location.hash.replace(/^#/, "");
  if (!hash) return null;
  const params = new URLSearchParams(hash);
  if (params.get("error")) return null;
  const accessToken = params.get("access_token");
  return accessToken ? { accessToken } : null;
}

export function ResetPasswordForm() {
  const router = useRouter();
  const [linkState, setLinkState] = useState<LinkState>("checking");
  const [credential, setCredential] = useState<RecoveryCredential | null>(
    null,
  );
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Read the recovery credential the link carried, once.
  useEffect(() => {
    const found = readRecoveryCredential();
    if (found) {
      setCredential(found);
      setLinkState("ready");
      // Keep the token out of the address bar and history.
      window.history.replaceState(null, "", window.location.pathname);
    } else {
      setLinkState("invalid");
    }
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    if (password.length < 8) {
      setError("Choose a password with at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("The passwords don't match.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/password-reset/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...credential, password }),
      });
      const result = (await response.json().catch(() => null)) as
        | { error?: string }
        | null;
      if (!response.ok) {
        throw new Error(result?.error || "Could not reset the password.");
      }
      router.push("/");
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not reset the password. Please try again.",
      );
      setSubmitting(false);
    }
  }

  if (linkState === "checking") {
    return (
      <div className="auth-form">
        <p className="auth-hint">Checking your reset link…</p>
      </div>
    );
  }

  if (linkState === "invalid") {
    return (
      <div className="auth-form">
        <div className="alert alert-error" role="alert">
          <CircleAlert size={17} aria-hidden="true" />
          <span>
            This reset link is invalid or has expired. Request a new one.
          </span>
        </div>
        <Link
          href="/forgot-password"
          className="button button-primary button-large auth-submit"
        >
          Request a new link
          <ArrowRight size={18} aria-hidden="true" />
        </Link>
      </div>
    );
  }

  return (
    <form className="auth-form" onSubmit={handleSubmit} noValidate>
      {error ? (
        <div className="alert alert-error" role="alert">
          <CircleAlert size={17} aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}

      <div className="field-row">
        <div className="field">
          <label htmlFor="reset-password">
            New password <span className="req">*</span>
          </label>
          <input
            id="reset-password"
            name="password"
            className="input"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="At least 8 characters"
            autoComplete="new-password"
            autoFocus
          />
        </div>
        <div className="field">
          <label htmlFor="reset-confirm">
            Confirm password <span className="req">*</span>
          </label>
          <input
            id="reset-confirm"
            name="confirm"
            className="input"
            type="password"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            placeholder="Type it again"
            autoComplete="new-password"
          />
        </div>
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
            Resetting…
          </>
        ) : (
          <>
            Reset password
            <ArrowRight size={18} aria-hidden="true" />
          </>
        )}
      </button>
    </form>
  );
}
