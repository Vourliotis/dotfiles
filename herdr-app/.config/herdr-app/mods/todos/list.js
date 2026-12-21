import { div, svg } from "gpui-kit";
import { h_flex, v_flex, ScrollHandle } from "gpui-base";
import { focused, openOverlay, run, theme, window } from "herdr";
import { edit } from "./dialog.js";
import { openTodoMenu } from "./menu.js";
import { complete, completed, deleteTodo, pending } from "./store.js";

function groups(items) {
  const sections = new Map([[null, []]]);
  for (const item of items) {
    if (!sections.has(item.section)) sections.set(item.section, []);
    sections.get(item.section).push(item);
  }
  return [...sections].filter(([, rows]) => rows.length > 0);
}

function groupRow(entry, t) {
  return h_flex().id(entry.key).h(24).px(8).gap(8).items_center().min_w(0).flex_none().rounded(8)
    .hover(s => s.bg(t.hover)).tooltip("Double-click to rename")
    .on_click(e => { if (e.click_count >= 2) edit(entry); })
    .child(div().flex_1().min_w(0).truncate().text_size(13).font_semibold().text_color(t.foreground).child(entry.label))
    .child(div().flex_none().text_size(11).text_color(t.muted).child(String(entry.count)));
}

function row(item, t, restoring, action) {
  return h_flex().id(item.key).min_h(30).px(8).py(6).gap(9)
    .min_w(0).flex_none().items_start().rounded(8).hover(s => s.bg(t.hover))
    .on_click(e => { if (e.click_count >= 2) edit(item); })
    .on_mouse_down("right", (_event, cx) => {
      cx.stop_propagation();
      openTodoMenu(item);
    })
    .child(h_flex().id(`todo-check-${item.id}`).size(14).mt(2).flex_none().rounded(4)
      .items_center().justify_center().cursor_pointer()
      .when(!restoring, el => el.border_1().border_color(t.dim)
        .hover(s => s.border_color(t.muted).bg(t.selected)))
      .accessibility_label(`${restoring ? "Restore" : "Complete"} ${item.label}`)
      .tooltip(restoring ? "Restore todo" : "Mark done")
      .on_click(action)
      .when(restoring, el => el.bg(t.ansi2)
        .child(h_flex().size_full().rounded(4).items_center().justify_center().bg(t.ansi6.slice(0, 7) + "99")
          .child(svg("mods/workspace-chrome/check.svg").size(12).text_color(t.chrome)))))
    .child(div().flex_1().min_w(0).whitespace_normal().text_size(12).line_height("18px")
      .text_color(restoring ? t.muted : t.foreground).child(item.label));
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
      ...(section ? [{ key: `group:${section}`, kind: "group", label: section, section, count: items.length }] : []),
      ...items.map(item => ({ key: `todo:${item.id}`, kind: "todo", id: item.id, label: item.text, section })),
    ]);
  }

  toggleCompleted(cx) {
    this.deleteKey = null;
    this.showCompleted = !this.showCompleted;
    this.cursor = null;
    const rows = this.entries();
    this.select(rows, this.index(rows));
    cx.notify();
  }

  index(rows) {
    const at = rows.findIndex(entry => entry.key === this.cursor);
    return at < 0 ? rows.findIndex(entry => entry.kind === "todo") : at;
  }

  focus(cx) {
    this.deleteKey = null;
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
    const armed = this.deleteKey;
    this.deleteKey = null;
    if (key === "j" || key === "down") this.select(rows, at + 1);
    else if (key === "k" || key === "up") this.select(rows, at < 0 ? 0 : at - 1);
    else if (key === "h" || key === "escape") {
      const pane = focused()?.pane;
      if (pane) run("pane.focus", { pane });
    } else if (key === "a" || key === "A") {
      const section = (modifiers.shift || key === "A") ? entry?.section : null;
      if (this.showCompleted) this.toggleCompleted(cx);
      if (section) openOverlay({ mod: "todos", kind: "dialog", width: 420, props: { section } });
      else run("mod.open", { name: "todos" });
    } else if (key === "c") this.toggleCompleted(cx);
    else if (key === "u" && this.recent) this.undo(cx);
    else if (key === "r" && entry) edit(entry);
    else if (key === "d" && entry?.kind === "todo" && !modifiers.shift && !event.is_held) {
      if (armed?.id === entry.id && Date.now() < armed.until) this.change(entry.id, "delete", cx);
      else this.deleteKey = { id: entry.id, until: Date.now() + 650 };
    } else if ((key === "enter" || key === "space" || key === "l") && entry) {
      if (entry.kind === "group") edit(entry);
      else this.change(entry.id, "toggle", cx);
    } else return;
    cx.stop_propagation();
    cx.notify();
  }

  change(id, action, cx) {
    const deleting = action === "delete";
    const rows = this.entries();
    const at = rows.findIndex(entry => entry.id === id);
    if (at < 0) return;
    const restore = this.showCompleted;
    const undo = deleting ? deleteTodo(id) : complete(id, !restore);
    if (!undo) return;
    this.deleteKey = null;
    if (this.index(rows) === at) {
      const next = rows.slice(at + 1).find(r => r.kind === "todo")
        ?? rows.slice(0, at).reverse().find(r => r.kind === "todo");
      const remaining = this.entries();
      this.select(remaining, remaining.findIndex(r => r.key === next?.key));
    }
    this.timer?.cancel();
    this.recent = { id, undo, label: deleting ? "Deleted" : restore ? "Restored" : "Completed" };
    this.timer = cx.timer.after(5500, timerCx => {
      this.recent = null;
      timerCx.notify();
    });
    cx.notify();
  }

  undo(cx) {
    if (!this.recent) return;
    this.timer?.cancel();
    const { id, undo } = this.recent;
    this.recent = null;
    undo();
    const rows = this.entries();
    const at = rows.findIndex(r => r.id === id);
    if (at >= 0) this.select(rows, at);
    cx.notify();
  }

  render() {
    const t = theme();
    const rows = this.entries();
    const archive = this.showCompleted;
    const switchLabel = archive ? "Show open todos (C)" : "Show completed todos (C)";
    const cursor = this.index(rows);
    const highlight = window()?.active !== false;
    const heading = h_flex().id("todo-view").h(30).px(8).gap(8).flex_none().items_center()
      .cursor_pointer().tooltip(switchLabel).accessibility_label(switchLabel)
      .text_size(11).text_color(t.muted).hover(s => s.text_color(t.foreground))
      .on_click((_e, cx) => this.toggleCompleted(cx))
      .child(archive ? "Completed" : "Open")
      .child(div().flex_1().h(1).bg(t.border));
    return v_flex().id("todos-panel").on_key_down((e, cx) => this.keys(e, cx))
      .when(cursor < 0, el => el.track_focus(this.handle))
      .size_full().min_h(0).px(8).pt(4).pb(8).gap(2).bg(t.chrome)
      .child(heading)
      .child(v_flex().id("todos-list").flex_1().min_h(0).gap(2).overflow_y_scrollbar().mode("hover")
        .track_scroll(this.scroll)
        .when(!rows.length, el => el.child(div().px(8).py(6).text_size(12).text_color(t.muted)
          .child(archive ? "No completed todos" : "No open todos")))
        .children(rows.map((entry, index) => {
          const item = entry.kind === "group"
            ? groupRow(entry, t).mt(index ? 12 : 2)
            : row(entry, t, archive, (_e, cx) => {
              cx.stop_propagation();
              this.change(entry.id, "toggle", cx);
            });
          return item.when(index === cursor, el => el.track_focus(this.handle)
            .when(highlight, focusedRow => focusedRow.focus(s => s.bg(t.selected).font_medium())));
        })))
      .when(!!this.recent, el => el.child(
        h_flex().h(30).px(8).flex_none().items_center().justify_between()
          .child(div().text_size(12).text_color(t.muted).child(this.recent.label))
          .child(div().id("todo-undo").py(3).text_size(12).text_color(t.accent).tooltip("Undo (U)")
            .cursor_pointer().hover(s => s.text_color(t.foreground)).on_click((_e, cx) => this.undo(cx)).child("Undo"))));
  }
}
