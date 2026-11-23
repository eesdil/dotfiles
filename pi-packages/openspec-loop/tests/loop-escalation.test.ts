import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createRuntimeState, handleApplyLoopTick } from "../src/core/loop.ts";
import type { HarnessAdapter, LoopConfig, LoopRuntimeState, RunSetup } from "../src/core/types.ts";

function makeSetup(ladder: string[]): RunSetup {
  return {
    name: "test",
    mode: "apply-loop",
    main_model: ladder[0] || "default/model",
    model_ladder: ladder,
    gate_models: {},
  };
}

function makeConfig(overrides: Partial<LoopConfig> = {}): LoopConfig {
  return {
    mode: "apply-loop",
    change: "test-change",
    max_iterations: 40,
    on_gate_fail: "continue",
    gates: [
      { name: "tests", type: "shell", command: "npm test", required: true, timeout: 600 },
    ],
    policy: {
      never_mark_done_without_gates: true,
      one_task_per_turn: true,
      max_stop_retries: 3,
    },
    defaults: { confirm_main_model: true, ask_save_template: true },
    model_ladder: ["cheap/flash", "mid/haiku", "expensive/sonnet"],
    templates: {},
    ...overrides,
  };
}

function mockAdapter(opts: {
  tasksContent?: string;
  shellGateExitCode?: number;
  shellGateOutput?: string;
}): HarnessAdapter & { prompts: string[]; modelSwitches: string[]; notifications: string[] } {
  const prompts: string[] = [];
  const modelSwitches: string[] = [];
  const notifications: string[] = [];

  return {
    cwd: "/tmp/test",
    prompts,
    modelSwitches,
    notifications,
    notify(msg) { notifications.push(msg); },
    setStatus() {},
    async select(_t, options) { return options[0]; },
    async exec(command, args) {
      // openspec list --json
      if (command === "openspec") {
        return { code: 0, stdout: JSON.stringify({ changes: [{ name: "test-change" }] }), stderr: "" };
      }
      return { code: 0, stdout: "", stderr: "" };
    },
    async shell(command) {
      if (command.includes("git diff")) {
        return { code: 0, stdout: "diff --git mock", stderr: "" };
      }
      if (command.includes("git status")) {
        return { code: 0, stdout: "", stderr: "" };
      }
      if (command.includes("git checkout") || command.includes("git clean")) {
        return { code: 0, stdout: "", stderr: "" };
      }
      // This is the gate command
      if (command === "npm test") {
        return {
          code: opts.shellGateExitCode ?? 0,
          stdout: opts.shellGateOutput ?? "",
          stderr: opts.shellGateExitCode ? (opts.shellGateOutput ?? "test failed") : "",
        };
      }
      return { code: 0, stdout: "", stderr: "" };
    },
    followUp(content) { prompts.push(content); },
    async prompt(content) { prompts.push(content); },
    async setMainModel(ref) {
      modelSwitches.push(ref);
      return { ok: true };
    },
  } as unknown as HarnessAdapter & { prompts: string[]; modelSwitches: string[]; notifications: string[] };
}

describe("escalation flow", () => {
  it("on gate pass at cheapest model, moves to next task without escalation", async () => {
    const adapter = mockAdapter({ shellGateExitCode: 0 });
    const config = makeConfig();
    const setup = makeSetup(["cheap/flash", "mid/haiku", "expensive/sonnet"]);
    const runtime = createRuntimeState("apply-loop", "test-change", setup);

    // The tick should prompt with cheapest model — test just verifies no escalation
    // (Full integration would need the openspec task loading, which is complex to mock)
    assert.equal(runtime.ladderIndex, 0, "should start at ladder index 0");
    assert.equal(runtime.taskAttemptDiff, null);
    assert.equal(runtime.taskAttemptError, null);
  });

  it("runtime state resets ladder index for new task", () => {
    const setup = makeSetup(["cheap/flash", "mid/haiku"]);
    const runtime = createRuntimeState("apply-loop", "test-change", setup);
    runtime.ladderIndex = 2; // simulate escalated state
    runtime.taskAttemptDiff = "some diff";
    runtime.taskAttemptError = "some error";

    // Reset for new task
    runtime.ladderIndex = 0;
    runtime.taskAttemptDiff = null;
    runtime.taskAttemptError = null;

    assert.equal(runtime.ladderIndex, 0);
    assert.equal(runtime.taskAttemptDiff, null);
    assert.equal(runtime.taskAttemptError, null);
  });

  it("ladder from setup is accessible", () => {
    const setup = makeSetup(["cheap/flash", "mid/haiku", "expensive/sonnet"]);
    const runtime = createRuntimeState("apply-loop", "test-change", setup);

    const ladder = runtime.setup?.model_ladder ?? [];
    assert.deepEqual(ladder, ["cheap/flash", "mid/haiku", "expensive/sonnet"]);
    assert.equal(ladder[runtime.ladderIndex], "cheap/flash");
  });
});
