import { div, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { closeOverlay, openOverlay, theme } from "herdr";
import { edit } from "./dialog.js";
import { deleteTodo } from "./store.js";

export function openTodoMenu(entry) {
  openOverlay({ mod: "todos", kind: "popup", width: 168, height: 72, props: { menu: entry } });
}

export default class TodoMenu {
  constructor({ menu, overlay }, cx) {
    this.overlay = overlay;
    this.items = [
      { label: "Rename", icon: "square-pen", action: () => edit(menu) },
      { label: "Delete", icon: "x", action: () => deleteTodo(menu.id), destructive: true },
    ];
    this.index = 0;
    this.handle = cx.focus_handle();
    this.handle.focus();
  }

  close() {
    this.handle.release();
  }

  choose(item) {
    closeOverlay(this.overlay);
    item.action();
  }

  keys(event, cx) {
    const { key } = event;
    const size = this.items.length;
    if (key === "down" || key === "j") this.index = (this.index + 1) % size;
    else if (key === "up" || key === "k") this.index = (this.index + size - 1) % size;
    else if (key === "enter") this.choose(this.items[this.index]);
    else if (key === "escape") closeOverlay(this.overlay);
    else return;
    cx.stop_propagation();
    cx.notify();
  }

  render() {
    const t = theme();
    return v_flex().id("todo-menu").track_focus(this.handle).w_full().p(5).bg(t.popover)
      .on_key_down((event, cx) => this.keys(event, cx))
      .children(this.items.map((item, index) => h_flex().id(`todo-menu-${index}`).h(31).px(8).gap(9)
        .items_center().rounded(7).text_size(12.8).text_color(item.destructive ? t.blocked : t.foreground)
        .when(this.index === index, el => el.bg(t.selected)).hover(s => s.bg(t.hover)).cursor_pointer()
        .on_click(() => this.choose(item))
        .child(svg(`mods/workspace-chrome/${item.icon}.svg`).size(14).flex_none()
          .text_color(item.destructive ? t.blocked : t.muted))
        .child(div().child(item.label))));
  }
}
