return {
  {
    "NeogitOrg/neogit",
    dependencies = {
      "nvim-lua/plenary.nvim",
      "sindrets/diffview.nvim",
      "folke/snacks.nvim",
    },
    opts = {
      graph_style = "kitty",
      -- Skip fetching recent commits on every status refresh
      status = {
        recent_commit_count = 0,
      },
      -- Avoid extra refreshes while Neogit is open (large monorepo)
      filewatcher = {
        enabled = false,
      },
      -- Hide sections that add git work without much daily value
      sections = {
        stashes = { hidden = true },
        unpulled_upstream = { hidden = true },
        unpulled_pushRemote = { hidden = true },
        recent = { hidden = true },
        rebase = { hidden = true },
      },
    },
  },
}
