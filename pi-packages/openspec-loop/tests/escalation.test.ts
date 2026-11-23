import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildEscalationPrompt } from "../src/core/escalation.ts";

describe("escalation prompt builder", () => {
  it("includes task description, diff, gate error, and instruction", () => {
    const prompt = buildEscalationPrompt(
      "Implement cache module",
      "diff --git a/src/cache.ts\n+export function cache() {}",
      "FAIL: test cache.get returns stored value\nExpected 'v' but got undefined",
      1,
    );

    assert.ok(prompt.includes("Implement cache module"), "should include task description");
    assert.ok(prompt.includes("cache() {}"), "should include previous diff");
    assert.ok(prompt.includes("Expected 'v' but got undefined"), "should include gate error");
    assert.ok(
      prompt.includes("previous attempt") || prompt.includes("failed") || prompt.includes("mistake"),
      "should instruct not to repeat the mistake",
    );
  });

  it("truncates diff to 200 lines", () => {
    const longDiff = Array.from({ length: 300 }, (_, i) => `+line ${i}`).join("\n");
    const prompt = buildEscalationPrompt("Some task", longDiff, "FAIL: tests", 1);

    const diffSection = prompt.split("```")[1] || prompt;
    const lineCount = diffSection.split("\n").length;
    assert.ok(lineCount <= 210, `diff should be truncated, got ${lineCount} lines`);
  });

  it("includes ladder position info", () => {
    const prompt = buildEscalationPrompt("Task X", "diff", "error", 2);
    assert.ok(
      prompt.includes("attempt") || prompt.includes("escalat") || prompt.includes("model"),
      "should reference escalation context",
    );
  });
});
