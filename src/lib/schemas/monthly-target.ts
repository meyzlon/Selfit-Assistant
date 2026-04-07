import { z } from "zod";

const optionalNonNegativeInt = z.coerce
  .number()
  .int("Use numeros inteiros.")
  .min(0, "Nao pode ser negativo.")
  .optional();

export const monthlyTargetSchema = z.object({
  month: z
    .string()
    .regex(/^\d{4}-\d{2}$/, "Mes invalido. Use YYYY-MM.")
    .trim(),
  targetPlansSold: z.coerce
    .number()
    .int("Use numeros inteiros.")
    .min(0, "Nao pode ser negativo."),
  targetWhatsappSalesChats: optionalNonNegativeInt,
  targetNewMemberships: optionalNonNegativeInt,
  targetConversionRate: z.coerce
    .number()
    .min(0, "Nao pode ser negativo.")
    .max(1, "Use valor entre 0 e 1.")
    .optional(),
  averagePlanTicket: z.coerce.number().min(0, "Nao pode ser negativo.").optional(),
});
