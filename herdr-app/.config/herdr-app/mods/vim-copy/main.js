import { View, div } from "gpui-kit";
import { h_flex } from "gpui-base";
import { checking, closeOverlay, focused, notify, openOverlay, panes, props, run, settings, terminalRows, terminals, theme } from "herdr";
import { Grid, moveCursor } from "./motions.js";

const arrows = { left: "h", down: "j", up: "k", right: "l" };
const pages = { pageup: -1, pagedown: 1, "ctrl-b": -1, "ctrl-f": 1, "ctrl-u": -0.5, "ctrl-d": 0.5 };
const badgeSize = { width: 100, height: 24 };
const bottomInset = 12;
let activeBadge = null;

function openBadge() {
  const viewport = globalThis.window.viewport_size();
  const zoom = settings().zoom ?? 1;
  return openOverlay({
    mod: "vim-copy",
    kind: "popup",
    frame: "none",
    ...badgeSize,
    at: {
      x: Math.max(0, (viewport.width - badgeSize.width * zoom) / 2),
      y: Math.max(0, viewport.height - (badgeSize.height + bottomInset) * zoom),
    },
    props: { badge: true },
  });
}

export default class VimCopy extends View {
  init(_options, cx) {
    this.handle = cx.focus_handle();
    this.pending = "";
    const { overlay, badge } = props() ?? {};
    this.overlay = overlay;
    this.badge = badge;
    if (checking() || !overlay) return;
    if (!badge) {
      // The palette entry opens a placeholder; the badge needs window coordinates.
      closeOverlay(overlay);
      if (activeBadge) closeOverlay(activeBadge);
      else activeBadge = openBadge();
      return;
    }
    const target = focused();
    if (!target?.terminal || !terminalRows(target.terminal, 0, 1)?.total) {
      closeOverlay(this.overlay);
      notify({ title: "Focus a terminal to enter Vim Copy Mode" });
      return;
    }
    this.terminal = target.terminal;
    this.pane = target.pane;
    const scroll = this.scroll();
    if (scroll?.from_bottom > 0) {
      this.cursor = { row: scroll.offset + scroll.len - 1, col: 0 };
      this.select();
    } else {
      run("terminal.select", { terminal: this.terminal, at: "cursor" });
    }
    this.handle.focus();
  }

  scroll() {
    return this.pane ? panes().find(pane => pane.pane === this.pane)?.scroll : null;
  }

  select() {
    run("terminal.select", {
      terminal: this.terminal,
      at: this.anchor ?? this.cursor,
      to: this.cursor,
      mode: this.linewise ? "line" : "cell",
    });
  }

  close() {
    if (this.badge && this.overlay === activeBadge) activeBadge = null;
    if (this.terminal) run("terminal.clear_selection", { terminal: this.terminal });
    this.handle.release();
  }

  keyDown(event, cx) {
    cx.stop_propagation();
    if (!this.terminal) return;
    if (["q", "escape", "ctrl-c", "ctrl-["].includes(event.keystroke)) {
      closeOverlay(this.overlay);
      return;
    }
    const { key, modifiers } = event;
    const chord = event.keystroke;
    const page = pages[chord];
    const copy = chord === "cmd-c" || chord === "ctrl-shift-c";
    if ((modifiers.control || modifiers.alt || modifiers.platform) && !page && !copy) return;

    const current = focused();
    if (current?.terminal !== this.terminal) {
      closeOverlay(this.overlay);
      return;
    }
    this.cursor ??= terminals().find(t => t.address === this.terminal)?.selection?.end;
    if (!this.cursor) return;

    const motion = arrows[key] ?? (modifiers.shift && /^[a-z]$/u.test(key) ? key.toUpperCase() : event.key_char ?? key);
    const pending = this.pending;
    this.pending = "";
    if (copy || motion === "Y" || motion === "y" && (this.anchor || pending === "y")) {
      if (!this.anchor && !copy) {
        this.anchor = this.cursor;
        this.linewise = true;
        this.select();
      }
      run("terminal.copy");
      closeOverlay(this.overlay);
      return;
    }

    const at = this.cursor;
    if (motion === "v" || motion === "V") {
      const linewise = motion === "V";
      this.anchor = this.anchor && this.linewise === linewise ? null : (this.anchor ?? at);
      this.linewise = !!this.anchor && linewise;
    } else if (motion === "y" || motion === "g" && pending !== "g") {
      this.pending = motion;
      return;
    } else {
      const grid = new Grid(this.terminal, at.row);
      if (!grid.total) {
        closeOverlay(this.overlay);
        return;
      }
      this.goalCol = page || motion === "j" || motion === "k" ? (this.goalCol ?? at.col) : null;
      this.cursor = moveCursor(grid, at, motion, page, page ? this.scroll()?.len : null, this.goalCol);
    }
    this.select();
  }

  render() {
    if (!this.badge && !checking()) return div();
    const t = theme();
    return h_flex().id("vim-copy-mode").track_focus(this.handle)
      .on_key_down((event, cx) => this.keyDown(event, cx))
      .size_full().items_center().justify_center().rounded(6)
      .bg(t.raised).text_size(12).text_color(t.accent).font_semibold()
      .child("Copy Mode");
  }
}
