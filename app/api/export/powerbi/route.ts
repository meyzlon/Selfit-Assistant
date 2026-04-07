import JSZip from "jszip";
import { NextResponse } from "next/server";

import { unauthorized } from "@/lib/api";
import { getSessionUser } from "@/lib/auth/session";
import { toCsv } from "@/lib/csv";
import { parseReportPeriod } from "@/lib/report-period";
import { getDetailedReportByRange } from "@/lib/reports-service";

function buildPowerBiTheme() {
  return {
    name: "Selfit Assistent Dark",
    background: "#0b0b0c",
    foreground: "#f4f4f5",
    tableAccent: "#ffffff",
    dataColors: ["#fafafa", "#d4d4d8", "#a1a1aa", "#71717a", "#52525b"],
    visualStyles: {
      "*": {
        "*": {
          title: [
            {
              color: { solid: { color: "#f4f4f5" } },
              fontFamily: "Segoe UI",
              fontSize: 12,
            },
          ],
          labels: [
            {
              color: { solid: { color: "#f4f4f5" } },
              fontFamily: "Segoe UI",
              fontSize: 11,
            },
          ],
          background: [
            {
              color: { solid: { color: "#17171a" } },
              transparency: 5,
            },
          ],
          border: [
            {
              color: { solid: { color: "#2e2e33" } },
            },
          ],
        },
      },
    },
  };
}

function buildPowerBiGuide(periodLabel: string) {
  return [
    "SELFIT ASSISTENT - KIT POWER BI",
    "",
    `Periodo de referencia: ${periodLabel}`,
    "",
    "1) No Power BI Desktop, clique em 'Obter dados > Texto/CSV'.",
    `2) Importe o arquivo 'selfit-detalhado-${periodLabel}.csv'.`,
    `3) Opcional: importe 'selfit-resumo-${periodLabel}.csv' para visuais prontos de tendencia.`,
    "4) Em Exibir > Temas > Procurar temas, selecione 'selfit-theme-dark.json'.",
    "5) Use os campos de faturamento, planos, cancelamentos e atendimento WhatsApp para dashboards.",
    "",
    "Observacoes:",
    "- Faturamento inclui planos + day use com descontos promocionais aplicados.",
    "- Gympass e quantidade de inscricoes (referencia: 5 Gympass ~= R$ 129,90).",
    "- Acoes de recuperacao usam o valor unitario configurado no Admin.",
  ].join("\n");
}

export async function GET(request: Request) {
  const session = await getSessionUser();
  if (!session) return unauthorized();

  const { searchParams } = new URL(request.url);
  const period = parseReportPeriod(searchParams);
  const report = await getDetailedReportByRange(session, {
    startDateKey: period.startDateKey,
    endDateKey: period.endDateKey,
  });
  const label =
    period.period === "all"
      ? "todo-periodo"
      : period.period === "day"
        ? period.dayKey
        : period.period === "week"
          ? period.weekKey
          : period.period === "month"
            ? period.monthKey
            : `${period.rangeStartKey}_a_${period.rangeEndKey}`;

  const detailedRows: Array<Array<string | number>> = [
    [
      "Data",
      "Colaborador",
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
      "Day Use",
      "Cancelamentos",
      "Gympass",
      "Acoes Recuperacao",
      "Valor Acao Recuperacao",
      "Valor Recuperado",
      "Faturamento",
    ],
    ...report.rows.map((row) => [
      row.date,
      row.collaborator,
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
    ]),
  ];

  const summaryByDate = new Map<
    string,
    {
      date: string;
      plansSold: number;
      cancellations: number;
      gympassSignups: number;
      recoveryActionsCount: number;
      recoveryActionsRevenue: number;
      totalRevenue: number;
      visitsPresential: number;
      whatsappSalesChats: number;
    }
  >();

  for (const row of report.rows) {
    const current = summaryByDate.get(row.date) ?? {
      date: row.date,
      plansSold: 0,
      cancellations: 0,
      gympassSignups: 0,
      recoveryActionsCount: 0,
      recoveryActionsRevenue: 0,
      totalRevenue: 0,
      visitsPresential: 0,
      whatsappSalesChats: 0,
    };

    current.plansSold += row.plansSold;
    current.cancellations += row.cancellations;
    current.gympassSignups += row.gympassSignups;
    current.recoveryActionsCount += row.recoveryActionsCount;
    current.recoveryActionsRevenue += row.recoveryActionsRevenue;
    current.totalRevenue += row.totalRevenue;
    current.visitsPresential += row.visitsPresential;
    current.whatsappSalesChats += row.whatsappSalesChats;
    summaryByDate.set(row.date, current);
  }

  const summaryRows: Array<Array<string | number>> = [
    [
      "Data",
      "Planos Vendidos",
      "Cancelamentos",
      "Gympass",
      "Acoes Recuperacao",
      "Valor Recuperado",
      "Atendimento Presencial",
      "Atendimento WhatsApp",
      "Faturamento",
    ],
    ...[...summaryByDate.values()]
      .sort((a, b) => (a.date < b.date ? -1 : 1))
      .map((row) => [
        row.date,
        row.plansSold,
        row.cancellations,
        row.gympassSignups,
        row.recoveryActionsCount,
        Number(row.recoveryActionsRevenue.toFixed(2)),
        row.visitsPresential,
        row.whatsappSalesChats,
        Number(row.totalRevenue.toFixed(2)),
      ]),
  ];

  const zip = new JSZip();
  zip.file(`selfit-detalhado-${label}.csv`, toCsv(detailedRows));
  zip.file(`selfit-resumo-${label}.csv`, toCsv(summaryRows));
  zip.file("selfit-theme-dark.json", JSON.stringify(buildPowerBiTheme(), null, 2));
  zip.file("README-powerbi.txt", buildPowerBiGuide(label));

  const zipBuffer = await zip.generateAsync({ type: "nodebuffer" });
  const body = new Uint8Array(zipBuffer);
  const filename = `selfit-powerbi-${label}.zip`;

  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename=\"${filename}\"`,
    },
  });
}
