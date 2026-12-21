"use client";

import { useState } from "react";
import { LoaderCircle, Send } from "lucide-react";

/**
 * Resend the confirmation link. The API says the mail service is rate-limiting
 * us when Supabase's built-in mailer is throttled, which is the usual reason a
 * confirmation never arrives.
 */
export function ResendConfirmation({
  email,
  label = "Resend confirmation email",
}: {
  email: string;
  label?: string;
}) {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">(
    "idle",
  );
  const [message, setMessage] = useState<string | null>(null);

  async function resend() {
    if (!email.trim() || state === "sending") return;
    setState("sending");
    setMessage(null);
    try {
      const response = await fetch("/api/account-confirmation/resend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const result = (await response.json().catch(() => null)) as
        | { error?: string }
        | null;
      if (!response.ok) {
        throw new Error(result?.error || "Could not send the email.");
      }
      setState("sent");
      setMessage(`Confirmation link sent to ${email.trim()}.`);
    } catch (caught) {
      setState("error");
      setMessage(
        caught instanceof Error
          ? caught.message
          : "Could not send the email. Please try again.",
      );
    }
  }

  return (
    <div className="resend-block">
      <button
        type="button"
        className="button button-ghost"
        onClick={resend}
        disabled={state === "sending"}
        aria-busy={state === "sending"}
      >
        {state === "sending" ? (
          <>
            <LoaderCircle size={16} className="spin" aria-hidden="true" />
            Sending…
          </>
        ) : (
          <>
            <Send size={16} aria-hidden="true" />
            {label}
          </>
        )}
      </button>
      {message ? (
        <p
          className={`auth-hint ${state === "error" ? "text-danger" : ""}`}
          role="status"
        >
          {message}
        </p>
      ) : null}
    </div>
  );
}
