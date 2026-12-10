import { z } from "zod";

export const dimensionDefaultsSchema = z.object({
  wallHeightFt: z.coerce.number().min(7).max(20),
  externalWallIn: z.coerce.number().min(4).max(24),
  internalWallIn: z.coerce.number().min(2).max(16),
  slabThicknessIn: z.coerce.number().min(3).max(18),
});

export type DimensionDefaultsFormValues = z.infer<typeof dimensionDefaultsSchema>;

export const calibrationSchema = z.object({
  knownDistanceFt: z.coerce.number().min(1).max(200),
  pixelLength: z.coerce.number().min(5),
});

export const projectMetaSchema = z.object({
  name: z.string().min(1, "Project name is required").max(80),
  description: z.string().max(300).optional(),
});
