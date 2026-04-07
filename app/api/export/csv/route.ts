import { NextResponse } from "next/server";

import { unauthorized } from "@/lib/api";
import { getSessionUser } from "@/lib/auth/session";
import { toCsv } from "@/lib/csv";
import { parseReportPeriod } from "@/lib/report-period";
import { getDetailedReportByRange } from "@/lib/reports-service";

export async function GET(request: Request) {
  const session = await getSessionUser();
  if (!session) return unauthorized();

  const { searchParams } = new URL(request.url);
  const period = parseReportPeriod(searchParams);
  const report = await getDetailedReportByRange(session, {
    startDateKey: period.startDateKey,
    endDateKey: period.endDateKey,
  });

  const rows: Array<Array<string | number>> = [
    [
      "Data",
      "Colaborador",
      "Email",
      "Atendimentos Presenciais",
      "Atendimento WhatsApp",
      "Light",
      "Plus",
      "Mega Plus",
      "Light Mensal",
      "Plus Mensal",
      "Desconto Plus",
      "Desconto Mega Plus",
      "Planos Vendidos",
      "Day Use Vendidos",
      "Cancelamentos",
      "Inscricoes Gympass",
      "Acoes Recuperacao",
      "Valor Acao Recuperacao",
      "Valor Recuperado",
      "Faturamento",
      "Observacoes",
    ],
    ...report.rows.map((row) => [
      row.date,
      row.collaborator,
      row.email,
      row.visitsPresential,
      row.whatsappSalesChats,
      row.lightPlansSold,
      row.plusPlansSold,
      row.megaPlusPlansSold,
      row.lightMonthlyPlansSold,
      row.plusMonthlyPlansSold,
      row.plusDiscountApplied,
      row.megaDiscountApplied,
      row.plansSold,
      row.dayuseSold,
      row.cancellations,
      row.gympassSignups,
      row.recoveryActionsCount,
      row.recoveryActionUnitValue,
      row.recoveryActionsRevenue,
      row.totalRevenue,
      row.notes,
    ]),
    [],
    [
      "Totais consolidados",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
    ],
    ["Atendimentos Presenciais", report.totals.visitsPresential],
    ["Atendimento WhatsApp", report.totals.whatsappSalesChats],
    ["Light vendidos", report.totals.lightPlansSold],
    ["Plus vendidos", report.totals.plusPlansSold],
    ["Mega Plus vendidos", report.totals.megaPlusPlansSold],
    ["Light Mensal vendidos", report.totals.lightMonthlyPlansSold],
    ["Plus Mensal vendidos", report.totals.plusMonthlyPlansSold],
    ["Desconto Plus aplicado", report.totals.plusDiscountApplied],
    ["Desconto Mega Plus aplicado", report.totals.megaDiscountApplied],
    ["Planos vendidos", report.totals.plansSold],
    ["Day Use vendidos", report.totals.dayuseSold],
    ["Cancelamentos", report.totals.cancellations],
    ["Inscricoes Gympass", report.totals.gympassSignups],
    ["Acoes de recuperacao", report.totals.recoveryActionsCount],
    ["Valor recuperado", report.totals.recoveryActionsRevenue],
    ["Faturamento", report.totals.totalRevenue],
  ];

  const csv = toCsv(rows);
  const fileSuffix =
    period.period === "all"
      ? "todo-periodo"
      : period.period === "day"
        ? period.dayKey
        : period.period === "week"
          ? period.weekKey
          : period.period === "month"
            ? period.monthKey
            : `${period.rangeStartKey}_a_${period.rangeEndKey}`;
  const filename = `relatorio-${fileSuffix}.csv`;

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename=\"${filename}\"`,
    },
  });
}
