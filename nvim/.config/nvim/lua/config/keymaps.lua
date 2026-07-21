-- Keymaps are automatically loaded on the VeryLazy event
-- Default keymaps that are always set: https://github.com/LazyVim/LazyVim/blob/main/lua/lazyvim/config/keymaps.lua
-- Add any additional keymaps here
local neogit = require("neogit")

vim.api.nvim_set_keymap(
  "n",
  "<leader>nt",
  "<cmd>lua require('package-info').toggle()<cr>",
  { silent = true, noremap = true }
)

vim.api.nvim_set_keymap("n", "<leader>gs", "<cmd>Neogit kind=floating<cr>", { silent = true, noremap = true })
vim.api.nvim_set_keymap("n", "<leader>gc", "<cmd>Neogit commit<cr>", { silent = true, noremap = true })
vim.keymap.set("n", "<leader>gl", function()
  require("neogit").action("log", "log_all_branches", { "--graph", "--color", "--decorate" })()
end, { silent = true, noremap = true, desc = "Git log (all branches)" })
vim.api.nvim_set_keymap("n", "<leader>gh", "<cmd>DiffviewFileHistory<cr>", { silent = true, noremap = true })
-- vim.api.nvim_set_keymap("n", "<leader>gl", "<cmd>Neogit kind=log<cr>", { silent = true, noremap = true })
vim.keymap.set("n", "<leader>gl", function()
  -- Call the same action the popup would call
  -- (this opens the log view buffer directly)
  require("neogit").action("log", "log_all_references", { "--all" })()
end, { desc = "Neogit: log view directly (--all)" })

-- vim.api.nvim_set_keymap("n", "<c-/>", "<cmd>FloatermToggle<cr>", { silent = true, noremap = true })
-- vim.api.nvim_set_keymap("t", "<c-/>", "<cmd>FloatermToggle<cr>", { silent = true, noremap = true })
vim.api.nvim_set_keymap("t", "<esc><esc>", "<C-\\><C-n>", { noremap = true, silent = true })
-- vim.api.nvim_set_keymap("v", "Y", "<Plug>(DBUI_ExecuteQuery)", { silent = true, noremap = true })
vim.api.nvim_set_keymap("v", "<leader>r", "<Plug>(DBUI_ExecuteQuery)", { silent = true, noremap = true })
vim.api.nvim_set_keymap("n", "<leader>r", "<Plug>(DBUI_ExecuteQuery)", { silent = true, noremap = true })

-- Window navigation from terminal mode
vim.keymap.set("t", "<C-h>", [[<C-\><C-n><C-w>h]], { silent = true })
vim.keymap.set("t", "<C-j>", [[<C-\><C-n><C-w>j]], { silent = true })
vim.keymap.set("t", "<C-k>", [[<C-\><C-n><C-w>k]], { silent = true })
vim.keymap.set("t", "<C-l>", [[<C-\><C-n><C-w>l]], { silent = true })

-- vim.api.nvim_set_keymap("n", "<leader>gs", "<cmd>DiffviewOpen<cr>", { silent = true, noremap = true })
