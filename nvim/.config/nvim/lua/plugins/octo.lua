return {
  {
    "pwntester/octo.nvim",
    dependencies = {
      "nvim-lua/plenary.nvim",
      "sindrets/diffview.nvim",
      "nvim-tree/nvim-web-devicons",
    },
    cmd = "Octo",
    keys = {
      { "<leader>gpl", "<cmd>Octo pr list<cr>", desc = "List PRs" },
      { "<leader>gps", "<cmd>Octo pr search<cr>", desc = "Search PRs" },
      { "<leader>gpc", "<cmd>Octo pr checkout<cr>", desc = "Checkout PR" },
      {
        "<leader>gpr",
        "<cmd>Octo pr search state:open draft:false review-requested:@me<cr>",
        desc = "PRs with review requested",
      },
      { "<leader>grs", "<cmd>Octo review start<cr>", desc = "Start review" },
      { "<leader>grd", "<cmd>Octo review discard<cr>", desc = "Discard review" },
      { "<leader>grr", "<cmd>Octo review resume<cr>", desc = "Resume review" },
      { "<leader>grS", "<cmd>Octo review submit<cr>", desc = "Submit review" },
      { "<leader>gc", "<cmd>Octo comment add<cr>", desc = "Add comment" },
    },
    config = function()
      require("octo").setup({
        use_local_fs = true,
        enable_builtin = true,
        default_to_resolve_thread = true,
        default_merge_method = "squash",
        picker = "snacks",
        reviews = {
          auto_show_threads = true,
        },
        mappings = {
          review_diff = {
            toggle_viewed = { lhs = "<leader>v", desc = "Toggle viewer viewed state" },
          },
        },
      })
      vim.keymap.set("n", "<leader>gpd", function()
        local buf = require("octo.utils").get_current_buffer()
        if buf and buf.node and buf.node.baseRefName and buf.node.headRefName then
          vim.cmd("DiffviewOpen origin/" .. buf.node.baseRefName .. "...origin/" .. buf.node.headRefName)
        else
          vim.notify("Not in an Octo PR buffer", vim.log.levels.WARN)
        end
      end, { desc = "PR diff in DiffView" })
    end,
  },
}
