## Getting started

### Linux (including Omarchy)

With `git` and `mise` available, bootstrap the tools and dotfiles:

```sh
mise bootstrap \
  --from https://github.com/eesdil/dotfiles \
  --from-dir ~/.dotfiles \
  --config-dir mise/.config/mise \
  --force-dotfiles \
  --yes
```

The root `mise.toml` declares dotfiles and platform-specific targets. The
`mise/.config/mise` directory becomes `~/.config/mise`, so the tools listed
there are global user tools installed under mise's user data directory. The
repository's `AGENTS.md` is also linked to `~/AGENTS.md` so coding agents use
the same project-local mise workflow across projects on that PC.

### macOS

```sh
xcode-select --install
git clone https://github.com/eesdil/dotfiles ~/.dotfiles
cd ~/.dotfiles && source setup.sh
```

## Theme switcher

Shared CLI themes for Ghostty, tmux, Neovim, and Herdr live under `themes/`.

```sh
# mise bootstrap links the command into ~/.local/bin

theme              # fzf picker
theme matrix       # apply
theme tokyonight
theme list
theme current
```

- **New theme:** add `themes/palettes/<name>.toml` plus optional files under `themes/overrides/<name>/`.
- **New app:** add `themes/apps/<app>.sh` defining `apply <theme_id>`.

## Pi skills

Setup downloads the OpenSpec workflow skills with mise and links them into
`~/.pi/agent/skills/`. To refresh the links from this checkout:

```sh
mise install
mise skills sync --dir "$HOME/.pi/agent/skills"
```

Keep local OpenSpec plans under the ignored `openspec/changes/` directory.

## Pi: openspec-loop (full package)

OpenSpec **plan → gated apply** for Pi lives under `pi-packages/openspec-loop/`.

```sh
# in the target project
~/.dotfiles/pi-packages/openspec-loop/bin/setup.sh .
```

In Pi: `/openspec-feature` (plan then apply), `/openspec-plan`, `/openspec-loop`.
