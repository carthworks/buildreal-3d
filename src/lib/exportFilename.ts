import type { BrandSettings } from "@/types/settings";

/** Converts free text into a filesystem-safe lowercase slug segment. */
export function slugifySegment(input: string, maxLen = 40): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, maxLen)
    .replace(/-+$/g, "");
}

/** Formats local date and time as YYYYMMDD-HHmmss (safe on Windows, macOS, Linux). */
export function formatLocalDateTime(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}` +
    `-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`
  );
}

/**
 * Builds a consistent export filename base (without extension):
 * `<company>_<project>_<suffix>_<YYYYMMDD-HHmmss>`.
 */
export function buildExportFileBase(
  settings: Pick<BrandSettings, "firmName" | "brandName" | "brandAccentText">,
  projectName: string,
  suffix?: string,
  now: Date = new Date()
): string {
  const companyRaw =
    settings.firmName?.trim() ||
    `${settings.brandName || "BuildReal"} ${settings.brandAccentText || ""}`.trim() ||
    "buildreal";

  const companySlug = slugifySegment(companyRaw) || "buildreal";
  const projectSlug = slugifySegment(projectName || "project") || "project";
  const suffixSlug = suffix ? slugifySegment(suffix) : "";
  const stamp = formatLocalDateTime(now);

  return [companySlug, projectSlug, suffixSlug, stamp].filter(Boolean).join("_");
}
