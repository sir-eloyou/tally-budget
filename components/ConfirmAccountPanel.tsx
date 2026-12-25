"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CircleAlert, LoaderCircle, MailCheck } from "lucide-react";

type State = "checking" | "confirmed" | "invalid";

const TOKEN_TYPES = ["recovery", "invite", "signup", "magiclink"];

function readCredential(): {
  accessToken?: string;
  tokenHash?: string;
  type?: string;
} | null {
  const query = new URLSearchParams(window.location.search);
  if (query.get("error")) return null;
  const tokenHash = query.get("token_hash");
  const type = query.get("type") || "";
  if (tokenHash && TOKEN_TYPES.includes(type)) {
    return { tokenHash, type };
  }
  const hash = window.location.hash.replace(/^#/, "");
  if (!hash) return null;
  const params = new URLSearchParams(hash);
  if (params.get("error")) return null;
  const accessToken = params.get("access_token");
  return accessToken ? { accessToken } : null;
}

export function ConfirmAccountPanel() {
  const [state, setState] = useState<State>("checking");
  const [email, setEmail] = useState("");

  useEffect(() => {
    const credential = readCredential();
    if (!credential) {
      setState("invalid");
      return;
    }
    window.history.replaceState(null, "", window.location.pathname);
    fetch("/api/account-confirmation", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(credential),
    })
      .then(async (response) => {
        const result = (await response.json().catch(() => null)) as
          | { email?: string; error?: string }
          | null;
        if (!response.ok) throw new Error(result?.error || "Invalid link.");
        setEmail(result?.email ?? "");
        setState("confirmed");
      })
      .catch(() => setState("invalid"));
  }, []);

  if (state === "checking") {
    return (
      <div className="auth-form">
        <p className="auth-hint">
          <LoaderCircle size={16} className="spin" aria-hidden="true" />
          Confirming your email…
        </p>
      </div>
    );
  }

  if (state === "invalid") {
    return (
      <div className="auth-form">
        <div className="alert alert-error" role="alert">
          <CircleAlert size={17} aria-hidden="true" />
          <span>
            This confirmation link is invalid or has expired. Reset your
            password instead — opening a reset link confirms the address too.
          </span>
        </div>
        <Link
          href="/forgot-password"
          className="button button-primary button-large auth-submit"
        >
          Reset my password
          <ArrowRight size={18} aria-hidden="true" />
        </Link>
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
    <div className="auth-form">
      <div className="alert alert-success" role="status">
        <MailCheck size={17} aria-hidden="true" />
        <span>
          Your email{email ? ` (${email})` : ""} is confirmed. You can sign in
          and start recording activity budgets.
        </span>
      </div>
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
