return {
  -- Oso Polar syntax highlighting + filetype detection
  -- https://github.com/osohq/polar.vim
  {
    "osohq/polar.vim",
    ft = "polar",
    init = function()
      -- Register the filetype up front so lazy can load the plugin on `ft`.
      -- (The plugin's own ftdetect would otherwise not run until loaded.)
      vim.filetype.add({ extension = { polar = "polar" } })
    end,
  },
}
