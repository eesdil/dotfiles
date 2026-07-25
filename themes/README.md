# Theme switcher

```sh
theme              # fzf menu
theme <name>       # apply
theme list
theme current
```

## Add a theme

1. Create `palettes/<name>.toml` with shared keys (`bg`, `fg`, `accent`, `color0`–`color15`, …).
2. Optionally add overrides under `overrides/<name>/`:
   - `ghostty.conf`, `tmux.conf`, `nvim.lua`, `herdr.toml`, `hunk.toml`

## Add an app

1. Create `apps/<app>.sh` defining `apply() { local id="$1"; ... }`.
2. Use `theme_override "$id" <app> <ext>` for override files, or `THEME_*` from the loaded palette.
3. Prefer writing a drop-in config file and live-reloading when the app supports it.

### Hunk

- Built-in themes are used when Hunk ships a close match: `tokyonight` → `tokyo-night`, `dark-modern` → `github-dark-default`.
- Palettes without a built-in (e.g. `matrix`, `amiga`) get a generated `custom` theme with darkened diff row backgrounds.
- Override completely with `overrides/<name>/hunk.toml`, or set `hunk_theme = "..."` in the palette TOML.
