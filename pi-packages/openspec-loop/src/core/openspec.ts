import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { loadTasks } from "./tasks.js";
import type { ChangeState, HarnessAdapter } from "./types.js";

interface OpenspecListItem {
  name?: string;
  id?: string;
}

function parseJsonSafe(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

async function tryOpenspec(adapter: HarnessAdapter, args: string[]): Promise<unknown | null> {
  const result = await adapter.exec("openspec", args, { timeoutMs: 30_000 });
  if (result.code !== 0) return null;
  return parseJsonSafe(result.stdout);
}

function listChangesFromFs(cwd: string): string[] {
  const dir = join(cwd, "openspec", "changes");
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name !== "archive")
    .map((d) => d.name)
    .sort();
}

export async function resolveChangeName(
  adapter: HarnessAdapter,
  configured: string,
): Promise<{ change: string | null; candidates: string[]; error?: string }> {
  if (configured && configured !== "auto") {
    return { change: configured, candidates: [configured] };
  }

  const json = await tryOpenspec(adapter, ["list", "--json"]);
  let candidates: string[] = [];

  if (json && typeof json === "object") {
    const items = Array.isArray(json)
      ? json
      : Array.isArray((json as { changes?: unknown }).changes)
        ? ((json as { changes: OpenspecListItem[] }).changes)
        : [];
    candidates = items
      .map((item) => {
        if (typeof item === "string") return item;
        if (item && typeof item === "object") {
          return (item as OpenspecListItem).name || (item as OpenspecListItem).id || "";
        }
        return "";
      })
      .filter(Boolean);
  }

  if (candidates.length === 0) {
    candidates = listChangesFromFs(adapter.cwd);
  }

  if (candidates.length === 0) {
    return { change: null, candidates, error: "No active OpenSpec changes found." };
  }
  if (candidates.length === 1) {
    return { change: candidates[0], candidates };
  }
  return { change: null, candidates };
}

export function findTasksPath(cwd: string, change: string): string | null {
  const candidates = [
    join(cwd, "openspec", "changes", change, "tasks.md"),
    join(cwd, "openspec", "changes", change, "Tasks.md"),
  ];
  for (const p of candidates) {
    if (existsSync(p)) return p;
  }
  return null;
}

export async function loadChangeState(adapter: HarnessAdapter, change: string): Promise<ChangeState> {
  const tasksPath = findTasksPath(adapter.cwd, change);
  const tasks = tasksPath ? loadTasks(tasksPath) : [];
  const complete = tasks.filter((t) => t.done).length;
  const total = tasks.length;
  return {
    change,
    tasksPath,
    tasks,
    remaining: total - complete,
    complete,
    total,
  };
}

export function buildApplyPrompt(state: ChangeState, oneTaskPerTurn: boolean): string {
  const next = state.tasks.find((t) => !t.done);
  const tasksHint = state.tasksPath
    ? `Track progress in \`${state.tasksPath}\` (check boxes as you finish).`
    : "No tasks.md found; use OpenSpec change artifacts.";

  if (!next) {
    return [
      `OpenSpec change \`${state.change}\` has no remaining unchecked tasks.`,
      tasksHint,
      "If work remains outside the checklist, say so. Otherwise summarize and stop.",
    ].join("\n");
  }

  if (oneTaskPerTurn) {
    return [
      `You are implementing OpenSpec change \`${state.change}\`.`,
      tasksHint,
      "",
      "Implement ONLY this next unchecked task, then stop:",
      `- [ ] ${next.text}`,
      "",
      "Keep the change minimal and scoped to this task.",
      "When done, mark the checkbox `[x]` in tasks.md and stop.",
    ].join("\n");
  }

  return [
    `You are implementing OpenSpec change \`${state.change}\`.`,
    tasksHint,
    "",
    `Progress: ${state.complete}/${state.total} complete, ${state.remaining} remaining.`,
    "Work through remaining unchecked tasks. Mark each `[x]` when finished.",
    "Prefer small, verifiable steps.",
  ].join("\n");
}

/**
 * Context package for an OpenSpec change — loaded once, passed to each fresh implementer session.
 */
export interface ChangeContext {
  design: string | null;
  specs: { name: string; content: string }[];
  tasksOverview: string;
  completedTasks: string[];
  /** Application context files (architecture docs, key files) loaded from config.context_files */
  appContext: { path: string; content: string }[];
}

/**
 * Load the full change context (design + specs + task overview).
 * Call once at loop start or cache across ticks.
 */
export function loadChangeContext(cwd: string, change: string, contextFiles: string[] = []): ChangeContext {
  const changeDir = join(cwd, "openspec", "changes", change);

  // Load design.md
  const designPath = join(changeDir, "design.md");
  const design = existsSync(designPath) ? readFileSync(designPath, "utf8") : null;

  // Load all specs
  const specsDir = join(changeDir, "specs");
  const specs: { name: string; content: string }[] = [];
  if (existsSync(specsDir)) {
    const walk = (dir: string, prefix = "") => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (entry.isDirectory()) {
          walk(join(dir, entry.name), `${prefix}${entry.name}/`);
        } else if (entry.name.endsWith(".md")) {
          const content = readFileSync(join(dir, entry.name), "utf8");
          specs.push({ name: `${prefix}${entry.name}`, content });
        }
      }
    };
    walk(specsDir);
  }

  // Load tasks.md for overview
  const tasksPath = findTasksPath(cwd, change);
  const tasksOverview = tasksPath ? readFileSync(tasksPath, "utf8") : "";
  const tasks = tasksPath ? loadTasks(tasksPath) : [];
  const completedTasks = tasks.filter((t) => t.done).map((t) => t.text);

  // Load application context files
  const appContext: { path: string; content: string }[] = [];
  for (const relPath of contextFiles) {
    const absPath = join(cwd, relPath);
    if (existsSync(absPath)) {
      try {
        const content = readFileSync(absPath, "utf8");
        appContext.push({ path: relPath, content });
      } catch {
        // skip unreadable files
      }
    }
  }

  return { design, specs, tasksOverview, completedTasks, appContext };
}

/**
 * Build a rich prompt for a fresh implementer session.
 * Includes all context the implementer needs without re-exploring the codebase.
 */
export function buildContextualApplyPrompt(
  state: ChangeState,
  context: ChangeContext,
  oneTaskPerTurn: boolean,
): string {
  const next = state.tasks.find((t) => !t.done);
  if (!next) {
    return buildApplyPrompt(state, oneTaskPerTurn);
  }

  const tasksHint = state.tasksPath
    ? `Track progress in \`${state.tasksPath}\` (check boxes as you finish).`
    : "";

  const sections: string[] = [];

  // Header
  sections.push(
    `You are implementing OpenSpec change \`${state.change}\`.`,
    tasksHint,
    "",
  );

  // Application context (architecture docs, key files)
  if (context.appContext.length > 0) {
    sections.push("## Application Context", "");
    for (const file of context.appContext) {
      sections.push(`### ${file.path}`, "", file.content, "");
    }
  }

  // Design context
  if (context.design) {
    sections.push(
      "## Design",
      "",
      context.design,
      "",
    );
  }

  // Relevant specs (include all — they're typically small)
  if (context.specs.length > 0) {
    sections.push("## Specs", "");
    for (const spec of context.specs) {
      sections.push(`### ${spec.name}`, "", spec.content, "");
    }
  }

  // Progress so far
  if (context.completedTasks.length > 0) {
    sections.push(
      "## Completed tasks (for context, already done)",
      "",
      ...context.completedTasks.map((t) => `- [x] ${t}`),
      "",
    );
  }

  // The actual task
  sections.push(
    "## Your task",
    "",
    `Implement ONLY this task:`,
    `- [ ] ${next.text}`,
    "",
    "Keep the change minimal and scoped to this task.",
    "When done, mark the checkbox `[x]` in tasks.md and stop.",
  );

  return sections.join("\n");
}
