import { div } from "gpui-kit";
import { h_flex } from "gpui-base";
import { closeOverlay, focused, notify, openOverlay, panes, run, theme } from "herdr";
import { workView } from "./tabs.js";

const DIRECTIONS = { h: "left", j: "down", k: "up", l: "right" };
const STEP = 48;

export function openResizeMode() {
  const work = workView();
  if (work && work.active !== "terminals-view") return;
  const target = focused();
  if (!target?.pane) return;
  const tab = panes().filter(pane => pane.tab === target.tab);
  if (tab.length < 2) {
    notify({ title: "Split a pane to resize" });
    return;
  }
  if (tab.some(pane => pane.zoomed)) {
    notify({ title: "Unzoom to resize panes" });
    return;
  }
  openOverlay({
    mod: "space-tree",
    kind: "popup",
    at: "top",
    offset: 44,
    width: 250,
    props: { picker: "resize", pane: target.pane },
  });
}

export class ResizeMode {
  constructor({ overlay, pane }, cx) {
    this.overlay = overlay;
    this.pane = pane;
    this.handle = cx.focus_handle();
    this.handle.focus();
  }

  close() {
    this.handle.release();
  }

  keyDown(event, cx) {
    const { key, modifiers } = event;
    if (modifiers.control || modifiers.alt || modifiers.platform) return;
    cx.stop_propagation();
    if (key === "escape" || key === "enter") {
      closeOverlay(this.overlay);
      return;
    }
    if (Object.hasOwn(DIRECTIONS, key)) {
      run("pane.resize", { pane: this.pane, direction: DIRECTIONS[key], px: STEP });
    }
  }

  render() {
    const t = theme();
    return h_flex().id("pane-resize-mode").track_focus(this.handle)
      .on_key_down((event, cx) => this.keyDown(event, cx))
      .w_full().px(12).py(8).gap(12).items_center().bg(t.popover).text_size(12)
      .child(div().flex_1().font_medium().text_color(t.foreground).child("Resize panes"))
      .child(div().text_color(t.muted).child("h j k l"))
      .child(div().text_color(t.dim).child("Esc"));
  }
}
