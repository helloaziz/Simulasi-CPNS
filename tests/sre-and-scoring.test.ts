import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  SLO_TARGETS,
  calculateErrorBudgetMinutes,
  checkSlidingWindowLimit,
} from "../src/lib/observability";
import {
  SKD_PASSING_GRADES,
  evaluateSkdAttempt,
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
});
