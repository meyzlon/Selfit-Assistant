import { z } from "zod";

function nonNegativeNumber(label: string) {
  return z.coerce.number().min(0, `${label} nao pode ser negativo.`);
}

export const commissionMonthlyReportSchema = z.object({
  month: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}$/, "Mes invalido. Use YYYY-MM."),
  revenueReceived: nonNegativeNumber("Faturamento recebido"),
  recoveredAmount: nonNegativeNumber("Valor recuperado"),
  delinquencyPercent: z.coerce
    .number()
    .min(0, "Inadimplencia deve estar entre 0 e 100.")
    .max(100, "Inadimplencia deve estar entre 0 e 100."),
  npsScore: z.coerce
    .number()
    .min(0, "NPS deve estar entre 0 e 100.")
    .max(100, "NPS deve estar entre 0 e 100."),
  npsResponseRate: z.coerce
    .number()
    .min(0, "Resposta NPS deve estar entre 0 e 100.")
    .max(100, "Resposta NPS deve estar entre 0 e 100."),
});

export type CommissionMonthlyReportPayload = z.infer<
  typeof commissionMonthlyReportSchema
>;
