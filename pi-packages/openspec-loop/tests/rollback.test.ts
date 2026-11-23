import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { captureWorkingState, rollbackToClean } from "../src/core/rollback.ts";
import type { HarnessAdapter, HarnessExecResult } from "../src/core/types.ts";

function mockAdapter(shellResults: Record<string, HarnessExecResult>): HarnessAdapter {
  return {
    cwd: "/tmp/test",
    notify() {},
    setStatus() {},
    async select(_t, opts) { return opts[0]; },
    async exec() { return { code: 0, stdout: "", stderr: "" }; },
    async shell(command) {
      for (const [pattern, result] of Object.entries(shellResults)) {
        if (command.includes(pattern)) return result;
      }
      return { code: 0, stdout: "", stderr: "" };
    },
    followUp() {},
    prompt() {},
  } as HarnessAdapter;
}

describe("rollback: captureWorkingState", () => {
  it("returns diff content when working tree has changes", async () => {
    const adapter = mockAdapter({
      "git diff HEAD": { code: 0, stdout: "diff --git a/file.ts\n+new line", stderr: "" },
      "git status --porcelain": { code: 0, stdout: "", stderr: "" },
    });
    const state = await captureWorkingState(adapter);
    assert.ok(state.includes("diff --git a/file.ts"));
    assert.ok(state.includes("+new line"));
  });

  it("includes untracked files in output", async () => {
    const adapter = mockAdapter({
      "git diff HEAD": { code: 0, stdout: "", stderr: "" },
      "git status --porcelain": { code: 0, stdout: "?? src/new-file.ts\n?? src/another.ts", stderr: "" },
    });
    const state = await captureWorkingState(adapter);
    assert.ok(state.includes("src/new-file.ts"));
    assert.ok(state.includes("src/another.ts"));
  });

  it("returns empty string when working tree is clean", async () => {
    const adapter = mockAdapter({
      "git diff HEAD": { code: 0, stdout: "", stderr: "" },
      "git status --porcelain": { code: 0, stdout: "", stderr: "" },
    });
    const state = await captureWorkingState(adapter);
    assert.equal(state, "");
  });
});

describe("rollback: rollbackToClean", () => {
  it("runs git checkout and git clean", async () => {
    const commands: string[] = [];
    const adapter = {
      ...mockAdapter({}),
      async shell(command: string) {
        commands.push(command);
        return { code: 0, stdout: "", stderr: "" };
      },
    } as unknown as HarnessAdapter;
    await rollbackToClean(adapter);
    assert.ok(commands.some((c) => c.includes("git checkout -- .")));
    assert.ok(commands.some((c) => c.includes("git clean -fd")));
  });
});
