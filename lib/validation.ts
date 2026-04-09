import { z } from "zod";

export const startRunSchema = z.object({
  durationMinutes: z.number().int().min(1).max(10080),
  seedKeyId: z.string().trim().min(1),
  suffixLen: z.number().int().min(1).max(40),
});

export const stopRunSchema = z.object({
  id: z.string().min(1),
});

export type StartRunInput = z.infer<typeof startRunSchema>;
