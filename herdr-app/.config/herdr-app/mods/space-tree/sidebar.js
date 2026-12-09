import { div, image, svg } from "gpui-kit";
import { h_flex, v_flex, ScrollHandle } from "gpui-base";
import { layout, openOverlay, run, settings, spaces, theme } from "herdr";
import Reorder from "./reorder.js";
import { inTerminals, panesByTab, tabName } from "./tabs.js";
import { ROW_GAP, describeTree } from "./tree.js";

const icon = (name, size = 14) => svg(`mods/workspace-chrome/${name}.svg`).size(size).flex_none();
const stop = (_e, cx) => cx.stop_propagation();
const leadingEmoji = /^(?:\p{Regional_Indicator}{2}|\p{Extended_Pictographic}\uFE0F?\p{Emoji_Modifier}?(?:\u200D\p{Extended_Pictographic}\uFE0F?\p{Emoji_Modifier}?)*)/u;
const statusLabels = { blocked: "Needs input", done: "Unread completion", working: "Working" };
const glide = { duration: 125, easing: "ease-out" };

function tabStatus(tab, ps) {
  return ["blocked", "done", "working"].find(status =>
    tab.status === status || ps.some(p => p.status === status));
}

function programIcon(t, program, size = 14, mod = null) {
  if (!program?.icon || program.shell) return icon(mod ? "layers" : "terminal", size).text_color(t.muted);
  return program.tint ? svg(program.icon).size(size).flex_none().text_color(t.foreground)
    : image(program.icon).size(size).flex_none();
}

function iconStack(t, ps) {
  if (ps.length < 2) return h_flex().w(20).flex_none().justify_center()
    .child(programIcon(t, ps[0]?.program, 15, ps[0]?.mod));
  const step = Math.min(10, 35 / (ps.length - 1));
  return div().relative().w(20 + step * (ps.length - 1)).h(20).flex_none()
    .children(ps.map((pane, i) => h_flex().absolute().top(0).left(step * i).size(20).rounded(6)
      .items_center().justify_center().border_1().border_color(t.border).bg(t.raised)
      .child(programIcon(t, pane.program, 12, pane.mod))));
}

function button(t, id, glyph, label, action) {
  return h_flex().id(id).size(24).flex_none().items_center().justify_center().rounded(6)
    .text_color(t.muted).hover(s => s.bg(t.hover).text_color(t.foreground)).cursor_pointer()
    .accessibility_label(label).tooltip(label).on_mouse_down("left", stop).on_click(action).child(icon(glyph, 13));
}

export default class Sidebar {
  constructor() {
    this.scroll = ScrollHandle.new();
    this.reorder = new Reorder(this.scroll);
  }

  close() {
    this.scroll.release();
  }

  spaceRow(t, space, item, narrow) {
    const emoji = leadingEmoji.exec(space.name)?.[0];
    const name = (emoji && space.name.slice(emoji.length).trim()) || space.name;
    return h_flex().id(`space-tree-space-${space.id}`).h(item.height).px(narrow ? 3 : 6).gap(6).min_w(0)
      .items_center().flex_none()
      .child(h_flex().id(`space-tree-select-${space.id}`).flex_1().min_w(0).h_full().gap(8).items_center()
        .when(narrow, el => el.justify_center()).cursor_pointer()
        .when(this.reorder.drag?.active, el => el.cursor_grabbing()).when(!this.reorder.drag?.active, el => el.tooltip(space.name))
        .accessibility_label(space.name)
        .on_mouse_down("left", (e, cx) => this.reorder.press(item, e, cx))
        .on_click(() => { if (!this.reorder.suppressClick) inTerminals("space.select", { id: space.id }); })
        .on_mouse_down("right", (_e, cx) => {
          cx.stop_propagation();
          openOverlay({ mod: "menu", kind: "popup", width: 216,
            props: { tab: "space", target: { id: space.id } } });
        }).child(div().min_w(0).truncate().text_size(13).font_semibold().text_color(t.foreground)
          .child(narrow ? [...name][0]?.toUpperCase() || "?" : name)))
      .child(button(t, `space-tree-add-${space.id}`, "plus", `New terminal in ${space.name}`,
        () => inTerminals("tab.new", { space: space.id })).when(narrow, el => el.size(18)));
  }

  tabRow(t, space, tab, item, ps, narrow) {
    const selected = space.active && tab.active;
    const name = tabName(tab, ps);
    const status = tabStatus(tab, ps);
    const details = [name, ps.map(p => p.program?.name ?? p.mod ?? "Terminal").join(" · "), statusLabels[status]]
      .filter(Boolean).join("\n");
    return h_flex().id(`space-tree-tab-${tab.id}`).h(item.height).pl(narrow ? 4 : 20).pr(6).gap(narrow ? 3 : 8)
      .min_w(0).rounded(7).items_center().flex_none().cursor_pointer()
      .when(this.reorder.drag?.active, el => el.cursor_grabbing())
      .when(!this.reorder.drag?.active, el => el.tooltip(details).hover(s => s.bg(selected ? t.selected : t.hover)))
      .accessibility_label(details.replace(/\n/g, ", "))
      .when(selected, el => el.bg(t.selected))
      .on_mouse_down("left", (e, cx) => this.reorder.press(item, e, cx, () => run("tab.rename", { id: tab.id })))
      .on_mouse_down("right", (_e, cx) => {
        cx.stop_propagation();
        openOverlay({ mod: "menu", kind: "popup", width: 200, props: { tab: "tab", target: { id: tab.id, space: space.id } } });
      })
      .on_click(() => { if (!this.reorder.suppressClick) inTerminals("tab.select", { id: tab.id }); })
      .child(iconStack(t, ps))
      .when(!narrow, el => el.child(div().flex_1().min_w(0).truncate().text_size(12.5)
        .text_color(selected ? t.foreground : t.muted).when(selected, d => d.font_medium()).child(name)))
      .when(narrow, el => el.child(div().flex_1().min_w(0)))
      .when(status === "blocked" || status === "done", el => el.child(div().size(8).mx(2).rounded_full().flex_none().bg(t[status])))
      .when(status === "working", el => el.child(icon("spinner", 12).text_color(t.working).spin(900)));
  }

  render() {
    const t = theme();
    const sidebar = layout()?.children?.find(node => node.id === "sidebar");
    const narrow = (sidebar?.size?.px ?? 268) < 160;
    const all = spaces();
    const showMachines = !narrow && new Set(all.map(space => space.machine)).size > 1;
    const programs = panesByTab();
    const { rows, targets } = describeTree(all, showMachines);
    const positions = this.reorder.positions(all, showMachines);
    const selectedAt = rows.findIndex(row => row.kind === "tab" && row.space.active && row.tab.active);
    const selected = rows[selectedAt]?.id;
    if (selectedAt >= 0 && (selected !== this.selected || selectedAt !== this.selectedAt)) {
      this.scroll.scroll_to_item(selectedAt);
    }
    this.selected = selected;
    this.selectedAt = selectedAt;
    const zoom = settings().zoom || 1;
    const inset = narrow ? 2 : 8;
    const paint = row => {
      const { space, tab, kind, id } = row;
      const element = kind === "space" ? this.spaceRow(t, space, row, narrow)
        : kind === "tab" ? this.tabRow(t, space, tab, row, programs.get(id) ?? [], narrow)
          : div().id(`space-tree-${id}`).h(row.height).px(7).text_size(11).text_color(t.dim).child(row.name);
      return element.absolute().left(inset).right(inset).top(positions?.get(id) ?? row.top).transition("top", glide);
    };
    return v_flex().id("space-tree").size_full().min_h(0)
      .when(!narrow, el => el.child(
        h_flex().id("space-tree-search").mx(8).h(28).px(9).gap(8).flex_none().items_center().rounded(7)
          .bg(t.hover).text_color(t.muted).cursor_pointer().hover(s => s.bg(t.selected))
          .on_click(() => run("app.palette")).child(image("frame/welcome/herdr.png").size(16).rounded(4).flex_none())
          .child(div().min_w(0).truncate().text_size(12.5).child("Search or run"))))
      .child(h_flex().h(30).px(8).mx(narrow ? 0 : 8).flex_none().items_center().justify_between()
        .when(narrow, el => el.justify_center())
        .when(!narrow, el => el.child(div().text_size(11.5).font_medium().text_color(t.dim).child("Spaces")))
        .child(button(t, "space-tree-add-space", "plus", "New space", () => inTerminals("space.new", {}))))
      .child(div().id("space-tree-drag-area").flex_1().min_h(0).overflow_hidden()
        .on_window_mouse_move((e, cx) => this.reorder.dragMove(targets, zoom, e, cx))
        .on_window_mouse_up("left", (e, cx) => this.reorder.release(targets, zoom, e, cx))
        .child(v_flex().id("space-tree-list").relative().size_full().min_h(0).gap(ROW_GAP)
          .on_scroll_wheel((_e, cx) => this.reorder.hidePreview(cx))
          .overflow_y_scrollbar().mode("hover").track_scroll(this.scroll)
          // In-flow slots give the scrollbar and scroll_to_item their normal geometry.
          .children(rows.map(row => div().h(row.height).flex_none()))
          .children(rows.map(paint))));
  }
}
