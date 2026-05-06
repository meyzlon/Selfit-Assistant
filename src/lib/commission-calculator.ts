import {
  formatMonthKey,
  getMonthBounds,
  getTodayKeyInSaoPaulo,
  parseDateKey,
} from "@/lib/date-utils";

export type CommissionInputs = {
  revenueReceived: number;
  recoveredAmount: number;
  delinquencyPercent: number;
  npsScore: number;
  npsResponseRate: number;
};

export type RevenueBand = {
  label: string;
  rate: number;
  minRevenue: number;
  maxRevenueExclusive: number | null;
};

export type MultiplierRule = {
  label: string;
  multiplier: number;
};

export type NpsRule = MultiplierRule & {
  eligibleByResponseRate: boolean;
};

type NextBand = {
  currentBand: RevenueBand;
  nextBand: RevenueBand | null;
  amountToNextBand: number;
  progressToNextBandPercent: number;
};

export type CommissionBreakdown = {
  inputs: {
    revenueReceived: number;
    recoveredAmount: number;
    delinquencyPercent: number;
    npsScore: number;
    npsResponseRate: number;
  };
  revenueBand: RevenueBand;
  nextBand: NextBand;
  recoveryRule: {
    threshold: number;
    eligible: boolean;
    bonusRate: number;
    amountRecoveredMissingForEligibility: number;
  };
  delinquencyRule: MultiplierRule;
  npsRule: NpsRule;
  values: {
    baseCommission: number;
    recoveryCommission: number;
    subtotalBeforeAdjustments: number;
    delinquencyImpact: number;
    subtotalAfterDelinquency: number;
    npsImpact: number;
    totalCommission: number;
    totalAdjustmentImpact: number;
  };
};

export type MonthlyCommissionProjection = {
  monthKey: string;
  monthStatus: "past" | "current" | "future";
  daysInMonth: number;
  daysElapsed: number;
  daysRemaining: number;
  paceMultiplier: number;
  current: CommissionBreakdown;
  projected: CommissionBreakdown;
};

const REVENUE_BANDS: RevenueBand[] = [
  {
    label: "R$ 300 mil+",
    rate: 0.01,
    minRevenue: 300000,
    maxRevenueExclusive: null,
  },
  {
    label: "R$ 260 mil a R$ 299,9 mil",
    rate: 0.007,
    minRevenue: 260000,
    maxRevenueExclusive: 300000,
  },
  {
    label: "R$ 240 mil a R$ 259,9 mil",
    rate: 0.005,
    minRevenue: 240000,
    maxRevenueExclusive: 260000,
  },
  {
    label: "R$ 230 mil a R$ 239,9 mil",
    rate: 0.003,
    minRevenue: 230000,
    maxRevenueExclusive: 240000,
  },
  {
    label: "Abaixo de R$ 230 mil",
    rate: 0,
    minRevenue: 0,
    maxRevenueExclusive: 230000,
  },
];

function toMoney(value: number) {
  return Number(value.toFixed(2));
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function getRevenueBand(revenueReceived: number): RevenueBand {
  for (const band of REVENUE_BANDS) {
    if (revenueReceived >= band.minRevenue) {
      return band;
    }
  }

  return REVENUE_BANDS[REVENUE_BANDS.length - 1];
}

function getNextBand(revenueReceived: number): NextBand {
  const currentBand = getRevenueBand(revenueReceived);
  const thresholdsAscending = [...REVENUE_BANDS]
    .map((band) => band.minRevenue)
    .filter((value) => value > 0)
    .sort((a, b) => a - b);
  const nextThreshold = thresholdsAscending.find(
    (threshold) => threshold > revenueReceived,
  );
  const nextBand = nextThreshold
    ? REVENUE_BANDS.find((band) => band.minRevenue === nextThreshold) ?? null
    : null;
  const floor = currentBand.minRevenue;
  const progressRange = nextThreshold != null ? nextThreshold - floor : 0;
  const progress =
    nextThreshold == null
      ? 100
      : progressRange <= 0
        ? 0
        : ((revenueReceived - floor) / progressRange) * 100;

  return {
    currentBand,
    nextBand,
    amountToNextBand:
      nextThreshold == null ? 0 : Math.max(0, nextThreshold - revenueReceived),
    progressToNextBandPercent: Number(clamp(progress, 0, 100).toFixed(2)),
  };
}

export function getDelinquencyRule(delinquencyPercent: number): MultiplierRule {
  if (delinquencyPercent <= 8) {
    return { label: "Ate 8% (normal)", multiplier: 1 };
  }
  if (delinquencyPercent <= 9.5) {
    return { label: "8% a 9,5% (-10%)", multiplier: 0.9 };
  }
  if (delinquencyPercent <= 11) {
    return { label: "9,5% a 11% (-25%)", multiplier: 0.75 };
  }
  return { label: "Acima de 11% (-50%)", multiplier: 0.5 };
}

export function getNpsRule(
  npsScore: number,
  npsResponseRate: number,
): NpsRule {
  if (npsResponseRate < 20) {
    return {
      label: "Abaixo de 20% de respostas (NPS neutro)",
      multiplier: 1,
      eligibleByResponseRate: false,
    };
  }

  if (npsScore >= 75) {
    return {
      label: "NPS >= 75 (+10%)",
      multiplier: 1.1,
      eligibleByResponseRate: true,
    };
  }
  if (npsScore >= 65) {
    return {
      label: "NPS 65 a 74 (normal)",
      multiplier: 1,
      eligibleByResponseRate: true,
    };
  }
  if (npsScore >= 55) {
    return {
      label: "NPS 55 a 64 (-10%)",
      multiplier: 0.9,
      eligibleByResponseRate: true,
    };
  }

  return {
    label: "NPS < 55 (-20%)",
    multiplier: 0.8,
    eligibleByResponseRate: true,
  };
}

export function calculateCommission(inputs: CommissionInputs): CommissionBreakdown {
  const revenueReceived = Math.max(0, inputs.revenueReceived);
  const recoveredAmount = Math.max(0, inputs.recoveredAmount);
  const delinquencyPercent = clamp(inputs.delinquencyPercent, 0, 100);
  const npsScore = clamp(inputs.npsScore, 0, 100);
  const npsResponseRate = clamp(inputs.npsResponseRate, 0, 100);

  const revenueBand = getRevenueBand(revenueReceived);
  const nextBand = getNextBand(revenueReceived);
  const delinquencyRule = getDelinquencyRule(delinquencyPercent);
  const npsRule = getNpsRule(npsScore, npsResponseRate);

  const recoveryRule = {
    threshold: 6000,
    bonusRate: 0.1,
    eligible: recoveredAmount > 6000,
    amountRecoveredMissingForEligibility: Math.max(0, 6000 - recoveredAmount),
  };

  const baseCommission = revenueReceived * revenueBand.rate;
  const recoveryCommission = recoveryRule.eligible
    ? recoveredAmount * recoveryRule.bonusRate
    : 0;
  const subtotalBeforeAdjustments = baseCommission + recoveryCommission;
  const subtotalAfterDelinquency =
    subtotalBeforeAdjustments * delinquencyRule.multiplier;
  const totalCommission = subtotalAfterDelinquency * npsRule.multiplier;

  const delinquencyImpact = subtotalAfterDelinquency - subtotalBeforeAdjustments;
  const npsImpact = totalCommission - subtotalAfterDelinquency;
  const totalAdjustmentImpact = delinquencyImpact + npsImpact;

  return {
    inputs: {
      revenueReceived: toMoney(revenueReceived),
      recoveredAmount: toMoney(recoveredAmount),
      delinquencyPercent: Number(delinquencyPercent.toFixed(2)),
      npsScore: Number(npsScore.toFixed(2)),
      npsResponseRate: Number(npsResponseRate.toFixed(2)),
    },
    revenueBand,
    nextBand,
    recoveryRule,
    delinquencyRule,
    npsRule,
    values: {
      baseCommission: toMoney(baseCommission),
      recoveryCommission: toMoney(recoveryCommission),
      subtotalBeforeAdjustments: toMoney(subtotalBeforeAdjustments),
      delinquencyImpact: toMoney(delinquencyImpact),
      subtotalAfterDelinquency: toMoney(subtotalAfterDelinquency),
      npsImpact: toMoney(npsImpact),
      totalCommission: toMoney(totalCommission),
      totalAdjustmentImpact: toMoney(totalAdjustmentImpact),
    },
  };
}

export function calculateMonthlyCommissionProjection(input: {
  monthKey: string;
  revenueReceived: number;
  recoveredAmount: number;
  delinquencyPercent: number;
  npsScore: number;
  npsResponseRate: number;
  todayKey?: string;
}): MonthlyCommissionProjection {
  const { daysInMonth } = getMonthBounds(input.monthKey);
  const today = parseDateKey(input.todayKey ?? getTodayKeyInSaoPaulo());
  const todayMonthKey = formatMonthKey(today);

  const monthStatus: MonthlyCommissionProjection["monthStatus"] =
    input.monthKey < todayMonthKey
      ? "past"
      : input.monthKey > todayMonthKey
        ? "future"
        : "current";
  const daysElapsed =
    monthStatus === "past"
      ? daysInMonth
      : monthStatus === "current"
        ? Math.min(daysInMonth, today.getUTCDate())
        : 0;
  const daysRemaining = Math.max(0, daysInMonth - daysElapsed);
  const paceMultiplier =
    monthStatus === "current" && daysElapsed > 0 ? daysInMonth / daysElapsed : 1;

  const projectedRevenue =
    monthStatus === "current" ? input.revenueReceived * paceMultiplier : input.revenueReceived;
  const projectedRecovered =
    monthStatus === "current" ? input.recoveredAmount * paceMultiplier : input.recoveredAmount;

  return {
    monthKey: input.monthKey,
    monthStatus,
    daysInMonth,
    daysElapsed,
    daysRemaining,
    paceMultiplier: Number(paceMultiplier.toFixed(4)),
    current: calculateCommission({
      revenueReceived: input.revenueReceived,
      recoveredAmount: input.recoveredAmount,
      delinquencyPercent: input.delinquencyPercent,
      npsScore: input.npsScore,
      npsResponseRate: input.npsResponseRate,
    }),
    projected: calculateCommission({
      revenueReceived: projectedRevenue,
      recoveredAmount: projectedRecovered,
      delinquencyPercent: input.delinquencyPercent,
      npsScore: input.npsScore,
      npsResponseRate: input.npsResponseRate,
    }),
  };
}
