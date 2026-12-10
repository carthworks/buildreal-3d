import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const FEET_TO_METERS = 0.3048;
export const INCHES_TO_METERS = 0.0254;
export const METERS_TO_FEET = 3.28084;

export function ftToM(ft: number): number {
  return ft * FEET_TO_METERS;
}

export function inToM(inches: number): number {
  return inches * INCHES_TO_METERS;
}

export function mToFt(meters: number): number {
  return meters * METERS_TO_FEET;
}

export function formatFeet(meters: number): string {
  const totalInches = Math.round(meters / INCHES_TO_METERS);
  const feet = Math.floor(totalInches / 12);
  const inches = totalInches % 12;
  return `${feet}'${inches}"`;
}

export function generateId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}
