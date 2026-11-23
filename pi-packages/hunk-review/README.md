# hunk-review

Open the [`hunk`](https://formulae.brew.sh/formula/hunk) diff review TUI from Pi,
leave inline comments, and feed them back to the agent to act on — a lightweight,
terminal-only "PR review" loop. No custom TUI: `hunk` is the viewer.

```text
  /review                    you, in hunk              /review-done
┌──────────┐  split pane   ┌──────────────┐  pull user   ┌───────────┐
│   pi     │──────────────▶│  hunk diff   │─────────────▶│  pi acts  │
│ (idle)   │  side-by-side │  you comment●│  --type user │ on issues │
└──────────┘               └──────────────┘   --json     └───────────┘
```

## Commands

| Command | What it does |
|---------|--------------|
| `/review` | Detect the multiplexer (tmux / herdr) and open `hunk diff` in a side-by-side pane rooted at the repo. |
| `/review-done` | Read your inline comments (`hunk session comment list --repo . --type user --json`), deliver them to the agent as a follow-up, then clear them. |

Both commands are **manual** — no auto-trigger, no gate.

## Requirements

- `hunk` CLI on PATH (v0.17+). Commands notify and no-op if it is missing.
- A multiplexer for `/review`: **tmux** (`$TMUX`) or **herdr** (`$HERDR_ENV`).
  With neither, `/review` tells you to open `hunk diff` yourself.

## Cross-environment behavior

- **Split direction:** side-by-side (vertical divider) so the diff has full height
  — `tmux split-window -h` / `herdr pane split --direction right`.
- **Session addressing:** `--repo .` on the working tree. Because GitButler does
  not stash, changes are real in the tree, so behavior is identical across plain
  checkouts, git worktrees, and GitButler workspaces.

## Skill exposure

On `resources_discover`, the package contributes the directory reported by
`hunk skill path` to Pi's skill paths, giving the agent the `hunk session *`
verbs (inspect / navigate / comment).

## Install (project)

Add to Pi's `packages` (or symlink the extension). For this dotfiles setup it is
referenced from `~/.pi/agent/settings.json`:

```json
{
  "packages": [
    "../../dotfiles/pi-packages/hunk-review"
  ]
}
```

Then in Pi: `/reload` (or restart).

## Layout

```text
extensions/hunk-review.ts   # re-export of the Pi extension
src/core/                   # harness-agnostic: multiplexer + comment parsing
src/adapters/pi/            # Pi extension (commands + skill wiring)
```
