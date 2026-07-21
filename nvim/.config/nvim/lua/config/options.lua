-- Options are automatically loaded before lazy.nvim startup
-- Default options that are always set: https://github.com/LazyVim/LazyVim/blob/main/lua/lazyvim/config/options.lua
-- Add any additional options here

-- Fix root detection for git worktrees nested inside the main repo
vim.g.root_spec = {
  function(buf)
    local path = vim.fn.fnamemodify(vim.api.nvim_buf_get_name(buf), ":p")
    local worktree_root = path:match("(.+/.worktrees/[^/]+)/")
    if worktree_root then
      return worktree_root
    end
  end,
  { ".git" },
  "lsp",
  "cwd",
}

vim.opt.title = true
vim.g.lazyvim_eslint_auto_format = true
vim.opt.fillchars:append({ diff = "/" })
vim.opt.relativenumber = false
