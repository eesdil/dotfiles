const MAX_DIFF_LINES = 200;

/**
 * Build an escalation prompt for a stronger model after a weaker model failed.
 * Includes the task description, the previous attempt's diff, gate failure output,
 * and instructions to not repeat the same mistake.
 */
export function buildEscalationPrompt(
  taskDescription: string,
  diff: string,
  gateError: string,
  ladderIndex: number,
): string {
  // Truncate diff to MAX_DIFF_LINES
  const diffLines = diff.split("\n");
  const truncatedDiff =
    diffLines.length > MAX_DIFF_LINES
      ? diffLines.slice(0, MAX_DIFF_LINES).join("\n") + `\n... (truncated, ${diffLines.length - MAX_DIFF_LINES} more lines)`
      : diff;

  return [
    `## Task`,
    ``,
    taskDescription,
    ``,
    `## Previous Attempt (failed — escalation #${ladderIndex})`,
    ``,
    `A previous attempt with a simpler model failed. Learn from this failure and implement correctly.`,
    ``,
    `### What was tried:`,
    "```diff",
    truncatedDiff,
    "```",
    ``,
    `### Why it failed (gate error):`,
    "```",
    gateError,
    "```",
    ``,
    `## Instructions`,
    ``,
    `Implement the task correctly. Do NOT repeat the same mistake from the previous attempt.`,
    `The gate failure above tells you exactly what went wrong — fix that specific issue.`,
    `Mark the task checkbox as done when complete.`,
  ].join("\n");
}
