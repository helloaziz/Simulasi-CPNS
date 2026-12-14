import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  SLO_TARGETS,
  calculateErrorBudgetMinutes,
  checkSlidingWindowLimit,
} from "../src/lib/observability";
import {
  SKD_PASSING_GRADES,
  calculateSkdSkbFinalScore,
  calculateTkpDistribution,
  estimateRequiredSkbScore,
  evaluateSkdAttempt,
  rankSkdCandidates,
  scoreQuestion,
} from "../src/lib/scoring";

describe("SRE Observability & Error Budget Math", () => {
  it("calculates 30-day error budget accurately", () => {
    assert.equal(calculateErrorBudgetMinutes(99.9, 30), 43.2);
    assert.equal(calculateErrorBudgetMinutes(99.5, 30), 216);
    assert.equal(SLO_TARGETS.length, 3);
  });

  it("enforces sliding-window rate limits", () => {
    const key = `test-client-${Date.now()}`;
    assert.equal(checkSlidingWindowLimit(key, 2, 60_000).allowed, true);
    assert.equal(checkSlidingWindowLimit(key, 2, 60_000).allowed, true);
    const blocked = checkSlidingWindowLimit(key, 2, 60_000);
    assert.equal(blocked.allowed, false);
    assert.equal(blocked.remaining, 0);
  });
});

describe("SKD CPNS BKN Scoring Engine", () => {
  it("scores TWK, TIU, and TKP according to BKN rules", () => {
    assert.equal(
      scoreQuestion({ category: "TWK", selectedOption: "A", correctOption: "A" }),
      5
    );
    assert.equal(
      scoreQuestion({ category: "TIU", selectedOption: "B", correctOption: "D" }),
      0
    );
    assert.equal(
      scoreQuestion({
        category: "TKP",
        selectedOption: "C",
        optionScores: { A: 2, B: 3, C: 5, D: 4, E: 1 },
      }),
      5
    );
  });

  it("requires all three subtests to meet passing grades", () => {
    const passedAll = evaluateSkdAttempt([
      ...Array.from({ length: 13 }, () => ({
        category: "TWK" as const,
        selectedOption: "A",
        correctOption: "A",
      })),
      ...Array.from({ length: 16 }, () => ({
        category: "TIU" as const,
        selectedOption: "A",
        correctOption: "A",
      })),
      ...Array.from({ length: 34 }, () => ({
        category: "TKP" as const,
        selectedOption: "A",
        optionScores: { A: 5 },
      })),
    ]);

    assert.equal(passedAll.twk, SKD_PASSING_GRADES.TWK);
    assert.equal(passedAll.tiu, SKD_PASSING_GRADES.TIU);
    assert.equal(passedAll.tkp, 170);
    assert.equal(passedAll.passedAll, true);
  });

  it("computes TKP 1-5 point distribution and ignores non-TKP items", () => {
    const scores = { A: 5, B: 4, C: 3, D: 2, E: 1 };
    const dist = calculateTkpDistribution([
      { category: "TWK", selectedOption: "A", correctOption: "A" },
      { category: "TKP", selectedOption: "A", optionScores: scores },
      { category: "TKP", selectedOption: "B", optionScores: scores },
      { category: "TKP", selectedOption: "C", optionScores: scores },
      { category: "TKP", selectedOption: "D", optionScores: scores },
      { category: "TKP", selectedOption: "E", optionScores: scores },
      { category: "TKP", selectedOption: null, optionScores: scores },
    ]);

    assert.deepEqual(dist.counts, { 5: 1, 4: 1, 3: 1, 2: 1, 1: 1, 0: 1 });
    assert.equal(dist.totalQuestions, 6);
    assert.equal(dist.earnedScore, 15);
    assert.equal(dist.maxPossibleScore, 30);
    assert.equal(dist.averageScore, 2.5);
  });

  it("ranks SKD candidates with BKN tie-breaker order and completion time", () => {
    const ranked = rankSkdCandidates([
      { id: "A", total: 400, tkp: 180, tiu: 120, twk: 100, durationSeconds: 5400 },
      { id: "E", total: 400, tkp: 190, tiu: 115, twk: 95, durationSeconds: null },
      { id: "B", total: 400, tkp: 190, tiu: 110, twk: 100, durationSeconds: 5900 },
      { id: "C", total: 400, tkp: 190, tiu: 115, twk: 95, durationSeconds: 5950 },
      { id: "D", total: 400, tkp: 190, tiu: 115, twk: 95, durationSeconds: 5000 },
      { id: "TOP", total: 420, tkp: 170, tiu: 130, twk: 120, durationSeconds: 6000 },
    ]);

    assert.deepEqual(
      ranked.map((r) => r.id),
      ["TOP", "D", "C", "E", "B", "A"]
    );
  });

  it("calculates SKD + SKB integration score and required SKB target", () => {
    const finalRes = calculateSkdSkbFinalScore({
      skdScore: 440,
      skbScore: 75,
      skdWeightPercent: 40,
    });
    assert.equal(finalRes.skdNormalized, 80);
    assert.equal(finalRes.skdContribution, 32);
    assert.equal(finalRes.skbContribution, 45);
    assert.equal(finalRes.finalScore, 77);

    const reqOk = estimateRequiredSkbScore({
      skdScore: 440,
      targetFinalScore: 77,
      skdWeightPercent: 40,
    });
    assert.equal(reqOk.requiredSkbPercent, 75);
    assert.equal(reqOk.requiredSkbRaw, 75);
    assert.equal(reqOk.reachable, true);
    assert.equal(reqOk.alreadyAchieved, false);

    const reqImpossible = estimateRequiredSkbScore({
      skdScore: 440,
      targetFinalScore: 95,
      skdWeightPercent: 40,
    });
    assert.equal(reqImpossible.reachable, false);
    assert.equal(reqImpossible.requiredSkbPercent, 105);

    const reqAchieved = estimateRequiredSkbScore({
      skdScore: 550,
      targetFinalScore: 30,
      skdWeightPercent: 40,
    });
    assert.equal(reqAchieved.alreadyAchieved, true);
    assert.equal(reqAchieved.requiredSkbPercent, 0);
  });
});
