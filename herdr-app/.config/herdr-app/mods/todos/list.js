import { div, svg } from "gpui-kit";
import { h_flex, v_flex, ScrollHandle } from "gpui-base";
import { focused, run, theme, window } from "herdr";
import { edit } from "./dialog.js";
import { openTodoMenu } from "./menu.js";
import { complete, completed, pending } from "./store.js";

function groups(items) {
  const sections = new Map([[null, []]]);
  for (const item of items) {
    if (!sections.has(item.section)) sections.set(item.section, []);
    sections.get(item.section).push(item);
  }
  return [...sections].filter(([, rows]) => rows.length > 0);
}

function toolbarButton(t, id, icon, label, action, active = false) {
  return h_flex().id(id).size(24).flex_none().items_center().justify_center().rounded(6)
    .text_color(active ? t.accent : t.muted).cursor_pointer()
    .hover(s => s.bg(t.hover).text_color(active ? t.accent : t.foreground))
    .tooltip(label).accessibility_label(label).on_click(action)
    .child(svg(`mods/workspace-chrome/${icon}.svg`).size(13));
}

function row(item, t, restoring, action) {
  return h_flex().id(item.key).min_h(28).pl(item.section ? 20 : 8).pr(6).py(5).gap(8)
    .min_w(0).flex_none().items_start().rounded(7)
    .hover(s => s.bg(t.hover))
    .on_click((event) => { if (event.click_count >= 2) edit(item); })
    .on_mouse_down("right", (_event, cx) => {
      cx.stop_propagation();
      openTodoMenu(item);
    })
    .child(h_flex().id(`todo-check-${item.id}`).size(14).mt(2).flex_none().rounded(4).border_1()
      .items_center().justify_center().border_color(restoring ? t.accent : t.muted).cursor_pointer()
      .accessibility_label(`${restoring ? "Restore" : "Complete"} ${item.label}`)
      .tooltip(restoring ? "Restore todo" : "Mark done")
      .hover(s => s.border_color(t.accent).bg(t.selected)).on_click(action)
      .when(restoring, el => el.text_size(10).text_color(t.accent).child("✓")))
    .child(div().flex_1().min_w(0).whitespace_normal().text_size(12.5).text_color(t.foreground).child(item.label));
}

export default class TodoList {
  constructor(cx) {
    this.handle = cx.focus_handle();
    this.scroll = ScrollHandle.new();
  }

  close() {
    this.timer?.cancel();
    this.scroll.release();
    this.handle.release();
  }

  entries() {
    return groups(this.showCompleted ? completed() : pending()).flatMap(([section, items]) => [
      ...(section ? [{ key: `group:${section}`, kind: "group", label: section }] : []),
      ...items.map(item => ({ key: `todo:${item.id}`, kind: "todo", id: item.id, label: item.text, section })),
    ]);
  }

  toggleCompleted(cx) {
    this.showCompleted = !this.showCompleted;
    this.cursor = null;
    const rows = this.entries();
    this.select(rows, this.index(rows));
    cx.notify();
  }

  add(cx) {
    if (this.showCompleted) this.toggleCompleted(cx);
    run("mod.open", { name: "todos" });
  }

  index(rows) {
    const at = rows.findIndex(entry => entry.key === this.cursor);
    return at < 0 ? rows.findIndex(entry => entry.kind === "todo") : at;
  }

  focus(cx) {
    const rows = this.entries();
    this.select(rows, this.index(rows));
    this.handle.focus();
    cx.notify();
  }

  select(rows, index) {
    if (!rows.length) { this.cursor = null; return; }
    const at = Math.max(0, Math.min(index, rows.length - 1));
    this.cursor = rows[at].key;
    this.scroll.scroll_to_item(at);
  }

  keys(event, cx) {
    const { key, modifiers } = event;
    if (modifiers.control || modifiers.alt || modifiers.platform) return;
    const rows = this.entries();
    const at = this.index(rows);
    const entry = rows[at];
    if (key === "j" || key === "down") this.select(rows, at + 1);
    else if (key === "k" || key === "up") this.select(rows, at < 0 ? 0 : at - 1);
    else if (key === "h" || key === "escape") {
      const pane = focused()?.pane;
      if (pane) run("pane.focus", { pane });
    } else if (key === "a") this.add(cx);
    else if (key === "c") this.toggleCompleted(cx);
    else if (key === "u" && this.lastDone != null) this.undo();
    else if (key === "r" && entry) edit(entry);
    else if ((key === "enter" || key === "space" || key === "l") && entry) {
      if (entry.kind === "group") edit(entry);
      else this.toggleDone(entry.id, cx);
    } else return;
    cx.stop_propagation();
    cx.notify();
  }

  toggleDone(id, cx) {
    const key = `todo:${id}`;
    const at = this.entries().findIndex(entry => entry.key === key);
    const restoring = Boolean(this.showCompleted);
    complete(id, !restoring);
    if (this.cursor === key) this.select(this.entries(), at);
    if (restoring) {
      if (this.lastDone === id) this.lastDone = null;
      cx.notify();
      return;
    }
    this.timer?.cancel();
    this.lastDone = id;
    this.timer = cx.timer.after(5500, timerCx => {
      this.lastDone = null;
      timerCx.notify();
    });
  }

  undo() {
    this.timer?.cancel();
    const id = this.lastDone;
    this.lastDone = null;
    complete(id, false);
  }

  render() {
    const t = theme();
    const rows = this.entries();
    const archive = this.showCompleted;
    const switchLabel = archive ? "Show open todos (C)" : "Show completed todos (C)";
    const cursor = this.index(rows);
    const highlight = window()?.active !== false;
    const heading = h_flex().h(30).pl(8).pr(6).gap(2).flex_none().items_center()
      .child(div().flex_1().text_size(11.5).font_medium().text_color(t.dim).child(archive ? "Completed" : "Open"))
      .child(toolbarButton(t, "todo-completed", "circle-check", switchLabel, (_e, cx) => this.toggleCompleted(cx), archive))
      .child(toolbarButton(t, "todo-add", "plus", "Add todo", (_e, cx) => this.add(cx)));
    return v_flex().id("todos-panel").on_key_down((e, cx) => this.keys(e, cx))
      .when(cursor < 0, el => el.track_focus(this.handle))
      .size_full().min_h(0).px(8).pt(4).pb(8).gap(2).bg(t.chrome)
      .child(heading)
      .child(v_flex().id("todos-list").flex_1().min_h(0).gap(2).overflow_y_scrollbar().mode("hover")
        .track_scroll(this.scroll)
        .when(!rows.length, el => el.child(div().px(8).py(5).text_size(11.5).text_color(t.dim)
          .child(archive ? "No completed todos" : "No todos")))
        .children(rows.map((entry, index) => {
          const item = entry.kind === "group"
            ? h_flex().id(entry.key).h(29).px(8).items_center().min_w(0).flex_none().rounded(7).text_size(13)
              .font_semibold().text_color(t.foreground).hover(s => s.bg(t.hover)).tooltip("Double-click to rename")
              .on_click(e => { if (e.click_count >= 2) edit(entry); }).child(div().min_w(0).truncate().child(entry.label))
            : row(entry, t, archive, (_e, cx) => { cx.stop_propagation(); this.toggleDone(entry.id, cx); });
          item.when(index === cursor, el => el.track_focus(this.handle)
            .when(highlight, focusedRow => focusedRow.focus(s => s.bg(t.selected))));
          return item;
        })))
      .when(!archive && this.lastDone != null && completed().some(item => item.id === this.lastDone), el => el.child(
        h_flex().h(30).px(7).flex_none().items_center().justify_between()
          .child(div().text_size(11.5).text_color(t.dim).child("Completed"))
          .child(div().id("todo-undo").px(6).py(3).rounded(4).text_size(12).text_color(t.accent)
            .cursor_pointer().hover(s => s.bg(t.hover)).on_click(() => this.undo()).child("Undo"))));
  }
}
