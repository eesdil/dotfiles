import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseTasksMarkdown } from "../src/core/tasks.ts";

describe("tasks parser: per-task gate metadata", () => {
  it("parses gate: <command> as shell gate metadata on preceding task", () => {
    const content = `
## 1. Setup

- [ ] 1.1 Add shellcheck to CI
  gate: shellcheck scripts/*.sh
- [ ] 1.2 Normal task without gate
`;
    const tasks = parseTasksMarkdown(content);
    assert.equal(tasks.length, 2);
    assert.deepEqual(tasks[0].gate, { type: "shell", command: "shellcheck scripts/*.sh" });
    assert.equal(tasks[1].gate, undefined);
  });

  it("parses gate-prompt: <text> as agent gate metadata", () => {
    const content = `
- [ ] 3.1 Reorganize config directory
  gate-prompt: Verify all config files are under config/ and no broken imports exist.
`;
    const tasks = parseTasksMarkdown(content);
    assert.equal(tasks.length, 1);
    assert.deepEqual(tasks[0].gate, {
      type: "agent",
      prompt: "Verify all config files are under config/ and no broken imports exist.",
    });
  });

  it("parses gate: none as explicit null (opt-out)", () => {
    const content = `
- [ ] 4.1 Update README
  gate: none
`;
    const tasks = parseTasksMarkdown(content);
    assert.equal(tasks.length, 1);
    assert.strictEqual(tasks[0].gate, null);
  });

  it("gate metadata lines are not counted as tasks", () => {
    const content = `
- [ ] 1.1 First task
  gate: npm test
- [ ] 1.2 Second task
  gate-prompt: Check it looks right
- [ ] 1.3 Third task
  gate: none
- [ ] 1.4 Fourth task
`;
    const tasks = parseTasksMarkdown(content);
    assert.equal(tasks.length, 4);
  });

  it("tasks without gate lines have gate as undefined", () => {
    const content = `
- [ ] 1.1 Just a regular task
- [ ] 1.2 Another regular task
`;
    const tasks = parseTasksMarkdown(content);
    assert.equal(tasks.length, 2);
    assert.equal(tasks[0].gate, undefined);
    assert.equal(tasks[1].gate, undefined);
  });

  it("handles mixed tasks with and without gates", () => {
    const content = `
## 1. Tests

- [ ] 1.1 Write unit tests
  gate: npm test -- --grep "unit"
- [ ] 1.2 Write integration tests

## 2. Implementation

- [ ] 2.1 Implement feature
  gate-prompt: Does the implementation match the spec?
- [ ] 2.2 Update docs
  gate: none
`;
    const tasks = parseTasksMarkdown(content);
    assert.equal(tasks.length, 4);
    assert.deepEqual(tasks[0].gate, { type: "shell", command: "npm test -- --grep \"unit\"" });
    assert.equal(tasks[1].gate, undefined);
    assert.deepEqual(tasks[2].gate, { type: "agent", prompt: "Does the implementation match the spec?" });
    assert.strictEqual(tasks[3].gate, null);
  });
});
