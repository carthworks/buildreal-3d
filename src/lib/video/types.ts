export type VideoFormat = "reel" | "landscape" | "square" | "portrait";
export type VideoQuality = "draft" | "hd" | "uhd";
export type VideoShot = "orbit" | "dayNight";
export type VideoLength = 15 | 30 | 60;

export interface VideoFormatSpec {
  id: VideoFormat;
  label: string;
  ratio: string;
  use: string;
  /** Size at "hd" quality. */
  width: number;
  height: number;
}

export const VIDEO_FORMATS: VideoFormatSpec[] = [
  { id: "reel", label: "Reel", ratio: "9:16", use: "Instagram Reels, Shorts, WhatsApp Status", width: 1080, height: 1920 },
  { id: "landscape", label: "Landscape", ratio: "16:9", use: "YouTube, client presentation", width: 1920, height: 1080 },
  { id: "square", label: "Square", ratio: "1:1", use: "Instagram and Facebook feed", width: 1080, height: 1080 },
  { id: "portrait", label: "Portrait post", ratio: "4:5", use: "Instagram feed", width: 1080, height: 1350 },
];

export const VIDEO_QUALITIES: { id: VideoQuality; label: string; scale: number; bitrate: number }[] = [
  { id: "draft", label: "Draft (720p)", scale: 2 / 3, bitrate: 5_000_000 },
  { id: "hd", label: "High (1080p)", scale: 1, bitrate: 12_000_000 },
  { id: "uhd", label: "4K", scale: 2, bitrate: 35_000_000 },
];

export const VIDEO_SHOTS: { id: VideoShot; label: string; description: string }[] = [
  { id: "orbit", label: "Drone orbit", description: "Circles the house from above, one full turn" },
  { id: "dayNight", label: "Day to night", description: "Slow push-in while the sun sets and lights come on" },
];

export interface VideoOptions {
  format: VideoFormat;
  quality: VideoQuality;
  lengthSec: VideoLength;
  shots: VideoShot[];
  fps: number;
  titleCard: { enabled: boolean; title: string; subtitle: string };
  endCard: { enabled: boolean };
  /** Small brand label in the corner during the shots. */
  brandBug: boolean;
}

/** Even pixel size for a format and quality (encoders need even sizes). */
export function videoSize(format: VideoFormat, quality: VideoQuality): { width: number; height: number } {
  const spec = VIDEO_FORMATS.find((f) => f.id === format) ?? VIDEO_FORMATS[0];
  const scale = VIDEO_QUALITIES.find((q) => q.id === quality)?.scale ?? 1;
  const even = (n: number) => Math.max(2, Math.round((n * scale) / 2) * 2);
  return { width: even(spec.width), height: even(spec.height) };
}

export const END_CARD_SEC = 3;
export const TITLE_CARD_SEC = 2.5;

export interface ShotSegment {
  shot: VideoShot | "end";
  startFrame: number;
  frames: number;
}

/** Splits the video into shot segments; the end card takes the last 3 seconds. */
export function planTimeline(opts: Pick<VideoOptions, "lengthSec" | "shots" | "fps" | "endCard">): ShotSegment[] {
  const total = Math.round(opts.lengthSec * opts.fps);
  const endFrames = opts.endCard.enabled ? Math.round(END_CARD_SEC * opts.fps) : 0;
  const shots = opts.shots.length ? opts.shots : (["orbit"] as VideoShot[]);
  const shotTotal = total - endFrames;
  const segments: ShotSegment[] = [];
  let start = 0;
  shots.forEach((shot, i) => {
    const frames = i === shots.length - 1 ? shotTotal - start : Math.round(shotTotal / shots.length);
    segments.push({ shot, startFrame: start, frames });
    start += frames;
  });
  if (endFrames) segments.push({ shot: "end", startFrame: start, frames: endFrames });
  return segments;
}
