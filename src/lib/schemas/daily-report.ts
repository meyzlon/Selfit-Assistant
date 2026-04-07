import { z } from "zod";

const nonNegativeInt = z.coerce
  .number()
  .int("Use numeros inteiros.")
  .min(0, "Nao pode ser negativo.");

export const dailyReportSchema = z.object({
  userId: z.string().cuid().optional(),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Data invalida. Use YYYY-MM-DD."),
  visitsPresential: nonNegativeInt,
  whatsappSalesChats: nonNegativeInt,
  lightPlansSold: nonNegativeInt,
  plusPlansSold: nonNegativeInt,
  megaPlusPlansSold: nonNegativeInt,
  lightMonthlyPlansSold: nonNegativeInt,
  plusMonthlyPlansSold: nonNegativeInt,
  plusFirstMonthOffer: z.boolean().optional().default(false),
  megaFirstMonthOffer: z.boolean().optional().default(false),
  dayuseSold: nonNegativeInt,
  cancellations: nonNegativeInt,
  gympassSignups: nonNegativeInt,
  notes: z
    .string()
    .trim()
    .max(1000, "Maximo de 1000 caracteres.")
    .optional()
    .or(z.literal("")),
});
