export type SkdCategory = "TWK" | "TIU" | "TKP";

export const SKD_PASSING_GRADES: Record<SkdCategory, number> = {
  TWK: 65,
  TIU: 80,
  TKP: 166,
};

export const SKD_MAX_SCORES = {
  TWK: 150,
  TIU: 175,
  TKP: 225,
  TOTAL: 550,
} as const;

export interface SkdScoreItem {
  category: SkdCategory;
  selectedOption: string | null | undefined;
  correctOption?: string | null;
  optionScores?: Record<string, number> | null;
}

export function scoreQuestion(input: SkdScoreItem): number {
  const choice = input.selectedOption?.trim().toUpperCase();
  if (!choice) return 0;

  if (input.category === "TKP") {
    const raw = input.optionScores?.[choice] ?? 0;
    return Math.max(0, Math.min(5, Number(raw) || 0));
  }

  const answer = input.correctOption?.trim().toUpperCase();
  return answer && choice === answer ? 5 : 0;
}

export function evaluateSkdAttempt(items: SkdScoreItem[]) {
  let twk = 0;
  let tiu = 0;
  let tkp = 0;

  for (const item of items) {
    const pts = scoreQuestion(item);
    if (item.category === "TWK") twk += pts;
    else if (item.category === "TIU") tiu += pts;
    else if (item.category === "TKP") tkp += pts;
  }

  const passedTwk = twk >= SKD_PASSING_GRADES.TWK;
  const passedTiu = tiu >= SKD_PASSING_GRADES.TIU;
  const passedTkp = tkp >= SKD_PASSING_GRADES.TKP;

  return {
    twk,
    tiu,
    tkp,
    total: twk + tiu + tkp,
    passedTwk,
    passedTiu,
    passedTkp,
    passedAll: passedTwk && passedTiu && passedTkp,
  };
}

export interface TkpPointDistribution {
  counts: Record<0 | 1 | 2 | 3 | 4 | 5, number>;
  totalQuestions: number;
  earnedScore: number;
  maxPossibleScore: number;
  averageScore: number;
}

export function calculateTkpDistribution(
  items: SkdScoreItem[]
): TkpPointDistribution {
  const counts: Record<0 | 1 | 2 | 3 | 4 | 5, number> = {
    5: 0,
    4: 0,
    3: 0,
    2: 0,
    1: 0,
    0: 0,
  };
  let totalQuestions = 0;
  let earnedScore = 0;

  for (const item of items) {
    if (item.category !== "TKP") continue;
    totalQuestions += 1;
    const pts = Math.round(scoreQuestion(item)) as 0 | 1 | 2 | 3 | 4 | 5;
    counts[pts] = (counts[pts] ?? 0) + 1;
    earnedScore += pts;
  }

  const maxPossibleScore = totalQuestions * 5;
  const averageScore =
    totalQuestions > 0 ? Number((earnedScore / totalQuestions).toFixed(2)) : 0;

  return {
    counts,
    totalQuestions,
    earnedScore,
    maxPossibleScore,
    averageScore,
  };
}

export interface SkdRankCandidate {
  total: number;
  tkp: number;
  tiu: number;
  twk: number;
  durationSeconds?: number | null;
}

/**
 * Urutan tie-breaker SKD standar:
 * Total SKD (desc) -> TKP (desc) -> TIU (desc) -> TWK (desc) -> Durasi (asc).
 */
export function compareSkdTieBreaker(
  a: SkdRankCandidate,
  b: SkdRankCandidate
): number {
  if (b.total !== a.total) return b.total - a.total;
  if (b.tkp !== a.tkp) return b.tkp - a.tkp;
  if (b.tiu !== a.tiu) return b.tiu - a.tiu;
  if (b.twk !== a.twk) return b.twk - a.twk;

  const durA =
    typeof a.durationSeconds === "number" && Number.isFinite(a.durationSeconds)
      ? a.durationSeconds
      : Number.POSITIVE_INFINITY;
  const durB =
    typeof b.durationSeconds === "number" && Number.isFinite(b.durationSeconds)
      ? b.durationSeconds
      : Number.POSITIVE_INFINITY;

  if (durA === durB) return 0;
  return durA - durB;
}

export function rankSkdCandidates<T extends SkdRankCandidate>(
  candidates: T[]
): T[] {
  return [...candidates].sort(compareSkdTieBreaker);
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export interface SkdSkbIntegrationInput {
  skdScore: number;
  skbScore: number;
  skdMax?: number;
  skbMax?: number;
  skdWeightPercent?: number;
}

export interface SkdSkbIntegrationResult {
  skdWeightPercent: number;
  skbWeightPercent: number;
  skdNormalized: number;
  skbNormalized: number;
  skdContribution: number;
  skbContribution: number;
  finalScore: number;
}

export function calculateSkdSkbFinalScore(
  input: SkdSkbIntegrationInput
): SkdSkbIntegrationResult {
  const skdMax =
    input.skdMax && input.skdMax > 0 ? input.skdMax : SKD_MAX_SCORES.TOTAL;
  const skbMax = input.skbMax && input.skbMax > 0 ? input.skbMax : 100;
  const skdWeightPercent = clamp(input.skdWeightPercent ?? 40, 0, 100);
  const skbWeightPercent = 100 - skdWeightPercent;

  const skdNormalized = (clamp(input.skdScore, 0, skdMax) / skdMax) * 100;
  const skbNormalized = (clamp(input.skbScore, 0, skbMax) / skbMax) * 100;
  const skdContribution = skdNormalized * (skdWeightPercent / 100);
  const skbContribution = skbNormalized * (skbWeightPercent / 100);

  return {
    skdWeightPercent,
    skbWeightPercent,
    skdNormalized: Number(skdNormalized.toFixed(2)),
    skbNormalized: Number(skbNormalized.toFixed(2)),
    skdContribution: Number(skdContribution.toFixed(2)),
    skbContribution: Number(skbContribution.toFixed(2)),
    finalScore: Number((skdContribution + skbContribution).toFixed(2)),
  };
}

export interface RequiredSkbResult {
  skdContribution: number;
  requiredSkbPercent: number | null;
  requiredSkbRaw: number | null;
  reachable: boolean;
  alreadyAchieved: boolean;
}

export function estimateRequiredSkbScore(input: {
  skdScore: number;
  targetFinalScore: number;
  skdMax?: number;
  skbMax?: number;
  skdWeightPercent?: number;
}): RequiredSkbResult {
  const skdMax =
    input.skdMax && input.skdMax > 0 ? input.skdMax : SKD_MAX_SCORES.TOTAL;
  const skbMax = input.skbMax && input.skbMax > 0 ? input.skbMax : 100;
  const skdWeightPercent = clamp(input.skdWeightPercent ?? 40, 0, 100);
  const skbWeight = (100 - skdWeightPercent) / 100;
  const target = clamp(input.targetFinalScore, 0, 100);

  const skdNormalized = (clamp(input.skdScore, 0, skdMax) / skdMax) * 100;
  const skdContribution = skdNormalized * (skdWeightPercent / 100);

  if (skbWeight <= 0) {
    const achieved = skdContribution >= target;
    return {
      skdContribution: Number(skdContribution.toFixed(2)),
      requiredSkbPercent: null,
      requiredSkbRaw: null,
      reachable: achieved,
      alreadyAchieved: achieved,
    };
  }

  const rawNeededPct = (target - skdContribution) / skbWeight;
  const alreadyAchieved = rawNeededPct <= 0;
  const reachable = rawNeededPct <= 100;
  const clampedPct = Math.max(0, rawNeededPct);

  return {
    skdContribution: Number(skdContribution.toFixed(2)),
    requiredSkbPercent: Number(clampedPct.toFixed(2)),
    requiredSkbRaw: Number(((clampedPct / 100) * skbMax).toFixed(2)),
    reachable,
    alreadyAchieved,
  };
}
