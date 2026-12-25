"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowRight, CircleAlert, LoaderCircle, MailCheck } from "lucide-react";
import { ResendConfirmation } from "@/components/ResendConfirmation";
import { ROLE_LABELS, type Role } from "@/lib/types";

interface ConfirmationEmailResult {
  sent: boolean;
  message?: string;
}

export function SetupForm() {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [sendIssue, setSendIssue] = useState<string | null>(null);
  const [wardName, setWardName] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role>("bishopric");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    if (wardName.trim().length < 2) {
      setError("Give the ward a name of at least 2 characters.");
      return;
    }
    if (name.trim().length < 2) {
      setError("Enter your name (at least 2 characters).");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setError("Choose a password with at least 8 characters.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          wardName: wardName.trim(),
          name: name.trim(),
          email: email.trim(),
          password,
          role,
        }),
      });
      const result = (await response.json().catch(() => null)) as
        | { error?: string; confirmationEmail?: ConfirmationEmailResult }
        | null;
      if (!response.ok) {
        throw new Error(result?.error || "Could not set up the ward.");
      }
      setSendIssue(
        result?.confirmationEmail?.sent === false
          ? result.confirmationEmail.message ||
              "The confirmation email could not be sent."
          : null,
      );
      setSentTo(email.trim());
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not set up the ward. Please try again.",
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
      {error ? (
        <div className="alert alert-error" role="alert">
          <CircleAlert size={17} aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}

      <div className="field">
        <label htmlFor="setup-ward">
          Ward name <span className="req">*</span>
        </label>
        <input
          id="setup-ward"
          name="wardName"
          className="input"
          type="text"
          value={wardName}
          onChange={(event) => setWardName(event.target.value)}
          placeholder="e.g. Maple Grove Ward"
          autoComplete="organization"
          autoFocus
        />
      </div>

      <div className="field-row">
        <div className="field">
          <label htmlFor="setup-name">
            Your name <span className="req">*</span>
          </label>
          <input
            id="setup-name"
            name="name"
            className="input"
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="e.g. Sister Alvarez"
            autoComplete="name"
          />
        </div>
        <div className="field">
          <label htmlFor="setup-role">
            Your calling <span className="req">*</span>
          </label>
          <select
            id="setup-role"
            name="role"
            className="select"
            value={role}
            onChange={(event) => setRole(event.target.value as Role)}
          >
            <option value="bishopric">{ROLE_LABELS.bishopric}</option>
            <option value="clerk">{ROLE_LABELS.clerk}</option>
          </select>
        </div>
      </div>

      <div className="field-row">
        <div className="field">
          <label htmlFor="setup-email">
            Email <span className="req">*</span>
          </label>
          <input
            id="setup-email"
            name="email"
            className="input"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@ward.org"
            autoComplete="username"
          />
        </div>
        <div className="field">
          <label htmlFor="setup-password">
            Password <span className="req">*</span>
          </label>
          <input
            id="setup-password"
            name="password"
            className="input"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="At least 8 characters"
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
            Setting up…
          </>
        ) : (
          <>
            Set up the ward
            <ArrowRight size={18} aria-hidden="true" />
          </>
        )}
      </button>
      <p className="auth-hint">
        This is the first account for this ward. Afterward, invite the rest of
        the bishopric, clerks, auxiliary leaders, and ward members.
      </p>
    </form>
  );
}
