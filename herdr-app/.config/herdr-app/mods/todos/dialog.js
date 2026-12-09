import { div } from "gpui-kit";
import { h_flex, v_flex, InputState, Input } from "gpui-base";
import { checking, closeOverlay, openOverlay, theme } from "herdr";
import { add, renameGroup, renameTodo } from "./store.js";

export function edit(entry) {
  openOverlay({ mod: "todos", kind: "dialog", width: 420, props: { rename: entry } });
}

export default class TodoDialog {
  constructor({ overlay, rename }, cx) {
    this.overlay = overlay;
    this.rename = rename;
    this.handle = cx.focus_handle();
    this.input = InputState.new({ value: rename?.label ?? "", placeholder: rename ? "Name" : "What needs doing?" });
    if (rename) this.input.set_selected_range({ start: 0, end: rename.label.length });
    this.input.on("focus", (_event, eventCx) => { this.focused = true; eventCx.notify(); });
    this.input.on("blur", (_event, eventCx) => { this.focused = false; eventCx.notify(); });
    this.input.on("submit", () => {
      const value = this.input.value();
      const saved = rename?.kind === "group" ? renameGroup(rename.label, value)
        : rename ? renameTodo(rename.id, value) : add(value);
      if (saved) closeOverlay(this.overlay);
    });
    if (checking()) return;
    this.input.focus();
    // Herdr can take focus while mounting the overlay.
    this.focusTimer = cx.timer.after(150, () => this.input.focus());
  }

  close() {
    this.focusTimer?.cancel();
    this.input.release();
    this.handle.release();
  }

  render() {
    const t = theme();
    return v_flex().id("add-todo-dialog").track_focus(this.handle).w_full().p(16).gap(10).bg(t.popover)
      .on_key_down((event, cx) => {
        if (event.key !== "escape") return;
        cx.stop_propagation();
        closeOverlay(this.overlay);
      })
      .child(h_flex().items_center().justify_between()
        .child(div().text_size(14).font_semibold().text_color(t.foreground)
          .child(this.rename?.kind === "group" ? "Rename group" : this.rename ? "Rename todo" : "Add todo"))
        .child(div().text_size(11).text_color(t.dim).child("Esc")))
      .child(Input.new(this.input).h(36).px(10).rounded(8).border_1().border_color(this.focused ? t.accent : t.input)
        .bg(t.background).text_size(13).text_color(t.foreground))
      .when(!this.rename, el => el.child(div().text_size(11.5).text_color(t.dim).child("#Category: todo")));
  }
}
