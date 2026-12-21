"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowRight, CircleAlert, LoaderCircle, MailCheck } from "lucide-react";
import { ResendConfirmation } from "@/components/ResendConfirmation";

interface ConfirmationEmailResult {
  sent: boolean;
  message?: string;
}

interface InviteFormProps {
  token: string;
  email: string;
  roleLabel: string;
  organization: string | null;
}

export function InviteForm({ token, email, roleLabel, organization }: InviteFormProps) {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [sendIssue, setSendIssue] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    if (name.trim().length < 2) {
      setError("Enter your name (at least 2 characters).");
      return;
    }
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
      const response = await fetch("/api/invites/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, name: name.trim(), password }),
      });
      const result = (await response.json().catch(() => null)) as
        | { error?: string; confirmationEmail?: ConfirmationEmailResult }
        | null;
      if (!response.ok) {
        throw new Error(result?.error || "Could not accept the invitation.");
      }
      setSendIssue(
        result?.confirmationEmail?.sent === false
          ? result.confirmationEmail.message ||
              "The confirmation email could not be sent."
          : null,
      );
      setSentTo(email);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not accept the invitation. Please try again.",
      );
      setSubmitting(false);
    }
  }

  if (sentTo) {
    return (
      <div className="auth-form">
        <div className="alert alert-success" role="status">
          <MailCheck size={17} aria-hidden="true" />
          <span>
            We sent a confirmation link to <strong>{sentTo}</strong>. Open it to
            activate the account, then sign in.
          </span>
        </div>
        {sendIssue ? (
          <div className="alert alert-error" role="alert">
            <CircleAlert size={17} aria-hidden="true" />
            <span>{sendIssue}</span>
          </div>
        ) : null}
        <p className="auth-hint">
          Nothing arrived? Check spam, resend the link below, or{" "}
          <Link href="/forgot-password">reset your password</Link> — that
          confirms the address too.
        </p>
        <ResendConfirmation email={sentTo} />
        <Link
          href="/login"
          className="button button-primary button-large auth-submit"
        >
          Go to sign in
          <ArrowRight size={18} aria-hidden="true" />
        </Link>
      </div>
    );
  }

  return (
    <form className="auth-form" onSubmit={handleSubmit} noValidate>
      <div className="invite-summary">
        <span className="invite-summary-label">Invitation for</span>
        <strong>{email}</strong>
        <span className="invite-summary-role">
          {roleLabel}
          {organization ? ` · ${organization}` : ""}
        </span>
      </div>

      {error ? (
        <div className="alert alert-error" role="alert">
          <CircleAlert size={17} aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}

      <div className="field">
        <label htmlFor="invite-name">
          Your name <span className="req">*</span>
        </label>
        <input
          id="invite-name"
          name="name"
          className="input"
          type="text"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="e.g. Brother Thompson"
          autoComplete="name"
          autoFocus
        />
      </div>

      <div className="field-row">
        <div className="field">
          <label htmlFor="invite-password">
            Password <span className="req">*</span>
          </label>
          <input
            id="invite-password"
            name="password"
            className="input"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="At least 8 characters"
            autoComplete="new-password"
          />
        </div>
        <div className="field">
          <label htmlFor="invite-confirm">
            Confirm password <span className="req">*</span>
          </label>
          <input
            id="invite-confirm"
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
            Creating account…
          </>
        ) : (
          <>
            Create account
            <ArrowRight size={18} aria-hidden="true" />
          </>
        )}
      </button>
    </form>
  );
}
