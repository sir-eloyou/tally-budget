import Link from "next/link";
import { ArrowLeft, ReceiptText } from "lucide-react";

export default function NotFound() {
  return (
    <div className="container not-found">
      <span className="empty-icon" aria-hidden="true">
        <ReceiptText size={30} strokeWidth={2.1} />
      </span>
      <span className="eyebrow">Nothing on the books</span>
      <h1>We couldn&apos;t find that page</h1>
      <p>
        The activity may have been deleted, or the link might be off by a
        character. Head back to your ward activities to keep tallying.
      </p>
      <Link href="/" className="button button-primary button-large">
        <ArrowLeft size={18} aria-hidden="true" />
        Back to ward activities
      </Link>
    </div>
  );
}
