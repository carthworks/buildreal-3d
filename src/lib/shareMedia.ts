import type { BrandSettings } from "@/types/settings";

export interface ShareableMedia {
  kind: "image" | "video";
  blob: Blob;
  url: string;
  filename: string;
  projectName: string;
  sizeBytes: number;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 1024) return `${Math.max(0, Math.round(bytes))} B`;
  if (bytes < 1_048_576) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1_048_576).toFixed(1)} MB`;
}

export function isLocalHostname(hostname: string): boolean {
  return (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "::1" ||
    hostname === "[::1]"
  );
}

/** Picks the public studio website when valid; falls back to the current studio origin. */
export function getShareUrl(
  settings: Pick<BrandSettings, "website">,
  currentOrigin?: string
): { url: string; isLocal: boolean } {
  const rawWebsite = settings.website?.trim();
  if (rawWebsite) {
    const normalized = /^https?:\/\//i.test(rawWebsite) ? rawWebsite : `https://${rawWebsite}`;
    try {
      const parsed = new URL(normalized);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        return { url: parsed.toString(), isLocal: isLocalHostname(parsed.hostname) };
      }
    } catch {
      // fall through to current origin
    }
  }

  const origin =
    currentOrigin ?? (typeof window !== "undefined" ? window.location.origin : "http://127.0.0.1:3000");
  const url = `${origin.replace(/\/$/, "")}/studio`;
  try {
    return { url, isLocal: isLocalHostname(new URL(url).hostname) };
  } catch {
    return { url, isLocal: false };
  }
}

export function buildShareCaption(
  settings: Pick<
    BrandSettings,
    "firmName" | "brandName" | "brandAccentText" | "designerName" | "phone" | "website"
  >,
  projectName: string,
  kind: "image" | "video"
): string {
  const studio =
    settings.firmName?.trim() ||
    `${settings.brandName || "BuildReal"} ${settings.brandAccentText || ""}`.trim();
  const label = kind === "video" ? "3D architectural walkthrough reel" : "3D architectural render";
  const lines = [`${projectName || "Untitled Project"} — ${label}`];
  const byline = [studio, settings.designerName?.trim() ? `Designed by ${settings.designerName.trim()}` : ""]
    .filter(Boolean)
    .join(" · ");
  if (byline) lines.push(byline);
  const contact = [settings.phone?.trim(), settings.website?.trim()].filter(Boolean).join(" | ");
  if (contact) lines.push(contact);
  return lines.join("\n");
}

/** Builds a WhatsApp share intent URL, omitting localhost links so recipients never get dead URLs. */
export function buildWhatsAppUrl(caption: string, shareUrl?: string): string {
  let text = caption.trim();
  if (shareUrl) {
    try {
      const host = new URL(shareUrl).hostname;
      if (!isLocalHostname(host) && !text.includes(shareUrl)) {
        text = text ? `${text}\n${shareUrl}` : shareUrl;
      }
    } catch {
      // ignore invalid URL
    }
  }
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function canNativeShareFile(blob: Blob, filename: string): boolean {
  if (
    typeof navigator === "undefined" ||
    typeof navigator.share !== "function" ||
    typeof navigator.canShare !== "function" ||
    typeof File === "undefined"
  ) {
    return false;
  }
  try {
    const mime = blob.type || (filename.endsWith(".mp4") ? "video/mp4" : "image/png");
    const file = new File([blob], filename, { type: mime });
    return navigator.canShare({ files: [file] });
  } catch {
    return false;
  }
}

export async function shareNativeFile(
  media: ShareableMedia,
  caption: string
): Promise<"shared" | "cancelled" | "unsupported"> {
  if (!canNativeShareFile(media.blob, media.filename)) return "unsupported";
  try {
    const mime = media.blob.type || (media.kind === "video" ? "video/mp4" : "image/png");
    const file = new File([media.blob], media.filename, { type: mime });
    await navigator.share({
      files: [file],
      title: media.projectName,
      text: caption,
    });
    return "shared";
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") return "cancelled";
    return "unsupported";
  }
}

export async function copyImageToClipboard(blob: Blob): Promise<boolean> {
  if (
    typeof navigator === "undefined" ||
    !navigator.clipboard?.write ||
    typeof ClipboardItem === "undefined"
  ) {
    return false;
  }
  try {
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
    return true;
  } catch {
    return false;
  }
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fall through to textarea fallback
    }
  }
  if (typeof document === "undefined") return false;
  try {
    const el = document.createElement("textarea");
    el.value = text;
    el.setAttribute("readonly", "");
    el.style.position = "fixed";
    el.style.opacity = "0";
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}
