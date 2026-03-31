import { z } from "zod";

export const mediaTypeEnum = z.enum(["MOVIE", "TV"]);

export const watchStatusEnum = z.enum([
  "PLAN_TO_WATCH",
  "WATCHING",
  "COMPLETED",
  "ON_HOLD",
  "DROPPED",
]);

export const ratingBodySchema = z.object({
  score: z
    .number({ coerce: true })
    .min(1, "min 1")
    .max(5, "max 5"),
});

export const watchlistBodySchema = z.object({
  tmdbId: z.number().int(),
  mediaType: mediaTypeEnum,
  status: watchStatusEnum,
  priority: z.number().int().min(1).max(5).optional(),
  notes: z.string().max(500).optional(),
});

export const moodLogBodySchema = z.object({
  moodTag: z.string().min(1).max(50),
  moodText: z.string().max(280).optional(),
  intensity: z.number().int().min(1).max(5),
  context: z.string().max(280).optional(),
  tags: z.array(z.string()).optional(),
});

export const suggestBodySchema = z.object({
  mood: z.object({
    tag: z.string(),
    text: z.string().optional(),
    intensity: z.number().int().min(1).max(5),
  }),
  constraints: z
    .object({
      count: z.number().int().min(1).max(20).default(6),
      mediaTypes: z.array(mediaTypeEnum).optional(),
      includeWatched: z.boolean().optional(),
    })
    .optional(),
});
