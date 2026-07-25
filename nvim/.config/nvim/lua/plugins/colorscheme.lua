-- Colorscheme plugins + LazyVim colorscheme from theme switcher.
-- `theme` writes lua/config/active-theme.lua with { colorscheme = "..." }.

local ok, active = pcall(require, "config.active-theme")
if not ok or type(active) ~= "table" then
  active = { colorscheme = "tokyonight" }
end

local colorscheme = active.colorscheme or "tokyonight"

local specs = {
  {
    "folke/tokyonight.nvim",
    lazy = colorscheme ~= "tokyonight",
    opts = {
      style = "night",
    },
  },
  {
    "catppuccin/nvim",
    name = "catppuccin",
    lazy = not vim.startswith(colorscheme, "catppuccin"),
    opts = {},
  },
  {
    "LazyVim/LazyVim",
    opts = {
      colorscheme = colorscheme,
    },
  },
}

return specs
