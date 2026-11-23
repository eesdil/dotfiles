import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadConfig } from "../src/core/config.ts";

function makeTmpProject(yamlContent: string): string {
  const dir = mkdtempSync(join(tmpdir(), "openspec-loop-test-"));
  mkdirSync(join(dir, ".pi"), { recursive: true });
  writeFileSync(join(dir, ".pi", "openspec-loop.yaml"), yamlContent, "utf8");
  return dir;
}

describe("config: model_ladder parsing", () => {
  it("parses model_ladder from YAML as an ordered array", () => {
    const dir = makeTmpProject(`
model_ladder:
  - google/flash-2
  - anthropic/haiku
  - anthropic/sonnet
gates:
  - name: tests
    type: shell
    command: "npm test"
`);
    const { config } = loadConfig(dir);
    assert.deepEqual(config.model_ladder, [
      "google/flash-2",
      "anthropic/haiku",
      "anthropic/sonnet",
    ]);
    // main_model should be set to ladder[0] for backward compat
    assert.equal(config.defaults.main_model, "google/flash-2");
    rmSync(dir, { recursive: true, force: true });
  });

  it("derives single-element ladder from main_model when no model_ladder", () => {
    const dir = makeTmpProject(`
defaults:
  main_model: anthropic/sonnet
gates:
  - name: tests
    type: shell
    command: "npm test"
`);
    const { config } = loadConfig(dir);
    assert.deepEqual(config.model_ladder, ["anthropic/sonnet"]);
    rmSync(dir, { recursive: true, force: true });
  });

  it("model_ladder takes precedence when both main_model and model_ladder are present", () => {
    const dir = makeTmpProject(`
defaults:
  main_model: anthropic/opus
model_ladder:
  - google/flash-2
  - anthropic/sonnet
gates:
  - name: tests
    type: shell
    command: "npm test"
`);
    const { config } = loadConfig(dir);
    assert.deepEqual(config.model_ladder, ["google/flash-2", "anthropic/sonnet"]);
    // main_model should be overridden to ladder[0]
    assert.equal(config.defaults.main_model, "google/flash-2");
    rmSync(dir, { recursive: true, force: true });
  });

  it("defaults to empty ladder when no main_model and no model_ladder", () => {
    const dir = makeTmpProject(`
gates:
  - name: tests
    type: shell
    command: "npm test"
`);
    const { config } = loadConfig(dir);
    // Should have an empty or undefined ladder (no model configured)
    assert.ok(
      config.model_ladder === undefined || config.model_ladder.length === 0 || config.model_ladder[0] === undefined,
      "ladder should be empty or undefined when no model configured"
    );
    rmSync(dir, { recursive: true, force: true });
  });
});
