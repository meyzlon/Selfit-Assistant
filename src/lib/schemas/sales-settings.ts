import { z } from "zod";

export const salesSettingsSchema = z.object({
  promotionalFirstMonthPrice: z.coerce
    .number()
    .min(0, "Valor promocional nao pode ser negativo."),
});
