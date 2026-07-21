return {
  {
    "pi-nvim",
    virtual = true,
    config = function()
      local pi_term_buf = nil
      local pi_term_chan = nil

      -- Open pi in a terminal buffer with full TUI
      -- Usage: :Pi [args]
      vim.api.nvim_create_user_command("Pi", function(opts)
        local args = opts.args or ""
        local cmd = "pi"
        if args ~= "" then
          cmd = cmd .. " " .. args
        end

        vim.cmd("enew")
        local buf = vim.api.nvim_get_current_buf()
        pi_term_chan = vim.fn.termopen(cmd, {
          on_exit = function(_, _, _)
            if vim.api.nvim_buf_is_valid(buf) then
              vim.api.nvim_buf_delete(buf, { force = true })
            end
            pi_term_buf = nil
            pi_term_chan = nil
          end,
        })
        pi_term_buf = buf

        vim.api.nvim_buf_set_name(buf, "pi")
        vim.bo[buf].filetype = "pi"
        vim.cmd("startinsert")
      end, {
        nargs = "*",
        desc = "Open pi coding agent in a terminal buffer",
      })

      -- Compose buffer: edit with full vim, then send to pi
      -- Usage: :PiCompose or <leader>pe from a pi buffer
      vim.api.nvim_create_user_command("PiCompose", function()
        if not pi_term_buf or not vim.api.nvim_buf_is_valid(pi_term_buf) then
          vim.notify("Pi is not running. Use :Pi to start.", vim.log.levels.ERROR)
          return
        end

        -- Create a small scratch buffer at the bottom
        vim.cmd("botright 10split")
        local compose_buf = vim.api.nvim_create_buf(false, true)
        vim.api.nvim_set_current_buf(compose_buf)
        vim.bo[compose_buf].buftype = "nofile"
        vim.bo[compose_buf].bufhidden = "wipe"
        vim.bo[compose_buf].filetype = "markdown"
        vim.api.nvim_buf_set_name(compose_buf, "pi://compose")
        vim.wo.number = false
        vim.wo.relativenumber = false
        vim.wo.signcolumn = "no"
        vim.wo.winfixheight = true

        local function send_and_close()
          local lines = vim.api.nvim_buf_get_lines(compose_buf, 0, -1, false)
          local text = table.concat(lines, "\n")
          text = vim.trim(text)
          if #text == 0 then
            vim.notify("Empty prompt, not sending", vim.log.levels.WARN)
            return
          end

          -- Close compose window
          local win = vim.api.nvim_get_current_win()
          vim.api.nvim_win_close(win, true)

          -- Find pi window and focus it
          for _, w in ipairs(vim.api.nvim_list_wins()) do
            if vim.api.nvim_win_get_buf(w) == pi_term_buf then
              vim.api.nvim_set_current_win(w)
              break
            end
          end

          -- Send text to pi terminal
          -- First clear any existing input with ctrl+u, then type + enter
          vim.fn.chansend(pi_term_chan, "\x15") -- ctrl+u: clear line
          vim.fn.chansend(pi_term_chan, text)
          vim.fn.chansend(pi_term_chan, "\r")   -- enter
          vim.cmd("startinsert")
        end

        -- Keymaps for compose buffer
        local opts = { buffer = compose_buf, silent = true }
        -- Send with Enter in normal mode
        vim.keymap.set("n", "<CR>", send_and_close,
          vim.tbl_extend("force", opts, { desc = "Send to Pi" }))
        -- Cancel with q or Esc
        vim.keymap.set("n", "q", function()
          vim.api.nvim_win_close(0, true)
        end, vim.tbl_extend("force", opts, { desc = "Cancel" }))
        vim.keymap.set("n", "<Esc>", function()
          vim.api.nvim_win_close(0, true)
        end, vim.tbl_extend("force", opts, { desc = "Cancel" }))

        vim.cmd("startinsert")
      end, { desc = "Open compose buffer for Pi" })

      -- Send visual selection to Pi with a question
      -- Usage: select text, then :'<,'>PiAsk explain this
      vim.api.nvim_create_user_command("PiAsk", function(opts)
        if not pi_term_buf or not vim.api.nvim_buf_is_valid(pi_term_buf) then
          vim.notify("Pi is not running. Use :Pi to start.", vim.log.levels.ERROR)
          return
        end

        local start_pos = vim.fn.getpos("'<")
        local end_pos = vim.fn.getpos("'>")
        local lines = vim.fn.getregion(start_pos, end_pos, { type = vim.fn.visualmode() })
        local selection = table.concat(lines, "\n")
        local file = vim.fn.expand("%:.")
        local ft = vim.bo.filetype or ""
        local question = opts.args or "explain this"

        local prompt = question .. "\n\n```" .. ft .. "\n// " .. file .. "\n" .. selection .. "\n```"

        -- Find pi window and focus it
        for _, w in ipairs(vim.api.nvim_list_wins()) do
          if vim.api.nvim_win_get_buf(w) == pi_term_buf then
            vim.api.nvim_set_current_win(w)
            break
          end
        end

        vim.fn.chansend(pi_term_chan, "\x15")
        vim.fn.chansend(pi_term_chan, prompt)
        vim.fn.chansend(pi_term_chan, "\r")
        vim.cmd("startinsert")
      end, {
        nargs = "?",
        range = true,
        desc = "Ask Pi about visual selection",
      })

      -- Autocommands for pi filetype
      local augroup = vim.api.nvim_create_augroup("PiTerminal", { clear = true })

      vim.api.nvim_create_autocmd("TermEnter", {
        group = augroup,
        callback = function()
          if vim.bo.filetype == "pi" then
            vim.cmd("startinsert")
          end
        end,
      })

      vim.api.nvim_create_autocmd("FileType", {
        group = augroup,
        pattern = "pi",
        callback = function()
          vim.wo.number = false
          vim.wo.relativenumber = false
          vim.wo.signcolumn = "no"
          vim.wo.statuscolumn = ""

          -- Single Escape exits to normal mode (pi uses ctrl+x for abort instead)
          vim.keymap.set("t", "<Esc>", [[<C-\><C-n>]], { buffer = true, silent = true, desc = "Exit to normal mode" })

          -- Open compose buffer from pi terminal
          vim.keymap.set("t", "<C-e>", function()
            vim.cmd("stopinsert")
            vim.cmd("PiCompose")
          end, { buffer = true, silent = true, desc = "Open Pi compose buffer" })
        end,
      })

      -- Cleanup on exit
      vim.api.nvim_create_autocmd("VimLeavePre", {
        callback = function()
          if pi_term_chan then
            vim.fn.jobstop(pi_term_chan)
          end
        end,
      })
    end,
  },
}
