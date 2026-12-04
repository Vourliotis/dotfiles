local utils = require('core.utils')

local action = rex.action
local queue = rex.client.queue

--- Show a session at its first tab (step 1) or last tab (step -1)
---@param session table A session from session.list
---@param step integer
local function show(session, step)
  queue('session.select', { session_id = session.session_id })
  queue('client.tab.goto', { index = step > 0 and 1 or -1 })
end

--- Move to the next (step 1) or previous (step -1) tab in sidebar order:
--- this session, then other sessions on this machine, then other machines
---@param ctx table The action's context
---@param step integer
local function cycle_tab(ctx, step)
  -- Another tab in this session
  local view = rex.call('session.view', { session_id = ctx.session_id }) or {}
  local windows = view.windows or {}
  local tab = utils.current_tab(ctx, windows)
  if tab > 0 and windows[tab + step] then
    queue('client.tab.goto', { index = tab + step })
    return
  end

  -- Another session on this machine
  local sessions = utils.sessions_on(ctx.server, ctx)
  local current = utils.current_session(ctx, sessions)
  if current > 0 and sessions[current + step] then
    show(sessions[current + step], step)
    return
  end

  -- The next machine that has sessions
  local servers = utils.servers()
  local here = utils.index_of(servers, function(server)
    return server == (ctx.server or false)
  end)
  for offset = 1, #servers do
    local server = servers[((here - 1 + offset * step) % #servers) + 1]
    local others = utils.sessions_on(server or nil, ctx)
    if #others > 0 then
      show(others[step > 0 and 1 or #others], step)
      return
    end
  end
end

--- Move the focused session down (step 1) or up (step -1) on its machine
---@param ctx table The action's context
---@param step integer
local function move_session(ctx, step)
  local sessions = (rex.call('session.list') or {}).sessions or {}
  local current = utils.current_session(ctx, sessions)
  if current == 0 or not sessions[current + step] then
    return
  end

  -- session.move places a session before another one, or last when there is none
  local before = sessions[step > 0 and current + 2 or current - 1]
  rex.call('session.move', {
    session_id = ctx.session_id,
    before_session_id = before and before.session_id,
  })
end

-- New tab, always asking for a name
action({
  name = 'tab_new_named',
  title = 'New Tab (Named)…',
  category = 'Tabs',
  run = function()
    queue('client.tab.new')
    queue('client.tab.rename')
  end,
})

-- New session, always asking for a name
action({
  name = 'session_new_named',
  title = 'New Session (Named)…',
  category = 'Sessions',
  run = function()
    queue('session.new')
    queue('session.rename')
  end,
})

-- Cycle tabs across sessions and machines
action({
  name = 'tab_next_global',
  title = 'Next Tab (Everywhere)',
  category = 'Tabs',
  run = function(ctx)
    cycle_tab(ctx, 1)
  end,
})

action({
  name = 'tab_previous_global',
  title = 'Previous Tab (Everywhere)',
  category = 'Tabs',
  run = function(ctx)
    cycle_tab(ctx, -1)
  end,
})

-- Move sessions up and down
action({
  name = 'session_move_down',
  title = 'Move Session Down',
  category = 'Sessions',
  run = function(ctx)
    move_session(ctx, 1)
  end,
})

action({
  name = 'session_move_up',
  title = 'Move Session Up',
  category = 'Sessions',
  run = function(ctx)
    move_session(ctx, -1)
  end,
})
