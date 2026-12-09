import { div } from "gpui-kit";
import { v_flex } from "gpui-base";
import { closeOverlay, run, spaces, theme } from "herdr";

export default class SpacePicker {
  constructor(overlay, cx) {
    this.overlay = overlay;
    this.selected = spaces().find(space => space.active)?.id;
    this.handle = cx.focus_handle();
    this.handle.focus();
  }

  close() {
    this.handle.release();
  }

  choose(id) {
    closeOverlay(this.overlay);
    if (id) run("space.select", { id });
  }

  navigate(event, cx) {
    const list = spaces();
    const index = Math.max(0, list.findIndex(s => s.id === this.selected));
    const key = event.key;
    if (key === "enter") this.choose(list[index]?.id);
    else if (key === "escape") closeOverlay(this.overlay);
    else if (/^[1-9]$/.test(key) && list[Number(key) - 1]) this.choose(list[Number(key) - 1].id);
    else if (list.length && ["j", "k", "up", "down"].includes(key)) {
      const delta = key === "j" || key === "down" ? 1 : -1;
      this.selected = list[(index + delta + list.length) % list.length].id;
      cx.notify();
    } else return;
    cx.stop_propagation();
  }

  render() {
    const t = theme();
    const list = spaces();
    const index = Math.max(0, list.findIndex(s => s.id === this.selected));
    const first = Math.max(0, Math.min(index - 5, list.length - 10));
    return v_flex().id("space-picker").track_focus(this.handle)
      .on_key_down((event, cx) => this.navigate(event, cx))
      .w_full().p(14).gap(4).bg(t.popover).text_color(t.foreground)
      .child(div().pb(6).text_size(14).font_semibold().child("Go to space"))
      .when(!list.length, el => el.child(div().py(6).text_color(t.muted).child("No spaces yet")))
      .children(list.slice(first, first + 10).map((s, i) => div().id(s.id).h(28).px(8).flex().items_center()
        .rounded(5).cursor_pointer().hover(style => style.bg(t.hover))
        .when(index === first + i, el => el.bg(t.selected))
        .on_click(() => this.choose(s.id))
        .child(div().truncate().child((first + i + 1) + ". " + s.name))))
      .child(div().pt(6).text_size(11).text_color(t.dim).child("J / K to move · Enter to open · Esc to close"));
  }
}
