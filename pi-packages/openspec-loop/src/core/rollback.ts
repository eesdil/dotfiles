import type { HarnessAdapter } from "./types.js";

/**
 * Capture the current working tree state (diff + new files) for potential rollback.
 * Returns the combined diff string.
 */
export async function captureWorkingState(adapter: HarnessAdapter): Promise<string> {
  const diffResult = await adapter.shell("git diff HEAD", { timeoutMs: 30_000 });
  const statusResult = await adapter.shell("git status --porcelain", { timeoutMs: 10_000 });

  const parts: string[] = [];
  if (diffResult.stdout.trim()) {
    parts.push(diffResult.stdout.trim());
  }
  if (statusResult.stdout.trim()) {
    // Include list of new/untracked files
    const untracked = statusResult.stdout
      .split("\n")
      .filter((line) => line.startsWith("??") || line.startsWith("A "))
      .map((line) => line.slice(3).trim());
    if (untracked.length > 0) {
      parts.push(`\nNew files:\n${untracked.join("\n")}`);
    }
  }
  return parts.join("\n");
}

/**
 * Rollback the working tree to a clean state (before the failed attempt).
 * Resets tracked file changes and removes untracked files created during the attempt.
 */
export async function rollbackToClean(adapter: HarnessAdapter): Promise<void> {
  // Reset tracked file changes
  await adapter.shell("git checkout -- .", { timeoutMs: 30_000 });
  // Remove untracked files (but not ignored ones)
  await adapter.shell("git clean -fd", { timeoutMs: 30_000 });
}
