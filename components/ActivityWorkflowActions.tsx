"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  CircleAlert,
  LoaderCircle,
  Lock,
} from "lucide-react";
import { Modal } from "@/components/Modal";

interface ActivityWorkflowActionsProps {
  activityId: string;
  action: "approve" | "close";
  buttonLabel: string;
  buttonTone: "primary" | "secondary";
  modalTitle: string;
  modalCopy: string;
  confirmLabel: string;
  busyLabel: string;
}

export function ActivityWorkflowActions({
  activityId,
  action,
  buttonLabel,
  buttonTone,
  modalTitle,
  modalCopy,
  confirmLabel,
  busyLabel,
}: ActivityWorkflowActionsProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/activities/${activityId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const result = (await response.json().catch(() => null)) as
        | { error?: string }
        | null;
      if (!response.ok) {
        throw new Error(result?.error || "Could not update the activity.");
      }
      setOpen(false);
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not update the activity. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        className={`button ${buttonTone === "primary" ? "button-primary" : "button-secondary"}`}
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
      >
        {action === "approve" ? (
          <CheckCircle2 size={16} aria-hidden="true" />
        ) : (
          <Lock size={16} aria-hidden="true" />
        )}
        {buttonLabel}
      </button>

      <Modal open={open} onClose={() => !busy && setOpen(false)} title={modalTitle} size="sm">
        <p className="confirm-copy">{modalCopy}</p>
        {error ? (
          <div
            className="alert alert-error"
            role="alert"
            style={{ marginTop: "16px", marginBottom: 0 }}
          >
            <CircleAlert size={17} aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : null}
        <div className="confirm-actions">
          <button
            type="button"
            className="button button-ghost"
            onClick={() => setOpen(false)}
            disabled={busy}
          >
            Cancel
          </button>
          <button
            type="button"
            className="button button-primary"
            onClick={confirm}
            disabled={busy}
            aria-busy={busy}
          >
            {busy ? (
              <>
                <LoaderCircle size={16} className="spin" aria-hidden="true" />
                {busyLabel}
              </>
            ) : (
              confirmLabel
            )}
          </button>
        </div>
      </Modal>
    </>
  );
}
