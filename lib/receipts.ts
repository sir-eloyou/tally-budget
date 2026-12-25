import { supabase } from "./supabase";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { isLocalDb, localUploadsDir } from "./localDb";
import { MAX_RECEIPT_BYTES, type Receipt, type ReceiptMimeType } from "./types";

export class ReceiptValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ReceiptValidationError";
  }
}

const MIME_EXTENSIONS: Record<ReceiptMimeType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

function startsWith(bytes: Uint8Array, signature: number[], offset = 0): boolean {
  return signature.every((byte, index) => bytes[offset + index] === byte);
}

function detectMimeType(bytes: Uint8Array): ReceiptMimeType | null {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    return "image/png";
  if (
    bytes.length >= 12 &&
    startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) &&
    startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)
  )
    return "image/webp";
  if (startsWith(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) return "application/pdf";
  return null;
}

function safeOriginalName(name: string): string {
  const base = name
    .trim()
    .slice(0, 180) || "receipt";
  return base;
}

function extensionFromMime(mime: ReceiptMimeType): string {
  return MIME_EXTENSIONS[mime];
}

// Ensure a storage bucket exists for receipts. Uses the storage admin API so
// it works with the service-role key, with no SQL RPC required.
let receiptsBucketReady = false;

async function ensureReceiptsBucket(): Promise<void> {
  if (receiptsBucketReady) return;
  const { error } = await supabase.storage.createBucket("receipts", {
    public: false,
  });
  if (!error || /already exists|duplicate/i.test(error.message)) {
    receiptsBucketReady = true;
    return;
  }
  console.warn("Bucket ensure (non-fatal):", error.message);
}

// ---------------------------------------------------------------------------
// Core
// ---------------------------------------------------------------------------

export async function saveReceipt(file: File): Promise<Receipt> {
  if (!file || file.size === 0) {
    throw new ReceiptValidationError(
      "A receipt file is required. Attach a photo or PDF of the receipt.",
    );
  }
  if (file.size > MAX_RECEIPT_BYTES) {
    throw new ReceiptValidationError(
      "That receipt is larger than 8 MB. Please upload a smaller file.",
    );
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const mimeType = detectMimeType(bytes);
  if (!mimeType) {
    throw new ReceiptValidationError(
      "Receipts must be a JPG, PNG, WebP, or PDF file.",
    );
  }

  const id = randomUUID();
  const fileExt = extensionFromMime(mimeType);
  const filePath = `${id}.${fileExt}`;

  if (isLocalDb()) {
    await mkdir(localUploadsDir(), { recursive: true });
    await writeFile(path.join(localUploadsDir(), filePath), bytes);
  } else {
    await ensureReceiptsBucket();
    const { error: uploadError } = await supabase.storage
      .from("receipts")
      .upload(filePath, bytes, { cacheControl: "3600", upsert: false });

    if (uploadError) throw new ReceiptValidationError(`Upload failed: ${uploadError.message}`);
  }

  return {
    id,
    fileName: safeOriginalName(file.name),
    mimeType,
    size: bytes.byteLength,
    uploadedAt: new Date().toISOString(),
  };
}

export async function deleteReceiptFile(receipt: Receipt): Promise<void> {
  const filePath = `${receipt.id}.${extensionFromMime(receipt.mimeType)}`;
  if (isLocalDb()) {
    try {
      await unlink(path.join(localUploadsDir(), filePath));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
        console.error("Could not remove receipt from local storage:", error);
      }
    }
    return;
  }
  const { error } = await supabase.storage
    .from("receipts")
    .remove([filePath]);
  if (error) console.error("Could not remove receipt from storage:", error);
}

export async function readReceiptFile(
  receipt: Receipt,
): Promise<Uint8Array<ArrayBuffer>> {
  const filePath = `${receipt.id}.${extensionFromMime(receipt.mimeType)}`;
  if (isLocalDb()) {
    const bytes = await readFile(path.join(localUploadsDir(), filePath));
    return Uint8Array.from(bytes);
  }
  const { data, error } = await supabase.storage
    .from("receipts")
    .download(filePath);
  if (error) throw error;
  if (!data) throw new Error("No data returned");
  return new Uint8Array(data as unknown as ArrayBuffer);
}

// Keep receiptPath and receiptContentDisposition for API compatibility
export function receiptPath(receipt: Receipt): string {
  return `${receipt.id}.${extensionFromMime(receipt.mimeType)}`;
}

export function receiptContentDisposition(fileName: string): string {
  const ascii = fileName.replace(/[^\\x20-\\x7e]/g, "_").replace(/["\\\\]/g, "_");
  const encoded = encodeURIComponent(fileName).replace(
    /['()*]/g,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return `inline; filename="${ascii}"; filename*=UTF-8''${encoded}`;
}
