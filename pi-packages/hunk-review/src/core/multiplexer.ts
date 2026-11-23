/**
 * Multiplexer detection and side-by-side pane opening for the hunk review TUI.
 * Harness-agnostic: takes an ExecFn so it can be unit tested.
 */

export type Multiplexer = "tmux" | "herdr" | "none";

export interface ExecResult {
  code: number;
  stdout: string;
  stderr: string;
}

export type ExecFn = (command: string, args: string[]) => Promise<ExecResult>;

export interface OpenPaneResult {
  ok: boolean;
  multiplexer: Multiplexer;
  detail: string;
}

/**
 * Detect the active terminal multiplexer from environment variables.
 * tmux announces itself via $TMUX; herdr via $HERDR_ENV / $HERDR_PANE_ID.
 */
export function detectMultiplexer(env: NodeJS.ProcessEnv = process.env): Multiplexer {
  if (env.TMUX) return "tmux";
  if (env.HERDR_ENV || env.HERDR_PANE_ID) return "herdr";
  return "none";
}

/**
 * Parse the pane id from `herdr pane split` JSON output.
 * Shape: {"id":"cli:pane:split","result":{"pane":{"pane_id":"w3Y:p5",...}}}
 */
export function parseHerdrPaneId(stdout: string): string | null {
  try {
    const obj = JSON.parse(stdout.trim()) as {
      result?: { pane?: { pane_id?: unknown } };
    };
    const id = obj?.result?.pane?.pane_id;
    return typeof id === "string" && id ? id : null;
  } catch {
    return null;
  }
}

/**
 * Open `hunk diff` in a side-by-side (vertical divider) pane rooted at `repo`.
 * Returns a structured result; never throws.
 */
export async function openHunkInPane(
  exec: ExecFn,
  mux: Multiplexer,
  repo: string,
): Promise<OpenPaneResult> {
  if (mux === "tmux") {
    // -h = horizontal split producing a vertical divider (side-by-side).
    const r = await exec("tmux", ["split-window", "-h", "-c", repo, "hunk diff"]);
    return {
      ok: r.code === 0,
      multiplexer: "tmux",
      detail: r.code === 0 ? "opened tmux pane" : r.stderr.trim() || "tmux split-window failed",
    };
  }

  if (mux === "herdr") {
    // Split beside the current pane (direction right = side-by-side), then run hunk in it.
    const split = await exec("herdr", [
      "pane",
      "split",
      "--current",
      "--direction",
      "right",
      "--cwd",
      repo,
    ]);
    if (split.code !== 0) {
      return {
        ok: false,
        multiplexer: "herdr",
        detail: split.stderr.trim() || "herdr pane split failed",
      };
    }
    const paneId = parseHerdrPaneId(split.stdout);
    if (!paneId) {
      return {
        ok: false,
        multiplexer: "herdr",
        detail: "could not resolve new herdr pane id from split output",
      };
    }
    const run = await exec("herdr", ["pane", "run", paneId, "hunk", "diff"]);
    return {
      ok: run.code === 0,
      multiplexer: "herdr",
      detail: run.code === 0 ? "opened herdr pane" : run.stderr.trim() || "herdr pane run failed",
    };
  }

  return { ok: false, multiplexer: "none", detail: "no supported multiplexer detected" };
}
