return {
  dir = "/Applications/Ghostty.app/Contents/Resources/vim/vimfiles",
  name = "ghostty",
  lazy = false,
  cond = vim.env.GHOSTTY_RESOURCES_DIR ~= nil,
}
