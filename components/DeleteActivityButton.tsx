"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CircleAlert, LoaderCircle, Trash2 } from "lucide-react";
import { Modal } from "@/components/Modal";

interface DeleteActivityButtonProps {
  activityId: string;
  activityName: string;
  expenseCount: number;
}

export function DeleteActivityButton({
  activityId,
  activityName,
  expenseCount,
}: DeleteActivityButtonProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function close() {
    if (deleting) return;
    setOpen(false);
    setError(null);
  }

  async function confirmDelete() {
    if (deleting) return;
    setDeleting(true);
    setError(null);

    try {
      const response = await fetch(`/api/activities/${activityId}`, {
        method: "DELETE",
      });
      const result = (await response.json().catch(() => null)) as
        | { error?: string }
        | null;

      if (!response.ok) {
        throw new Error(result?.error || "Could not delete the activity.");
      }

      router.push("/");
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not delete the activity. Please try again.",
      );
      setDeleting(false);
    }
  }

  return (
    <>
      <button
        type="button"
        className="button button-danger-ghost"
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
      >
        <Trash2 size={16} aria-hidden="true" />
        Delete activity
      </button>

      <Modal
        open={open}
        onClose={close}
        title="Delete activity?"
        size="sm"
      >
        <p className="confirm-copy">
          Delete <strong>{activityName}</strong>?{" "}
          {expenseCount === 0
            ? "It has no expenses logged."
            : `Its ${expenseCount} ${
                expenseCount === 1 ? "expense" : "expenses"
              } and ${
                expenseCount === 1 ? "its receipt file" : "their receipt files"
              } will be removed too.`}{" "}
          This can&apos;t be undone.
        </p>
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
            onClick={close}
            disabled={deleting}
          >
            Cancel
          </button>
          <button
            type="button"
            className="button button-danger"
            onClick={confirmDelete}
            disabled={deleting}
            aria-busy={deleting}
          >
            {deleting ? (
              <>
                <LoaderCircle size={17} className="spin" aria-hidden="true" />
                Deleting…
              </>
            ) : (
              <>
                <Trash2 size={16} aria-hidden="true" />
                Delete activity
              </>
            )}
          </button>
        </div>
      </Modal>
    </>
  );
}
