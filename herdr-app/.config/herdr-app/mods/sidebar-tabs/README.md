# Right sidebar

Paths are relative to `~/.config/herdr-app/`.
`layouts/herdrdr.json` defines the panels. One panel shows its icon and title.
With several, the icons stay in the order of `right-tabs.children`.

## Add a panel

1. Install `mods/notes/main.js` and set `"place": "none"` in its `mod.json`.
2. Merge this block by `id` into `right-sidebar` → `right-tabs` → `children`.

```json
{
  "id": "notes",
  "type": "block",
  "content": {
    "mod": "notes",
    "props": {
      "sidebarTitle": "Notes",
      "sidebarIcon": "mods/workspace-chrome/file-text.svg"
    }
  }
}
```

3. Optionally add `"alt-shift-n": "sidebar-tabs.notes"` under `layout:herdrdr` in `keys.json`.

`id` must be unique in the layout. `content.mod` names the mod folder.
The shortcut opens the panel. Press it again to send `focus-list` to the mod.
Use `sidebar-tabs.show-notes` to show it without taking focus.
Reserve `toggle` and the `show-` prefix for sidebar commands.

## Optional

- `sidebarShortTitle` replaces a long title in a narrow sidebar.
- `sidebarCountLabel` describes the count on hover.
- Publish a count with `setShared("sidebar.notes.count", count)` when it changes.
  The key uses the block ID. Zero is visible. Set it to `null` to hide it.

## Private installs

Start from the public layout and keys on each install. Merge by block ID and
key chord. Keep `herdrdr` and the default `todos` panel. Write local copies
outside the public repo. Check files and parent directories for Stow symlinks.

Run the installer twice. Each panel should appear once, and the public repo
should stay clean.
