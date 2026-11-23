# openspec-loop (full package)

End-to-end **OpenSpec plan → controlled apply** package for Pi.

```text
/openspec-feature "add dark mode"
        │
        ▼
 ┌──────────────┐     proposal.md / specs / design.md / tasks.md
 │  PLAN phase  │ ──────────────────────────────────────────────►
 └──────────────┘
        │  confirm ready
        ▼
 ┌──────────────┐     pick main model + gate models (YAML templates)
 │  APPLY loop  │ ──────────────────────────────────────────────►
 └──────────────┘     shell gates + agent review gates
```

## Install (project)

```sh
# from the project you want to use
~/.dotfiles/pi-packages/openspec-loop/bin/setup.sh .

# or explicitly
cd ~/.dotfiles/pi-packages/openspec-loop
./bin/setup.sh /path/to/your/project
```

This will:

1. `npm install` this package
2. Install OpenSpec CLI if missing (`@fission-ai/openspec`)
3. Symlink the Pi extension
4. `openspec init --tools pi` in the project
5. Copy `.pi/openspec-loop.yaml` if absent

Then in Pi: `/reload` (or restart).

## Daily usage

| Command | When |
|---------|------|
| `/openspec-feature <desc>` | **Whole flow** — plan with OpenSpec, then apply with the loop |
| `/openspec-plan <desc>` | Plan only |
| `/openspec-loop [change]` | Apply only (existing change) — models + gates |
| `/openspec-loop-save` | Save run setup YAML (LLM bakeoff templates) |
| `/openspec-loop-runs` | List templates |
| `/openspec-loop-status` | Phase + models + tasks |
| `/openspec-loop-stop` | Cancel plan or disarm apply |

### Recommended path

1. `/openspec-feature add user avatars`
2. Choose **Full**
3. Confirm planning model → agent writes OpenSpec artifacts
4. When plan is ready → confirm → pick **main + gate models**
5. Apply loop implements `tasks.md` with gates (tests / review agent)

OpenSpec’s own `/opsx-propose` still works for planning if you prefer; use `/openspec-loop` afterward for gated apply.

## Run setups (YAML)

Saved under `.pi/openspec-loop/runs/`:

```yaml
name: kimi-main-sonnet-review
mode: apply-loop
main_model: ollama/kimi-k2.5:cloud
gate_models:
  review: anthropic/claude-sonnet-4-5
```

## Model Ladder (cost optimization)

The model ladder tries cheap models first and escalates on gate failure:

```yaml
# .pi/openspec-loop.yaml
model_ladder:
  - google/gemini-2.5-flash      # try first ($0.001/task)
  - anthropic/claude-haiku        # escalate on failure ($0.01/task)
  - anthropic/claude-sonnet-4-5   # last resort ($0.10/task)
```

**How it works:**

1. Each task starts with the cheapest model in the ladder
2. After the agent completes, the shell gate runs (e.g., `npm test`)
3. If the gate passes → task done, reset to cheapest for next task
4. If the gate fails → rollback changes, escalate to next model, retry with failure context
5. If all models fail → pause and ask the user

**Escalation prompt:** The stronger model receives the previous attempt's diff and the gate error output, so it doesn't repeat the same mistake.

**Per-task gates:** Override the project-wide gate for specific tasks:

```markdown
- [ ] 2.1 Add shellcheck to CI
  gate: shellcheck scripts/*.sh

- [ ] 3.1 Reorganize config directory  
  gate-prompt: Verify all configs are under config/, no broken imports.

- [ ] 4.1 Update README
  gate: none
```

**Cost savings:** With a typical 20-task change (60% trivial, 25% medium, 15% hard), the ladder costs ~$0.40 vs ~$2.00 running everything on the expensive model.

## Config

`.pi/openspec-loop.yaml` — gates, defaults, inline templates (see `config.example.yaml`).

## Layout

```text
bin/setup.sh            # one-shot project setup
src/core/               # harness-agnostic plan + apply + runs
src/adapters/pi/        # Pi extension
prompts/                # /openspec-feature /openspec-plan /openspec-loop
skills/                 # agent skill discovery
examples/               # sample run YAML
```
