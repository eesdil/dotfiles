import { formatGateSummary, runGates } from "./gates.js";
import { buildApplyPrompt, buildContextualApplyPrompt, loadChangeContext, loadChangeState } from "./openspec.js";
import { nextPendingTask } from "./tasks.js";
import { buildEscalationPrompt } from "./escalation.js";
import { captureWorkingState, rollbackToClean } from "./rollback.js";
import type {
  Gate,
  GateRunResult,
  HarnessAdapter,
  LoopConfig,
  LoopMode,
  LoopRuntimeState,
  RunSetup,
  TaskItem,
} from "./types.js";
import type { ChangeContext } from "./openspec.js";

// Cache change context across ticks (design/specs don't change during implementation)
let cachedContext: { change: string; context: ChangeContext } | null = null;

function getChangeContext(cwd: string, change: string, config: LoopConfig, state: { tasks: { done: boolean; text: string }[] }): ChangeContext {
  if (cachedContext && cachedContext.change === change) {
    // Refresh completedTasks from live state (tasks get checked off each tick)
    return {
      ...cachedContext.context,
      completedTasks: state.tasks.filter((t) => t.done).map((t) => t.text),
    };
  }
  const context = loadChangeContext(cwd, change, config.context_files);
  cachedContext = { change, context };
  // Override with live state
  context.completedTasks = state.tasks.filter((t) => t.done).map((t) => t.text);
  return context;
}

export function createRuntimeState(
  mode: LoopMode,
  change: string,
  setup: RunSetup | null = null,
): LoopRuntimeState {
  return {
    mode,
    change,
    iteration: 0,
    active: true,
    stopRetries: 0,
    setup,
    ladderIndex: 0,
    taskAttemptDiff: null,
    taskAttemptError: null,
  };
}

function buildGateFailureFollowUp(gateResult: GateRunResult, mode: LoopMode): string {
  return [
    "openspec-loop blocked stopping: required gates failed.",
    "",
    formatGateSummary(gateResult),
    "",
    gateResult.blockReasons.join("\n\n"),
    "",
    mode === "apply-loop"
      ? "Fix the failures, keep tasks.md accurate, then continue with the current/next task."
      : "Fix the failures before considering the work done. Do not stop until gates pass.",
  ].join("\n");
}

export async function handleStopGate(
  adapter: HarnessAdapter,
  config: LoopConfig,
  runtime: LoopRuntimeState,
): Promise<"allow" | "blocked" | "halted"> {
  if (!runtime.active || runtime.mode !== "stop-gate") return "allow";
  if (config.gates.length === 0) return "allow";

  const maxRetries = config.policy.max_stop_retries ?? 3;
  if (runtime.stopRetries >= maxRetries) {
    adapter.notify(
      `openspec-loop: stop-gate retry limit (${maxRetries}) reached; allowing stop.`,
      "warning",
    );
    runtime.active = false;
    return "allow";
  }

  const gateResult = await runGates(adapter, config.gates);
  if (gateResult.passed) {
    adapter.notify("openspec-loop: gates passed.", "info");
    runtime.active = false;
    runtime.stopRetries = 0;
    return "allow";
  }

  if (config.on_gate_fail === "stop") {
    adapter.notify("openspec-loop: gates failed; stopping session per on_gate_fail=stop.", "error");
    runtime.active = false;
    return "halted";
  }

  if (config.on_gate_fail === "ask") {
    const choice = await adapter.select("Gates failed. What next?", [
      "Keep working (follow-up)",
      "Allow stop anyway",
      "Halt session",
    ]);
    if (choice === "Allow stop anyway") {
      runtime.active = false;
      return "allow";
    }
    if (choice === "Halt session") {
      runtime.active = false;
      return "halted";
    }
  }

  runtime.stopRetries += 1;
  adapter.followUp(buildGateFailureFollowUp(gateResult, "stop-gate"));
  return "blocked";
}

/**
 * Resolve the gate for a specific task.
 * Per-task gate overrides project-wide gate.
 * Returns null if task explicitly opts out (gate: none).
 */
export function resolveTaskGate(task: TaskItem, config: LoopConfig): Gate | null {
  if (task.gate === null) return null; // explicit opt-out
  if (task.gate !== undefined) {
    if (task.gate.type === "shell") {
      return { name: `task-gate`, type: "shell", command: task.gate.command, required: true };
    }
    if (task.gate.type === "agent") {
      return { name: `task-gate`, type: "agent", prompt: task.gate.prompt, required: true };
    }
  }
  // Use first required shell gate from config as default
  const defaultGate = config.gates.find((g) => g.type === "shell" && g.required !== false);
  return defaultGate ?? null;
}

/** Get the effective model ladder from runtime setup or config. */
function getModelLadder(runtime: LoopRuntimeState, config: LoopConfig): string[] {
  return runtime.setup?.model_ladder ?? config.model_ladder ?? [];
}

export async function handleApplyLoopTick(
  adapter: HarnessAdapter,
  config: LoopConfig,
  runtime: LoopRuntimeState,
): Promise<"continue" | "done" | "blocked" | "halted" | "idle"> {
  if (!runtime.active || runtime.mode !== "apply-loop") return "idle";

  if (runtime.iteration >= config.max_iterations) {
    adapter.notify(
      `openspec-loop: max_iterations (${config.max_iterations}) reached.`,
      "warning",
    );
    runtime.active = false;
    return "done";
  }

  const state = await loadChangeState(adapter, runtime.change);
  const pending = nextPendingTask(state.tasks);

  // No tasks file or nothing left — run final gates then finish
  if (!pending) {
    if (config.policy.never_mark_done_without_gates !== false && config.gates.length > 0) {
      const gateResult = await runGates(adapter, config.gates);
      if (!gateResult.passed) {
        if (config.on_gate_fail === "stop") {
          runtime.active = false;
          return "halted";
        }
        const maxRetries = config.policy.max_stop_retries ?? 3;
        if (runtime.stopRetries >= maxRetries) {
          adapter.notify("openspec-loop: final gate retry limit reached.", "warning");
          runtime.active = false;
          return "done";
        }
        runtime.stopRetries += 1;
        adapter.followUp(buildGateFailureFollowUp(gateResult, "apply-loop"));
        return "blocked";
      }
    }
    adapter.notify(`openspec-loop: change \`${runtime.change}\` complete.`, "info");
    runtime.active = false;
    return "done";
  }

  // Resolve the gate for this task
  const taskGate = resolveTaskGate(pending, config);
  const ladder = getModelLadder(runtime, config);

  // Between tasks (not escalation): gate after each completed iteration
  // Only run inter-task gates when ladderIndex is 0 (fresh task, not mid-escalation)
  if (runtime.iteration > 0 && runtime.ladderIndex === 0 && config.gates.length > 0) {
    const gateResult = await runGates(adapter, config.gates);
    if (!gateResult.passed) {
      if (config.on_gate_fail === "stop") {
        runtime.active = false;
        return "halted";
      }
      if (config.on_gate_fail === "ask") {
        const choice = await adapter.select("Gates failed mid-loop. What next?", [
          "Keep fixing (follow-up)",
          "Skip gates and continue tasks",
          "Stop loop",
        ]);
        if (choice === "Stop loop") {
          runtime.active = false;
          return "done";
        }
        if (choice !== "Skip gates and continue tasks") {
          runtime.stopRetries += 1;
          adapter.followUp(buildGateFailureFollowUp(gateResult, "apply-loop"));
          return "blocked";
        }
      } else if (config.on_gate_fail === "continue") {
        // "continue" means: log the failure and proceed to next task
        adapter.notify(
          `Gate failure (continuing): ${gateResult.results?.filter((r: any) => !r.passed).map((r: any) => r.name).join(", ") ?? "unknown"}`,
          "warning",
        );
      } else {
        // "stop" already handled above; this covers unexpected values
        const maxRetries = config.policy.max_stop_retries ?? 3;
        if (runtime.stopRetries >= maxRetries) {
          adapter.notify("openspec-loop: mid-loop gate retry limit reached.", "warning");
          runtime.active = false;
          return "done";
        }
        runtime.stopRetries += 1;
        adapter.followUp(buildGateFailureFollowUp(gateResult, "apply-loop"));
        return "blocked";
      }
    } else {
      runtime.stopRetries = 0;
    }
  }

  // Switch model to current ladder position (if ladder is available)
  if (ladder.length > 0 && runtime.ladderIndex < ladder.length && adapter.setMainModel) {
    const targetModel = ladder[runtime.ladderIndex];
    await adapter.setMainModel(targetModel);
  }

  // Capture working state before the attempt (for potential rollback)
  if (taskGate && ladder.length > 1) {
    const preState = await captureWorkingState(adapter);
    // Store empty pre-state marker; actual diff captured after attempt
    // We capture on the NEXT tick (after agent_end) by comparing
    // The pre-capture is implicit: we snapshot before prompting
  }

  runtime.iteration += 1;

  // Build the prompt: either fresh task or escalation
  let prompt: string;
  if (runtime.ladderIndex > 0 && runtime.taskAttemptDiff && runtime.taskAttemptError) {
    // Escalation: give the stronger model the failure context
    prompt = buildEscalationPrompt(
      pending.text,
      runtime.taskAttemptDiff,
      runtime.taskAttemptError,
      runtime.ladderIndex,
    );
  } else {
    prompt = buildContextualApplyPrompt(state, getChangeContext(adapter.cwd, runtime.change, config, state), config.policy.one_task_per_turn !== false);
  }

  adapter.notify(
    `openspec-loop: iteration ${runtime.iteration}/${config.max_iterations} — ${state.complete}/${state.total} tasks done` +
    (ladder.length > 1 ? ` [model ${runtime.ladderIndex + 1}/${ladder.length}: ${ladder[runtime.ladderIndex] ?? "?"}]` : ""),
    "info",
  );
  await adapter.prompt(prompt);
  return "continue";
}

/**
 * Handle gate result after a task attempt in the escalation-aware loop.
 * Called after agent_end when in apply-loop mode.
 * Returns whether to continue (next task), escalate (retry with stronger model), or pause.
 */
export async function handlePostTaskGate(
  adapter: HarnessAdapter,
  config: LoopConfig,
  runtime: LoopRuntimeState,
): Promise<"next-task" | "escalate" | "paused"> {
  const state = await loadChangeState(adapter, runtime.change);
  const pending = nextPendingTask(state.tasks);

  // If the task was marked done by the agent, it succeeded
  // Check if the task that was active is now done
  if (!pending || pending.index !== (runtime as any)._lastTaskIndex) {
    // Task was completed — reset ladder for next task
    runtime.ladderIndex = 0;
    runtime.taskAttemptDiff = null;
    runtime.taskAttemptError = null;
    return "next-task";
  }

  // Task still pending — run the task-specific gate
  const taskGate = resolveTaskGate(pending, config);
  if (!taskGate) {
    // No gate — trust the model, move on
    runtime.ladderIndex = 0;
    runtime.taskAttemptDiff = null;
    runtime.taskAttemptError = null;
    return "next-task";
  }

  const gateResult = await runGates(adapter, [taskGate]);
  if (gateResult.passed) {
    // Gate passed — reset for next task
    runtime.ladderIndex = 0;
    runtime.taskAttemptDiff = null;
    runtime.taskAttemptError = null;
    return "next-task";
  }

  // Gate failed — attempt escalation
  const ladder = getModelLadder(runtime, config);
  if (ladder.length === 0 || runtime.ladderIndex >= ladder.length - 1) {
    // Ladder exhausted
    adapter.notify(
      `openspec-loop: all models in ladder failed for task: ${pending.text}`,
      "error",
    );
    runtime.active = false;
    return "paused";
  }

  // Capture diff and error for escalation
  runtime.taskAttemptDiff = await captureWorkingState(adapter);
  runtime.taskAttemptError = gateResult.blockReasons.join("\n\n");

  // Rollback before retry
  await rollbackToClean(adapter);

  // Escalate to next model
  runtime.ladderIndex += 1;
  adapter.notify(
    `openspec-loop: escalating to ${ladder[runtime.ladderIndex]} (attempt ${runtime.ladderIndex + 1}/${ladder.length})`,
    "warning",
  );

  return "escalate";
}

export function describeMode(mode: LoopMode): string {
  if (mode === "stop-gate") {
    return "stop-gate: agent works freely; on stop, run gates and block until they pass";
  }
  return "apply-loop: controller walks tasks.md one-by-one, running gates between steps";
}
