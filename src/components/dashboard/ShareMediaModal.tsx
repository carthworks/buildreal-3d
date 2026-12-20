"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  Instagram,
  Link2,
  MessageCircle,
  Share2,
  X,
} from "lucide-react";
import { useToastStore } from "@/components/ui/ToastProvider";
import {
  buildShareCaption,
  buildWhatsAppUrl,
  canNativeShareFile,
  copyImageToClipboard,
  copyTextToClipboard,
  formatFileSize,
  getShareUrl,
  shareNativeFile,
  type ShareableMedia,
} from "@/lib/shareMedia";
import { useSettingsStore } from "@/store/useSettingsStore";

export const ShareMediaActions: React.FC<{
  media: ShareableMedia;
  compact?: boolean;
}> = ({ media, compact = false }) => {
  const settings = useSettingsStore((s) => s.settings);
  const pushToast = useToastStore((s) => s.push);

  const defaultCaption = useMemo(
    () => buildShareCaption(settings, media.projectName, media.kind),
    [settings, media.projectName, media.kind]
  );
  const [caption, setCaption] = useState(defaultCaption);
  const [copiedKey, setCopiedKey] = useState<"image" | "link" | "caption" | null>(null);
  const [nativeReady, setNativeReady] = useState(false);

  useEffect(() => {
    setCaption(defaultCaption);
  }, [defaultCaption]);

  useEffect(() => {
    setNativeReady(canNativeShareFile(media.blob, media.filename));
  }, [media.blob, media.filename]);

  const markCopied = (key: "image" | "link" | "caption") => {
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((k) => (k === key ? null : k)), 2000);
  };

  const handleNativeShare = async () => {
    const result = await shareNativeFile(media, caption);
    if (result === "shared") {
      pushToast("success", "Shared successfully");
    } else if (result === "unsupported") {
      pushToast("info", "Native file sharing isn't supported here — use WhatsApp, Copy, or Download.");
    }
  };

  const handleWhatsApp = async () => {
    if (nativeReady) {
      const res = await shareNativeFile(media, caption);
      if (res === "shared" || res === "cancelled") return;
    }
    const { url } = getShareUrl(settings);
    if (media.kind === "image") {
      const imgCopied = await copyImageToClipboard(media.blob);
      window.open(buildWhatsAppUrl(caption, url), "_blank", "noopener,noreferrer");
      pushToast(
        "info",
        imgCopied
          ? "Opened WhatsApp — paste image (Ctrl+V)"
          : "Opened WhatsApp — attach the downloaded PNG"
      );
    } else {
      window.open(buildWhatsAppUrl(caption, url), "_blank", "noopener,noreferrer");
      pushToast("info", "Opened WhatsApp — attach the downloaded MP4");
    }
  };

  const handleInstagram = async () => {
    if (nativeReady) {
      const res = await shareNativeFile(media, caption);
      if (res === "shared" || res === "cancelled") return;
    }
    await copyTextToClipboard(caption);
    window.open("https://www.instagram.com/", "_blank", "noopener,noreferrer");
    pushToast(
      "info",
      `Caption copied — upload your downloaded ${media.kind === "video" ? "MP4 Reel" : "PNG"} on Instagram`
    );
  };

  const handleCopyImage = async () => {
    const ok = await copyImageToClipboard(media.blob);
    if (ok) {
      markCopied("image");
      pushToast("success", "Image copied to clipboard");
    } else {
      pushToast("error", "Browser blocked image copy — use Download instead");
    }
  };

  const handleCopyLink = async () => {
    const { url, isLocal } = getShareUrl(settings);
    const ok = await copyTextToClipboard(url);
    if (ok) {
      markCopied("link");
      pushToast(
        "info",
        isLocal
          ? "Local URL copied — add your public website in Settings for client links"
          : "Link copied to clipboard"
      );
    } else {
      pushToast("error", "Could not copy link");
    }
  };

  const handleCopyCaption = async () => {
    const ok = await copyTextToClipboard(caption);
    if (ok) {
      markCopied("caption");
      pushToast("success", "Caption copied to clipboard");
    } else {
      pushToast("error", "Could not copy caption");
    }
  };

  return (
    <div className="space-y-3">
      {/* Editable Caption */}
      <label className="block space-y-1">
        <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#8f8e87]">
          Share Caption
        </span>
        <textarea
          rows={compact ? 2 : 3}
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          className="w-full resize-none rounded-sm border border-[#32363e] bg-[#121418] px-2.5 py-2 text-xs leading-relaxed text-[#f4f2ec] placeholder:text-[#8a8a84] outline-none focus:border-[var(--site-accent,#f59e0b)]"
        />
      </label>

      {/* Primary Share Channels */}
      <div className={compact ? "grid grid-cols-2 gap-1.5" : "grid grid-cols-2 gap-2 sm:grid-cols-3"}>
        {nativeReady && (
          <button
            type="button"
            onClick={() => void handleNativeShare()}
            style={{
              backgroundColor: "var(--site-accent, #f59e0b)",
              color: "var(--site-accent-ink, #111214)",
            }}
            className="col-span-2 inline-flex h-9 items-center justify-center gap-2 rounded-sm px-3 text-xs font-semibold transition-opacity hover:opacity-90 cursor-pointer sm:col-span-1"
          >
            <Share2 className="h-3.5 w-3.5" />
            Share File
          </button>
        )}

        <button
          type="button"
          onClick={() => void handleWhatsApp()}
          className="inline-flex h-9 items-center justify-center gap-2 rounded-sm border border-emerald-500/40 bg-emerald-500/10 px-3 text-xs font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/20 cursor-pointer"
        >
          <MessageCircle className="h-3.5 w-3.5" />
          WhatsApp
        </button>

        <button
          type="button"
          onClick={() => void handleInstagram()}
          className="inline-flex h-9 items-center justify-center gap-2 rounded-sm border border-pink-500/40 bg-pink-500/10 px-3 text-xs font-semibold text-pink-300 transition-colors hover:bg-pink-500/20 cursor-pointer"
        >
          <Instagram className="h-3.5 w-3.5" />
          Instagram
        </button>
      </div>

      {/* Utility Copy & Download Actions */}
      <div className="flex flex-wrap items-center gap-1.5">
        {media.kind === "image" && (
          <button
            type="button"
            onClick={() => void handleCopyImage()}
            className="inline-flex h-8 items-center gap-1.5 rounded-sm border border-[#282b31] bg-[#16181c] px-2.5 text-[11.5px] font-medium text-[#f4f2ec] hover:bg-[#1d2026] cursor-pointer"
          >
            {copiedKey === "image" ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <ImageIcon className="h-3.5 w-3.5 text-[#c8c6be]" />}
            {copiedKey === "image" ? "Image Copied" : "Copy Image"}
          </button>
        )}

        <button
          type="button"
          onClick={() => void handleCopyLink()}
          className="inline-flex h-8 items-center gap-1.5 rounded-sm border border-[#282b31] bg-[#16181c] px-2.5 text-[11.5px] font-medium text-[#f4f2ec] hover:bg-[#1d2026] cursor-pointer"
        >
          {copiedKey === "link" ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Link2 className="h-3.5 w-3.5 text-[#c8c6be]" />}
          {copiedKey === "link" ? "Link Copied" : "Copy Link"}
        </button>

        <button
          type="button"
          onClick={() => void handleCopyCaption()}
          className="inline-flex h-8 items-center gap-1.5 rounded-sm border border-[#282b31] bg-[#16181c] px-2.5 text-[11.5px] font-medium text-[#f4f2ec] hover:bg-[#1d2026] cursor-pointer"
        >
          {copiedKey === "caption" ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5 text-[#c8c6be]" />}
          {copiedKey === "caption" ? "Copied" : "Copy Caption"}
        </button>

        <a
          href={media.url}
          download={media.filename}
          className="ml-auto inline-flex h-8 items-center gap-1.5 rounded-sm border border-[#3d424b] bg-[#0f1012] px-2.5 text-[11.5px] font-medium text-[#c8c6be] hover:bg-[#1d2026] hover:text-[#f4f2ec]"
        >
          <Download className="h-3.5 w-3.5" />
          Download
        </a>
      </div>
    </div>
  );
};

export const ShareMediaModal: React.FC<{
  media: ShareableMedia | null;
  onClose: () => void;
}> = ({ media, onClose }) => {
  useEffect(() => {
    if (!media) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [media, onClose]);

  if (!media) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Share rendered image"
        className="w-full max-w-2xl max-h-[92dvh] overflow-y-auto rounded-sm border border-[#282b31] bg-[#0f1012] shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#282b31] px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <Share2 className="h-4 w-4 shrink-0" style={{ color: "var(--site-accent-text, #fbbf24)" }} />
            <div className="min-w-0">
              <h2 className="font-display text-sm font-semibold text-[#f4f2ec]">
                Render Saved — Share
              </h2>
              <p className="truncate font-mono text-[10px] tabular-nums text-[#8f8e87]">
                {media.filename} · {formatFileSize(media.sizeBytes)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share modal"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm text-[#8f8e87] hover:bg-[#1d2026] hover:text-[#f4f2ec] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Preview + Actions */}
        <div className="space-y-4 p-5">
          <div className="overflow-hidden border border-[#282b31] bg-zinc-950">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={media.url}
              alt={`Rendered image of ${media.projectName}`}
              className="mx-auto max-h-[46vh] w-full object-contain"
            />
          </div>

          <ShareMediaActions media={media} />
        </div>
      </div>
    </div>
  );
};
