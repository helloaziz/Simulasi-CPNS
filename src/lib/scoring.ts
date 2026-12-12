export type SkdCategory = "TWK" | "TIU" | "TKP";

export const SKD_PASSING_GRADES: Record<SkdCategory, number> = {
  TWK: 65,
  TIU: 80,
  TKP: 166,
};

export function scoreQuestion(input: {
  category: SkdCategory;
  selectedOption: string | null | undefined;
  correctOption?: string | null;
  optionScores?: Record<string, number> | null;
}): number {
  const choice = input.selectedOption?.trim().toUpperCase();
  if (!choice) return 0;

  if (input.category === "TKP") {
    const raw = input.optionScores?.[choice] ?? 0;
    return Math.max(0, Math.min(5, Number(raw) || 0));
  }

  const answer = input.correctOption?.trim().toUpperCase();
  return answer && choice === answer ? 5 : 0;
}

export function evaluateSkdAttempt(
  items: Array<{
    category: SkdCategory;
    selectedOption: string | null | undefined;
    correctOption?: string | null;
    optionScores?: Record<string, number> | null;
  }>
) {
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
