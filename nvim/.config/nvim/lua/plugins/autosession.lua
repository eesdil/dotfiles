return {
  "rmagatti/auto-session",
  lazy = false,

  -- `localoptions` must be in sessionoptions, otherwise restored buffers lose
  -- their filetype/syntax and render unhighlighted until reopened.
  -- (auto-session warns about this; see `:checkhealth auto-session`.)
  init = function()
    vim.opt.sessionoptions:append("localoptions")
  end,

  keys = {
    -- Will use Telescope if installed or a vim.ui.select picker otherwise
    { "<leader>wr", "<cmd>AutoSession search<CR>", desc = "Session search" },
    { "<leader>ws", "<cmd>AutoSession save<CR>", desc = "Save session" },
    { "<leader>wa", "<cmd>AutoSession toggle<CR>", desc = "Toggle autosave" },
  },
  ---@module "auto-session"
  ---@type AutoSession.Config
  opts = {
    bypass_save_filetypes = { "alpha", "dashboard", "snacks_dashboard" },
    suppressed_dirs = { "~/", "~/Projects", "~/Downloads", "/" },
    session_lens = {
      picker = "snacks",
      mappings = {
        -- Mode can be a string or a table, e.g. {"i", "n"} for both insert and normal mode
        delete_session = { "i", "<C-d>" },
        alternate_session = { "i", "<C-s>" },
        copy_session = { "i", "<C-y>" },
      },
    },
    -- log_level = 'debug',
  },
}
