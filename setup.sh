#!/usr/bin/env zsh
set -euo pipefail

DOTFILES_DIR="${${(%):-%x}:A:h}"
DOTFILES_URL="https://github.com/eesdil/dotfiles"

if [[ "$(uname -s)" == "Darwin" ]]; then
  if ! command -v brew >/dev/null 2>&1; then
    echo ">>>>>Installing Homebrew"
    /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)" </dev/null
  fi
  brew bundle --file="$DOTFILES_DIR/homebrew/.Brewfile"
  if ! command -v mise >/dev/null 2>&1; then
    brew install mise
  fi
elif ! command -v mise >/dev/null 2>&1; then
  echo "mise must be installed before running setup.sh on Linux" >&2
  return 1 2>/dev/null || exit 1
fi

mise bootstrap \
  --from "$DOTFILES_URL" \
  --from-dir "$DOTFILES_DIR" \
  --config-dir mise/.config/mise \
  --force-dotfiles \
  --yes

mise -C "$DOTFILES_DIR" skills sync --dir "$HOME/.pi/agent/skills"
