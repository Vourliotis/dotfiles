local M = {}

-- Sessions of the home server, from the last time an action ran there
local home_sessions = {}

--- Position of the first item that matches, or 0
---@param list table
---@param match fun(item:any):boolean
---@return integer
function M.index_of(list, match)
  for i, item in ipairs(list) do
    if match(item) then
      return i
    end
  end
  return 0
end

--- Whether a tab holds a pane
---@param window table A window from session.view
---@param block_id string
---@return boolean
function M.holds_block(window, block_id)
  for _, layer in ipairs(window.layers or {}) do
    for _, block in ipairs(layer.blocks or {}) do
      if block.block_id == block_id then
        return true
      end
    end
  end
  return false
end

--- The tab the action was started from, or 0
---@param ctx table The action's context
---@param windows table Windows from session.view
---@return integer
function M.current_tab(ctx, windows)
  return M.index_of(windows, function(window)
    if ctx.window_id then
      return window.window_id == ctx.window_id
    end
    return M.holds_block(window, ctx.block_id)
  end)
end

--- The session the action was started from, or 0
---@param ctx table The action's context
---@param sessions table Sessions from session.list
---@return integer
function M.current_session(ctx, sessions)
  return M.index_of(sessions, function(session)
    return session.session_id == ctx.session_id
  end)
end

--- Sessions on a server. Actions run on the home server, but their calls go to
--- the server of the focused session (ctx.server), and other servers are
--- reachable by name. Nothing reaches home from a remote session, so its
--- sessions are remembered from the last action that ran there.
---@param server string|nil Server name, nil for home
---@param ctx table The action's context
---@return table
function M.sessions_on(server, ctx)
  if server == nil then
    if ctx.server == nil then
      home_sessions = (rex.call('session.list') or {}).sessions or {}
    end
    return home_sessions
  end

  local ok, result
  if server == ctx.server then
    ok, result = pcall(rex.call, 'session.list')
  else
    ok, result = pcall(function()
      return rex.server(server).call('session.list')
    end)
  end
  return ok and result and result.sessions or {}
end

--- Servers in sidebar order: home first (as false), then the others
---@return table
function M.servers()
  local servers = { false }
  for _, name in ipairs(rex.servers() or {}) do
    table.insert(servers, name)
  end
  return servers
end

return M
