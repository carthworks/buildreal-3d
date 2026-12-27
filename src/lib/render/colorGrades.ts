import type { ColorGrade } from "@/types/building";

/** Colour looks. Values are applied after filmic tone mapping. */
export const COLOR_GRADES: Record<
  ColorGrade,
  { label: string; exposure: number; saturation: number; contrast: number; tint: [number, number, number] }
> = {
  neutral: { label: "Neutral", exposure: 1.08, saturation: 1.0, contrast: 1.0, tint: [1, 1, 1] },
  warm: { label: "Warm evening", exposure: 1.1, saturation: 1.06, contrast: 1.04, tint: [1.06, 1.0, 0.89] },
  brochure: { label: "Bright brochure", exposure: 1.2, saturation: 1.12, contrast: 1.07, tint: [1.02, 1.01, 0.98] },
  cool: { label: "Cool modern", exposure: 1.04, saturation: 0.9, contrast: 1.08, tint: [0.94, 0.99, 1.07] },
};
