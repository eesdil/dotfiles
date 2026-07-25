#!/usr/bin/env bash
# Cursor IDE theme adapter (VS Code fork — same settings format)

CURSOR_SETTINGS="$HOME/Library/Application Support/Cursor/User/settings.json"

apply() {
  local id="$1"

  if [[ ! -f "$CURSOR_SETTINGS" ]]; then
    theme_warn "Cursor settings not found"
    return 1
  fi

  # Map palette names to Cursor/VS Code theme labels
  local cursor_theme
  case "$id" in
    tokyonight)        cursor_theme="Tokyo Night" ;;
    matrix)            cursor_theme="Matrix" ;;
    amiga)             cursor_theme="Amiga Workbench" ;;
    dark-modern)       cursor_theme="Default Dark Modern" ;;
    catppuccin-mocha)  cursor_theme="Catppuccin Mocha" ;;
    catppuccin-latte)  cursor_theme="Catppuccin Latte" ;;
    *)                 cursor_theme="" ;;
  esac

  if [[ -z "$cursor_theme" ]]; then
    theme_warn "no Cursor theme mapped for '$id'"
    return 1
  fi

  # Update workbench.colorTheme in settings.json
  local tmp
  tmp="$(mktemp)"
  sed -E "s/\"workbench\.colorTheme\"[[:space:]]*:[[:space:]]*\"[^\"]*\"/\"workbench.colorTheme\": \"$cursor_theme\"/" "$CURSOR_SETTINGS" >"$tmp" && mv "$tmp" "$CURSOR_SETTINGS"

  theme_log "set workbench.colorTheme = \"$cursor_theme\""
}
