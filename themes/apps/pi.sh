#!/usr/bin/env bash
# pi coding agent theme adapter

PI_SETTINGS="$HOME/.pi/agent/settings.json"
PI_THEMES_DIR="$HOME/.pi/agent/themes"

apply() {
  local id="$1"

  if [[ ! -f "$PI_SETTINGS" ]]; then
    theme_warn "pi settings not found at $PI_SETTINGS"
    return 1
  fi

  # Check theme file exists
  if [[ ! -f "$PI_THEMES_DIR/$id.json" ]]; then
    theme_warn "pi theme file not found: $PI_THEMES_DIR/$id.json"
    return 1
  fi

  # Update the "theme" key in settings.json
  local tmp
  tmp="$(mktemp)"

  if command -v jq >/dev/null 2>&1; then
    jq --arg t "$id" '.theme = $t' "$PI_SETTINGS" >"$tmp" && mv "$tmp" "$PI_SETTINGS"
  else
    sed -E "s/\"theme\"[[:space:]]*:[[:space:]]*\"[^\"]*\"/\"theme\": \"$id\"/" "$PI_SETTINGS" >"$tmp" && mv "$tmp" "$PI_SETTINGS"
  fi

  theme_log "set theme = $id in $PI_SETTINGS"
  theme_log "running sessions will switch automatically"
}
