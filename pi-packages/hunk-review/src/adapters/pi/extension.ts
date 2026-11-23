/**
 * Pi package: hunk-review.
 *
 * Two manual commands, no custom TUI:
 *   /review       — open `hunk diff` in a side-by-side pane (tmux or herdr)
 *   /review-done  — pull user comments from the live hunk session, feed them
 *                   back to the agent as a follow-up, then clear them.
 *
 * Also exposes the bundled hunk review skill (`hunk skill path`) via
 * resources_discover so the agent knows the `hunk session *` verbs.
 *
 * All session commands address the working tree via `--repo .`, so behavior is
 * identical across tmux/herdr and plain checkouts, worktrees, and GitButler
 * workspaces (GitButler does not stash — changes are real in the tree).
 */

import { dirname } from "node:path";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import {
  detectMultiplexer,
  formatFeedback,
  openHunkInPane,
  parseUserComments,
  type ExecFn,
} from "../../core/index.js";

function makeExec(pi: ExtensionAPI, cwd: string): ExecFn {
  return async (command, args) => {
    try {
      const r = await pi.exec(command, args, { cwd });
      return { code: r.code ?? 1, stdout: r.stdout ?? "", stderr: r.stderr ?? "" };
    } catch (err) {
      return { code: 127, stdout: "", stderr: err instanceof Error ? err.message : String(err) };
    }
  };
}

async function hunkAvailable(exec: ExecFn): Promise<boolean> {
  const r = await exec("hunk", ["--version"]);
  return r.code === 0;
}

export default function (pi: ExtensionAPI): void {
  pi.registerCommand("review", {
    description: "Open the hunk diff review TUI beside pi (tmux/herdr)",
    handler: async (_args, ctx) => {
      const exec = makeExec(pi, ctx.cwd);

      if (!(await hunkAvailable(exec))) {
        ctx.ui.notify("hunk CLI not found on PATH. Install `hunk` to review changes.", "error");
        return;
      }

      const mux = detectMultiplexer();
      if (mux === "none") {
        ctx.ui.notify(
          "No tmux/herdr detected. Open `hunk diff` manually in another pane, then run /review-done.",
          "warning",
        );
        return;
      }

      const result = await openHunkInPane(exec, mux, ctx.cwd);
      if (result.ok) {
        ctx.ui.notify(
          `Opened hunk review (${mux}). Leave comments, then run /review-done.`,
          "info",
        );
      } else {
        ctx.ui.notify(`Could not open hunk pane (${mux}): ${result.detail}`, "error");
      }
    },
  });

  pi.registerCommand("review-done", {
    description: "Pull hunk review comments back to the agent and clear them",
    handler: async (_args, ctx) => {
      const exec = makeExec(pi, ctx.cwd);

      if (!(await hunkAvailable(exec))) {
        ctx.ui.notify("hunk CLI not found on PATH.", "error");
        return;
      }

      const list = await exec("hunk", [
        "session",
        "comment",
        "list",
        "--repo",
        ".",
        "--type",
        "user",
        "--json",
      ]);

      if (list.code !== 0) {
        ctx.ui.notify(
          `No active hunk session for this repo. Run /review first. (${list.stderr.trim() || "not found"})`,
          "warning",
        );
        return;
      }

      const comments = parseUserComments(list.stdout);
      if (comments.length === 0) {
        ctx.ui.notify("No review comments to process.", "info");
        return;
      }

      pi.sendUserMessage(formatFeedback(comments), { deliverAs: "followUp" });

      await exec("hunk", ["session", "comment", "clear", "--repo", ".", "--yes"]);
      ctx.ui.notify(`Sent ${comments.length} review comment(s) to the agent.`, "info");
    },
  });

  pi.on("resources_discover", async (event) => {
    const exec = makeExec(pi, event.cwd);
    const r = await exec("hunk", ["skill", "path"]);
    if (r.code !== 0) return;

    const skillMd = r.stdout.trim().split(/\r?\n/)[0]?.trim();
    if (!skillMd) return;

    // `hunk skill path` returns .../skills/hunk-review/SKILL.md;
    // contribute the parent skills directory that contains the skill subdir.
    const skillDir = dirname(skillMd); // .../skills/hunk-review
    const skillsRoot = dirname(skillDir); // .../skills
    return { skillPaths: [skillsRoot] };
  });
}
