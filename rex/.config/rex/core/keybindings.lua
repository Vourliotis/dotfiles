local bind = rex.bind
local unbind = rex.unbind

-- Unbind app shortcuts that steal keys from neovim and the shell
unbind('ctrl+d') -- split right
unbind('ctrl+f') -- find
unbind('ctrl+g') -- favorites
unbind('ctrl+k') -- switch session
unbind('ctrl+n') -- new window
unbind('ctrl+p') -- go to
unbind('ctrl+[') -- previous pane (ctrl+[ is Escape)
unbind('ctrl+]') -- next pane

-- Send ctrl+enter as its own key, instead of the newline Windows types for it
bind('ctrl+enter', 'pane.send_key', { key = 'ctrl+enter' })

-- Leader: press ` then a key, like tmux and herdr. Esc cancels
rex.mode('leader', { exclusive = true })
bind('`', 'client.mode.enter', { name = 'leader', once = true })
bind('leader/escape', 'client.mode.exit')

-- Type a literal backtick
bind('leader/`', 'pane.send_key', { key = '`' })

-- Tab management
bind('leader/c', 'tab_new_named')
bind('leader/t', 'tab_new_named')
bind('leader/,', 'client.tab.rename')
bind('leader/shift+x', 'client.tab.close')

-- Tab navigation
for i = 1, 9 do
  bind('leader/' .. i, 'client.tab.goto', { index = i })
end
bind('alt+j', 'tab_next_global')
bind('alt+k', 'tab_previous_global')

-- Move tabs up and down
bind('alt+shift+j', 'client.tab.move.forward')
bind('alt+shift+k', 'client.tab.move.backward')

-- Split panes
bind('leader/v', 'pane.split.right')
bind('leader/-', 'pane.split.down')

-- Pane navigation
bind('leader/h', 'pane.focus.left')
bind('leader/j', 'pane.focus.down')
bind('leader/k', 'pane.focus.up')
bind('leader/l', 'pane.focus.right')

-- Pane management
bind('leader/x', 'pane.close')
bind('leader/z', 'pane.zoom')
bind('leader/shift+,', 'pane.rename') -- `<
bind('leader/e', 'pane.copy_mode.enter')

-- Resize panes: `r, then h/j/k/l or arrows. Esc or Enter leaves
bind('leader/r', 'client.mode.enter', { name = 'resize' })
bind('resize/h', 'pane.resize', { direction = 'left' })
bind('resize/j', 'pane.resize', { direction = 'down' })
bind('resize/k', 'pane.resize', { direction = 'up' })
bind('resize/l', 'pane.resize', { direction = 'right' })
bind('resize/left', 'pane.resize', { direction = 'left' })
bind('resize/down', 'pane.resize', { direction = 'down' })
bind('resize/up', 'pane.resize', { direction = 'up' })
bind('resize/right', 'pane.resize', { direction = 'right' })
bind('resize/escape', 'client.mode.exit')
bind('resize/enter', 'client.mode.exit')

-- Session management
bind('leader/shift+n', 'session_new_named')
bind('leader/shift+4', 'session.rename') -- `$
bind('leader/shift+d', 'session.close')
bind('leader/w', 'session.switch')

-- Move sessions up and down
bind('alt+up', 'session_move_up')
bind('alt+down', 'session_move_down')

-- General
bind('leader/shift+/', 'client.palette.toggle') -- `?
bind('leader/f', 'pane.go_to')
bind('leader/o', 'pane.view_activity')
bind('leader/b', 'client.sidebar.toggle')
bind('leader/s', 'client.settings')
bind('leader/shift+r', 'client.config.reload')
