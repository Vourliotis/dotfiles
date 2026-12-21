import { div } from "gpui-kit";
import { h_flex, v_flex, InputState, Input } from "gpui-base";
import { checking, closeOverlay, openOverlay, theme } from "herdr";
import { add, categories, renameGroup, renameTodo } from "./store.js";

export function edit(entry) {
  openOverlay({ mod: "todos", kind: "dialog", width: 420, props: { rename: entry } });
}

// Prefer exact and prefix matches, then rank subsequences by gaps.
function score(name, query) {
  const text = name.toLowerCase();
  if (text === query) return 0;
  if (text.startsWith(query)) return 1;
  let next = 0, gaps = 0;
  for (const ch of query) {
    const pos = text.indexOf(ch, next);
    if (pos < 0) return Infinity;
    gaps += pos - next;
    next = pos + ch.length;
  }
  return 2 + gaps;
}

function suggestions(value) {
  if (!value.startsWith("#") || value.includes(":")) return [];
  const query = value.slice(1).trim().toLowerCase();
  return categories().map(name => ({ name, score: score(name, query) }))
    .filter(match => Number.isFinite(match.score))
    .sort((a, b) => a.score - b.score || a.name.localeCompare(b.name))
    .map(match => match.name);
}

export default class TodoDialog {
  constructor({ overlay, rename, section }, cx) {
    this.overlay = overlay;
    this.rename = rename;
    this.section = section;
    this.handle = cx.focus_handle();
    this.at = 0;
    const value = rename?.label ?? (section ? `#${section}: ` : "");
    this.input = InputState.new({ value, placeholder: rename ? "Name" : "What needs doing?" });
    if (section) this.input.set_selected_range({ start: value.length, end: value.length });
    if (rename) this.input.set_selected_range({ start: 0, end: rename.label.length });
    this.input.on("focus", (_event, eventCx) => { this.focused = true; eventCx.notify(); });
    this.input.on("blur", (_event, eventCx) => { this.focused = false; eventCx.notify(); });
    this.input.on("change", (_e, cx) => { this.at = 0; cx.notify(); });
    this.input.on("submit", (_e, cx) => this.submit(cx));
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

  choose(section, cx) {
    this.section = section;
    const prefix = `#${section}: `;
    this.input.set_value(prefix);
    this.input.set_selected_range({ start: prefix.length, end: prefix.length });
    this.input.focus();
    this.at = 0;
    cx.notify();
  }

  submit(cx) {
    const value = this.input.value();
    if (!this.rename) {
      const match = suggestions(value)[this.at];
      if (match) return this.choose(match, cx);
      if (value.startsWith("#") && !value.includes(":")) {
        const name = value.slice(1).trim();
        if (name) this.choose(name, cx);
        return;
      }
    }
    const saved = this.rename?.kind === "group" ? renameGroup(this.rename.label, value)
      : this.rename ? renameTodo(this.rename.id, value) : add(value, this.section);
    if (saved) closeOverlay(this.overlay);
  }

  keys(event, cx, matches) {
    if (event.key === "escape") closeOverlay(this.overlay);
    else if (!matches.length) return;
    else if (event.key === "tab") this.choose(matches[this.at], cx);
    else if (event.key === "down") this.at = (this.at + 1) % matches.length;
    else if (event.key === "up") this.at = (this.at + matches.length - 1) % matches.length;
    else return;
    cx.stop_propagation();
    cx.notify();
  }

  render() {
    const t = theme();
    const matches = this.rename ? [] : suggestions(this.input.value());
    const start = Math.max(0, this.at - 4);
    return v_flex().id("add-todo-dialog").track_focus(this.handle).w_full().p(16).gap(10).bg(t.popover)
      .on_key_down((e, cx) => this.keys(e, cx, matches))
      .child(h_flex().items_center().justify_between()
        .child(div().text_size(14).font_semibold().text_color(t.foreground)
          .child(this.rename?.kind === "group" ? "Rename group" : this.rename ? "Rename todo" : "Add todo"))
        .child(div().text_size(11).text_color(t.dim).child("Esc")))
      .child(Input.new(this.input).h(36).px(10).rounded(8).border_1().border_color(this.focused ? t.accent : t.input)
        .bg(t.background).text_size(13).text_color(t.foreground))
      .when(matches.length > 0, el => el.child(v_flex().gap(2)
        .children(matches.slice(start, start + 5).map((name, i) => h_flex().id(`category-${start + i}`)
          .h(30).px(8).rounded(8).items_center().cursor_pointer().text_size(12).text_color(t.foreground)
          .when(start + i === this.at, item => item.bg(t.selected).font_medium())
          .when(start + i !== this.at, item => item.hover(s => s.bg(t.hover)))
          .on_click((_e, cx) => this.choose(name, cx))
          .child(div().min_w(0).truncate().child(name))))))
      .when(!this.rename && !this.input.value(), el => el.child(div().text_size(11).text_color(t.muted)
        .child("#Category: todo")));
  }
}
