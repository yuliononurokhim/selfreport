import {
  ADULT_EVALUATORS,
  MASTER_ASPECTS,
  RATING_SCORE_MAP,
} from '../data/seedData';
import {
  AdultEvaluatorRole,
  AppState,
  Aspect,
  EvaluatorWeightMap,
  Indicator,
  RatingLevel,
  RoleId,
  StudentAssessmentRecord,
} from '../types/slc';

export interface IndicatorCalculationResult {
  code: string;
  name: string;
  aspectId: string;
  subWeightPercent: number;
  isDisabled: boolean;
  configuredTotalWeight: number;
  numericScore: number | null;
  predicate: string | null;
  isRebalanced: boolean;
  activeEvaluators: {
    role: AdultEvaluatorRole;
    label: string;
    configuredWeight: number;
    effectiveWeight: number;
    ratingLevel: RatingLevel;
    numericValue: number;
  }[];
  missingEvaluators: {
    role: AdultEvaluatorRole;
    label: string;
    configuredWeight: number;
  }[];
  selfScore: RatingLevel | null;
}

export interface AspectCalculationResult {
  aspect: Aspect;
  aspectWeightPercent: number;
  numericScore: number | null;
  predicate: string | null;
  isRebalanced: boolean;
  indicatorResults: IndicatorCalculationResult[];
}

export interface StudentOverallCalculationResult {
  numericScore: number | null;
  predicate: string | null;
  aspectResults: AspectCalculationResult[];
  scoredIndicatorsCount: number;
  enabledIndicatorsCount: number;
}

/**
 * Konversi skor akhir numerik kembali ke predikat sesuai aturan Tahap 2:
 *  4.51 - 5.00 = Exceptional
 *  3.51 - 4.50 = A
 *  2.51 - 3.50 = B
 *  1.51 - 2.50 = C
 *  1.00 - 1.50 = Perlu Pendampingan (di tampilan anak/siswa), tetap Defisit di tampilan guru/admin.
 */
export function scoreToPredicate(score: number, viewerRole: RoleId): string {
  const rounded = Number(score.toFixed(2));
  if (rounded >= 4.51) return 'Exceptional';
  if (rounded >= 3.51) return 'A';
  if (rounded >= 2.51) return 'B';
  if (rounded >= 1.51) return 'C';
  return viewerRole === 'siswa' ? 'Perlu Pendampingan' : 'Defisit';
}

export function getPredicateBadgeStyle(predicate: string | null): {
  bg: string;
  text: string;
  border: string;
} {
  switch (predicate) {
    case 'Exceptional':
      return {
        bg: 'bg-emerald-50',
        text: 'text-emerald-800',
        border: 'border-emerald-200',
      };
    case 'A':
      return {
        bg: 'bg-sky-50',
        text: 'text-sky-800',
        border: 'border-sky-200',
      };
    case 'B':
      return {
        bg: 'bg-amber-50',
        text: 'text-amber-800',
        border: 'border-amber-200',
      };
    case 'C':
      return {
        bg: 'bg-orange-50',
        text: 'text-orange-800',
        border: 'border-orange-200',
      };
    case 'Defisit':
    case 'Perlu Pendampingan':
      return {
        bg: 'bg-rose-50',
        text: 'text-rose-800',
        border: 'border-rose-200',
      };
    default:
      return {
        bg: 'bg-slate-100',
        text: 'text-slate-600',
        border: 'border-slate-200',
      };
  }
}

export function getEvaluatorWeightSum(wMap?: EvaluatorWeightMap): number {
  if (!wMap) return 0;
  return ADULT_EVALUATORS.reduce(
    (sum, item) => sum + (Number(wMap[item.role]) || 0),
    0
  );
}

export function isAdultEvaluatorRole(role: RoleId): role is AdultEvaluatorRole {
  return ADULT_EVALUATORS.some((e) => e.role === role);
}

/**
 * Mengembalikan daftar indikator yang muncul pada form penilaian peran tertentu:
 * Hanya indikator dengan bobot > 0% untuk penilai dewasa tersebut (atau semua indikator aktif jika siswa self-assessment).
 */
export function getAssignedIndicatorsForRole(
  role: RoleId,
  evaluatorWeights: Record<string, EvaluatorWeightMap>
): Indicator[] {
  const allIndicators = MASTER_ASPECTS.flatMap((a) => a.indicators);
  if (role === 'siswa') {
    return allIndicators.filter(
      (ind) => getEvaluatorWeightSum(evaluatorWeights[ind.code]) > 0
    );
  }
  if (!isAdultEvaluatorRole(role)) {
    return allIndicators;
  }
  return allIndicators.filter((ind) => {
    const wMap = evaluatorWeights[ind.code];
    return wMap && (Number(wMap[role]) || 0) > 0;
  });
}

export function calculateIndicatorResult(
  indicator: Indicator,
  subWeightPercent: number,
  evaluatorWeightMap: EvaluatorWeightMap | undefined,
  record: StudentAssessmentRecord | undefined,
  viewerRole: RoleId
): IndicatorCalculationResult {
  const configuredTotalWeight = getEvaluatorWeightSum(evaluatorWeightMap);
  const isDisabled = configuredTotalWeight === 0;
  const selfScore = record?.selfScores?.[indicator.code] ?? null;

  if (isDisabled || !evaluatorWeightMap) {
    return {
      code: indicator.code,
      name: indicator.name,
      aspectId: indicator.aspectId,
      subWeightPercent,
      isDisabled: true,
      configuredTotalWeight,
      numericScore: null,
      predicate: null,
      isRebalanced: false,
      activeEvaluators: [],
      missingEvaluators: [],
      selfScore,
    };
  }

  const activeRaw: {
    role: AdultEvaluatorRole;
    label: string;
    configuredWeight: number;
    ratingLevel: RatingLevel;
    numericValue: number;
  }[] = [];

  const missingEvaluators: {
    role: AdultEvaluatorRole;
    label: string;
    configuredWeight: number;
  }[] = [];

  for (const evaluator of ADULT_EVALUATORS) {
    const w = Number(evaluatorWeightMap[evaluator.role]) || 0;
    if (w <= 0) continue;

    const rating = record?.evaluatorScores?.[evaluator.role]?.[indicator.code];
    if (rating) {
      activeRaw.push({
        role: evaluator.role,
        label: evaluator.label,
        configuredWeight: w,
        ratingLevel: rating,
        numericValue: RATING_SCORE_MAP[rating],
      });
    } else {
      missingEvaluators.push({
        role: evaluator.role,
        label: evaluator.label,
        configuredWeight: w,
      });
    }
  }

  const activeWeightSum = activeRaw.reduce(
    (sum, item) => sum + item.configuredWeight,
    0
  );

  if (activeWeightSum === 0) {
    return {
      code: indicator.code,
      name: indicator.name,
      aspectId: indicator.aspectId,
      subWeightPercent,
      isDisabled: false,
      configuredTotalWeight,
      numericScore: null,
      predicate: null,
      isRebalanced: false,
      activeEvaluators: [],
      missingEvaluators,
      selfScore,
    };
  }

  const isRebalanced = missingEvaluators.length > 0;
  let weightedSum = 0;

  // Auto-Rebalancing: bobot penilai yang belum mengisi didistribusikan proporsional
  const activeEvaluators = activeRaw.map((item) => {
    const effectiveWeight = (item.configuredWeight / activeWeightSum) * 100;
    weightedSum += item.numericValue * (item.configuredWeight / activeWeightSum);
    return {
      ...item,
      effectiveWeight: Number(effectiveWeight.toFixed(1)),
    };
  });

  const numericScore = Number(weightedSum.toFixed(2));
  const predicate = scoreToPredicate(numericScore, viewerRole);

  return {
    code: indicator.code,
    name: indicator.name,
    aspectId: indicator.aspectId,
    subWeightPercent,
    isDisabled: false,
    configuredTotalWeight,
    numericScore,
    predicate,
    isRebalanced,
    activeEvaluators,
    missingEvaluators,
    selfScore,
  };
}

export function calculateAspectResult(
  aspect: Aspect,
  state: AppState,
  studentId: string,
  periodId: string,
  viewerRole: RoleId
): AspectCalculationResult {
  const record = state.assessments.find(
    (a) => a.studentId === studentId && a.periodId === periodId
  );

  const indicatorResults = aspect.indicators.map((ind) =>
    calculateIndicatorResult(
      ind,
      Number(state.indicatorWeights[ind.code]) || 0,
      state.evaluatorWeights[ind.code],
      record,
      viewerRole
    )
  );

  const scoredWithWeight = indicatorResults.filter(
    (res) => !res.isDisabled && res.numericScore !== null && res.subWeightPercent > 0
  );

  const activeSubWeightSum = scoredWithWeight.reduce(
    (sum, item) => sum + item.subWeightPercent,
    0
  );

  let numericScore: number | null = null;
  let predicate: string | null = null;

  if (activeSubWeightSum > 0) {
    const totalWeighted = scoredWithWeight.reduce(
      (sum, item) =>
        sum + (item.numericScore ?? 0) * (item.subWeightPercent / activeSubWeightSum),
      0
    );
    numericScore = Number(totalWeighted.toFixed(2));
    predicate = scoreToPredicate(numericScore, viewerRole);
  }

  const totalEnabledSubWeights = indicatorResults
    .filter((r) => !r.isDisabled)
    .reduce((sum, r) => sum + r.subWeightPercent, 0);

  const isRebalanced =
    indicatorResults.some((r) => r.isRebalanced) ||
    (activeSubWeightSum > 0 && activeSubWeightSum < totalEnabledSubWeights);

  return {
    aspect,
    aspectWeightPercent: Number(state.aspectWeights[aspect.id]) || 0,
    numericScore,
    predicate,
    isRebalanced,
    indicatorResults,
  };
}

export function calculateStudentOverallResult(
  state: AppState,
  studentId: string,
  periodId?: string,
  viewerRole?: RoleId
): StudentOverallCalculationResult {
  const targetPeriod = periodId ?? state.activePeriodId;
  const role: RoleId = viewerRole ?? state.session?.role ?? 'guru_kelas';

  const aspectResults = MASTER_ASPECTS.map((aspect) =>
    calculateAspectResult(aspect, state, studentId, targetPeriod, role)
  );

  const scoredAspects = aspectResults.filter(
    (ar) => ar.numericScore !== null && ar.aspectWeightPercent > 0
  );
  const activeAspectWeightSum = scoredAspects.reduce(
    (sum, ar) => sum + ar.aspectWeightPercent,
    0
  );

  let numericScore: number | null = null;
  let predicate: string | null = null;

  if (activeAspectWeightSum > 0) {
    const sum = scoredAspects.reduce(
      (acc, ar) =>
        acc + (ar.numericScore ?? 0) * (ar.aspectWeightPercent / activeAspectWeightSum),
      0
    );
    numericScore = Number(sum.toFixed(2));
    predicate = scoreToPredicate(numericScore, role);
  }

  const allIndicators = aspectResults.flatMap((ar) => ar.indicatorResults);
  const enabledIndicatorsCount = allIndicators.filter((i) => !i.isDisabled).length;
  const scoredIndicatorsCount = allIndicators.filter(
    (i) => !i.isDisabled && i.numericScore !== null
  ).length;

  return {
    numericScore,
    predicate,
    aspectResults,
    scoredIndicatorsCount,
    enabledIndicatorsCount,
  };
}
