import { promises as fs } from "fs";
import path from "path";

/**
 * Returns true when running in an ephemeral/read-only serverless environment
 * such as Vercel, where writing to `process.cwd()/.data` is unsupported.
 */
export function isReadOnlyRuntime(): boolean {
  return process.env.VERCEL === "1" || process.env.READ_ONLY_STORAGE === "true";
}

/**
 * Returns true if an fs error indicates a read-only or restricted filesystem.
 */
export function isFsReadOnlyError(err: unknown): boolean {
  const code = (err as NodeJS.ErrnoException | null)?.code;
  return code === "EROFS" || code === "EACCES" || code === "EPERM";
}

export function getDataPath(...segments: string[]): string {
  return path.join(process.cwd(), ".data", ...segments);
}

export async function ensureDataDir(dirPath: string): Promise<boolean> {
  if (isReadOnlyRuntime()) return false;
  try {
    await fs.mkdir(dirPath, { recursive: true });
    return true;
  } catch (err) {
    if (isFsReadOnlyError(err)) return false;
    throw err;
  }
}
