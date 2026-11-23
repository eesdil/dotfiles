/**
 * Parse and format user-authored hunk review comments.
 * Defensive against variations in the `hunk session comment list --json` shape.
 */

export interface HunkComment {
  file: string;
  line?: number;
  side?: "old" | "new";
  summary: string;
  rationale?: string;
}

function pickNumber(...vals: unknown[]): number | undefined {
  for (const v of vals) {
    if (typeof v === "number" && Number.isFinite(v)) return v;
  }
  return undefined;
}

function pickString(...vals: unknown[]): string {
  for (const v of vals) {
    if (typeof v === "string" && v.trim()) return v;
  }
  return "";
}

/**
 * Extract user comments from the JSON emitted by
 * `hunk session comment list --repo . --type user --json`.
 * Tolerates top-level array, {comments:[...]}, {result:[...]}, {result:{comments:[...]}}.
 */
export function parseUserComments(stdout: string): HunkComment[] {
  let data: unknown;
  try {
    data = JSON.parse(stdout.trim() || "null");
  } catch {
    return [];
  }
  if (!data) return [];

  const asRecord = data as Record<string, unknown>;
  const resultRecord = asRecord.result as Record<string, unknown> | undefined;
  const raw: unknown[] = Array.isArray(data)
    ? data
    : Array.isArray(asRecord.comments)
      ? (asRecord.comments as unknown[])
      : Array.isArray(asRecord.result)
        ? (asRecord.result as unknown[])
        : Array.isArray(resultRecord?.comments)
          ? (resultRecord!.comments as unknown[])
          : [];

  const out: HunkComment[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const c = item as Record<string, unknown>;
    const file = pickString(c.filePath, c.file, c.path);
    const summary = pickString(c.summary, c.text, c.body, c.message);
    if (!file && !summary) continue;

    const newLine = pickNumber(c.newLine, c.new_line);
    const oldLine = pickNumber(c.oldLine, c.old_line);
    const line = newLine ?? oldLine;
    const side: "old" | "new" | undefined =
      newLine !== undefined ? "new" : oldLine !== undefined ? "old" : undefined;

    out.push({
      file,
      line,
      side,
      summary,
      rationale: pickString(c.rationale) || undefined,
    });
  }
  return out;
}

/**
 * Format comments into an actionable follow-up feedback block for the agent.
 */
export function formatFeedback(comments: HunkComment[]): string {
  const lines: string[] = ["Review feedback from hunk — address each comment:", ""];
  for (const c of comments) {
    const loc = c.line !== undefined ? `${c.file}:${c.line}` : c.file || "(unknown file)";
    lines.push(`  ${loc}`);
    lines.push(`    > ${c.summary}`);
    if (c.rationale) lines.push(`      (${c.rationale})`);
  }
  lines.push("", "Resolve these comments, then I can re-review with /review.");
  return lines.join("\n");
}
