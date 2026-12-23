return {
  {
    "petertriho/nvim-scrollbar",
    config = function()
      require("scrollbar").setup({
        thumb = {
          blend = 40,
        },
      })
    end,
  },
}
