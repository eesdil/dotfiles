#!/usr/bin/env bash
# VS Code theme adapter
# Themes live in dotfiles/vscode/extensions/custom-themes/ (symlinked to ~/.vscode/extensions/)

VSCODE_SETTINGS="$HOME/Library/Application Support/Code/User/settings.json"

apply() {
  local id="$1"

  if [[ ! -f "$VSCODE_SETTINGS" ]]; then
    theme_warn "VS Code settings not found"
    return 1
  fi

  # Map palette names to our custom VS Code theme labels
  local vscode_theme
  case "$id" in
    tokyonight)        vscode_theme="Tokyo Night" ;;
    matrix)            vscode_theme="Matrix" ;;
    amiga)             vscode_theme="Amiga Workbench" ;;
    dark-modern)       vscode_theme="Default Dark Modern" ;;
    catppuccin-mocha)  vscode_theme="Catppuccin Mocha" ;;
    catppuccin-latte)  vscode_theme="Catppuccin Latte" ;;
    *)                 vscode_theme="" ;;
  esac

  if [[ -z "$vscode_theme" ]]; then
    theme_warn "no VS Code theme mapped for '$id'"
    return 1
  fi

  # Update workbench.colorTheme in settings.json
  local tmp
  tmp="$(mktemp)"
  sed -E "s/\"workbench\.colorTheme\"[[:space:]]*:[[:space:]]*\"[^\"]*\"/\"workbench.colorTheme\": \"$vscode_theme\"/" "$VSCODE_SETTINGS" >"$tmp" && mv "$tmp" "$VSCODE_SETTINGS"

  theme_log "set workbench.colorTheme = \"$vscode_theme\""
}
