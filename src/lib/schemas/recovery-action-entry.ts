import { z } from "zod";

const nonNegativeInt = z.coerce
  .number()
  .int("Use numeros inteiros.")
  .min(0, "Nao pode ser negativo.");

export const recoveryActionEntrySchema = z.object({
  userId: z.string().cuid().optional(),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Data invalida. Use YYYY-MM-DD."),
  campaignTotalRecoveredCount: nonNegativeInt,
  notes: z
    .string()
    .trim()
    .max(1000, "Maximo de 1000 caracteres.")
    .optional()
    .or(z.literal("")),
});
