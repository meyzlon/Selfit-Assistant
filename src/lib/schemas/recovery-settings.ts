import { z } from "zod";

const nonNegativeInt = z.coerce
  .number()
  .int("Use numeros inteiros.")
  .min(0, "Nao pode ser negativo.");

export const recoverySettingsSchema = z.object({
  debtorStudentsCount: nonNegativeInt,
  recoveryActionValue: z.coerce
    .number()
    .min(0, "Nao pode ser negativo."),
});
