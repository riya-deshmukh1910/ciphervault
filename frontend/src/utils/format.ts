import type { OperationType } from "@/types";

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let i = 0;
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024;
    i++;
  }
  return `${value.toFixed(value >= 100 ? 0 : 1)} ${units[i]}`;
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** "just now", "5 min ago", "3 h ago", "2 days ago"; falls back to a date for older items. */
export function timeAgo(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return iso;
  const sec = Math.max(0, Math.round((Date.now() - then) / 1000));
  if (sec < 45) return "just now";
  const min = Math.round(sec / 60);
  if (min < 60) return `${min} min ago`;
  const hr = Math.round(min / 60);
  if (hr < 24) return `${hr} h ago`;
  const day = Math.round(hr / 24);
  if (day < 7) return `${day} day${day === 1 ? "" : "s"} ago`;
  return formatDateTime(iso);
}

export const OPERATION_LABELS: Record<OperationType, string> = {
  text_encrypt: "Text Encryption",
  text_decrypt: "Text Decryption",
  image_encode: "Image Encoding",
  image_extract: "Image Extraction",
  image_encrypt: "Image Encryption",
  image_decrypt: "Image Decryption",
  link_create: "Secure Link Created",
  security_scan: "Security Analysis",
};

export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadText(text: string, fileName: string) {
  downloadBlob(new Blob([text], { type: "text/plain;charset=utf-8" }), fileName);
}

/** Natural-sounding sentence for an activity row, e.g. "Text encryption completed". */
export function activityTitle(operation: OperationType, status: "success" | "failed"): string {
  const ok = status === "success";
  const titles: Record<OperationType, [string, string]> = {
    text_encrypt: ["Text encryption completed", "Text encryption failed"],
    text_decrypt: ["Text decryption completed", "Text decryption failed"],
    image_encode: ["Image steganography completed", "Image steganography failed"],
    image_extract: ["Message extraction completed", "Message extraction failed"],
    image_encrypt: ["Image encryption completed", "Image encryption failed"],
    image_decrypt: ["Image decryption completed", "Image decryption failed"],
    link_create: ["Secure link generated", "Secure link generation failed"],
    security_scan: ["Security analysis completed", "Security analysis failed"],
  };
  return titles[operation][ok ? 0 : 1];
}
