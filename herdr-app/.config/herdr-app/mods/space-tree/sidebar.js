import { div, image, svg } from "gpui-kit";
import { h_flex, v_flex, ScrollHandle } from "gpui-base";
import { checking, openOverlay, run, settings, shared, spaces, theme, window } from "herdr";
import { isSidebarNarrow } from "./chrome.js";
import { machineStates, readConnections } from "./connections.js";
import Reorder from "./reorder.js";
import { inTerminals, panesByTab, tabInfo } from "./tabs.js";
import { ROW_GAP, describeTree } from "./tree.js";

const LIST_INSET = 8;
const RAIL_INSET = 2;
const HEADING_INSET = 8;
const BRANCH = { inset: 10, width: 10, gap: 2, radius: 6 };
const TAB_INDENT = BRANCH.inset + BRANCH.width + BRANCH.gap;
const TAB_SPACING = { indent: 5, end: 8, gap: 5 };

const icon = (name, size = 14) => svg(`mods/workspace-chrome/${name}.svg`).size(size).flex_none();
const leadingEmoji = /^(?:\p{Regional_Indicator}{2}|\p{Extended_Pictographic}\uFE0F?\p{Emoji_Modifier}?(?:\u200D\p{Extended_Pictographic}\uFE0F?\p{Emoji_Modifier}?)*)/u;
const statusLabels = { blocked: "Needs input", done: "Unread completion", working: "Working" };
const statusDot = color => div().size(8).mx(2).rounded_full().flex_none().bg(color);
const railDot = (color, inset) => div().absolute().right(inset).top(3).size(6).rounded_full().bg(color);
const glide = { duration: 125, easing: "ease-out" };

function tabStatus(tab, ps) {
  return ["blocked", "done", "working"].find(status =>
    tab.status === status || ps.some(p => p.status === status));
}

function programIcon(t, pane) {
  const program = pane?.program;
  const size = 16;
  if (program?.shell) return h_flex().size(18).items_center().justify_center().rounded(5).bg(t.hover)
    .child(icon("terminal", 14).text_color(t.ansi6));
  if (!program?.icon) return icon(pane?.mod ? "layers" : "terminal", size).text_color(t.muted);
  return program.tint ? svg(program.icon).size(size).flex_none().text_color(t.foreground)
    : image(program.icon).size(size).flex_none();
}

function tabIcons(t, panes, lead, narrow, selected) {
  const icons = new Map();
  for (const pane of [lead, ...panes]) {
    const program = pane?.program;
    const key = program?.shell ? "terminal" : program?.icon ?? (pane?.mod ? "layers" : "terminal");
    if (!icons.has(key)) icons.set(key, pane);
    if (narrow) break;
  }
  if (icons.size === 1) return h_flex().w(20).flex_none().justify_center().child(programIcon(t, lead));

  // Keep the label readable even in tabs with many different programs.
  const step = Math.min(14, 42 / (icons.size - 1));
  return div().relative().w(20 + step * (icons.size - 1)).h(20).flex_none()
    .children([...icons.values()].map((pane, i) => h_flex().absolute().left(i * step).top(0)
      .size(20).items_center().justify_center().rounded(6).bg(selected ? t.selected : t.chrome)
      .child(programIcon(t, pane))));
}

function tabBranch(t, row) {
  const { width, gap, radius } = BRANCH;
  const color = t.foreground.slice(0, 7) + "3b";
  const middle = ROW_GAP + row.height / 2;
  return div().absolute().left(-width - gap).top(-ROW_GAP).w(width).h(row.height + ROW_GAP)
    .child(div().w(width).h(middle + 1).border_l_1().border_b_1().rounded_bl(radius).border_color(color))
    .when(!row.last, el => el.child(div().absolute().left(0).top(middle - radius).bottom(0).w(1).bg(color)));
}

const connectionLabels = {
  connected: "Connected", connecting: "Connecting", loading: "Loading", needs_login: "Signed out",
  unreachable: "Offline", disconnected: "Offline", asleep: "Asleep", unavailable: "Unavailable",
};

export default class Sidebar {
  constructor(cx) {
    this.scroll = ScrollHandle.new();
    this.reorder = new Reorder(this.scroll);
    this.connections = new Map();
    if (checking()) return;
    this.refresh(cx);
    this.timer = cx.timer.every(15000, cx => {
      if (window()?.visible) this.refresh(cx);
    });
  }

  refresh(cx) {
    if (this.refreshing) return;
    this.refreshing = true;
    cx.spawn(async cx => {
      const current = await readConnections();
      this.refreshing = false;
      // Preserve the rows on a failed check, but never leave a stale green dot.
      this.connections = current ?? new Map([...this.connections.keys()].map(name => [name, "unknown"]));
      cx.notify();
    });
  }

  close() {
    this.timer?.cancel();
    this.scroll.release();
  }

  machineRow(t, row, state) {
    const connected = state === "connected";
    const label = connectionLabels[state] ?? "Unknown";
    const details = `${row.name} · ${label}`;
    return h_flex().id(`space-tree-${row.id}`).h(row.height).pt(10).px(HEADING_INSET).gap(8).items_center()
      .text_color(t.muted).tooltip(details).accessibility_label(details)
      .child(h_flex().w(18).flex_none().justify_center().child(icon(row.machine ? "server" : "monitor", 15)))
      .child(div().min_w(0).truncate().text_size(11)
        .when(!connected, el => el.flex_1()).child(row.name))
      .when(connected, el => el.child(div().flex_1().min_w(0).h(1).bg(t.border)))
      .when(!connected, el => el.child(div().flex_none().text_size(11).child(label)))
      .child(div().size(8).mx(2).flex_none().rounded_full()
        // Cool the theme green so it stays distinct from the amber activity spinner.
        .when(connected, el => el.bg(t.ansi2)
          .child(div().size_full().rounded_full().bg(t.ansi6.slice(0, 7) + "99")))
        .when(!connected, el => el.border_1().border_color(t.muted)));
  }

  spaceRow(t, space, item, narrow) {
    const emoji = leadingEmoji.exec(space.name)?.[0];
    const name = (emoji && space.name.slice(emoji.length).trim()) || space.name;
    return h_flex().id(`space-tree-space-${space.id}`).h(item.height).px(HEADING_INSET).min_w(0)
      .items_center().flex_none()
      .when(narrow, el => el.justify_center()).cursor_pointer()
      .when(this.reorder.drag?.active, el => el.cursor_grabbing())
      .when(!this.reorder.drag?.active, el => el.tooltip(space.name).rounded(8).hover(s => s.bg(t.hover)))
      .accessibility_label(space.name)
      .on_mouse_down("left", (e, cx) => this.reorder.press(item, e, cx))
      .on_click(() => { if (!this.reorder.suppressClick) inTerminals("space.select", { id: space.id }); })
      .on_mouse_down("right", (_e, cx) => {
        cx.stop_propagation();
        openOverlay({ mod: "menu", kind: "popup", width: 216,
          props: { tab: "space", target: { id: space.id } } });
      })
      .child(div().min_w(0).truncate().text_size(13).font_semibold().text_color(t.foreground)
        .child(narrow ? [...name][0]?.toUpperCase() || "?" : name));
  }

  tabRow(t, space, tab, item, ps, narrow, unread) {
    const selected = space.active && tab.active;
    const { lead, name } = tabInfo(tab, ps);
    const status = tabStatus(tab, ps);
    const labels = [name, ps.map(p => p.program?.name ?? p.mod ?? "Terminal").join(" · ")];
    if (unread) labels.push("Marked unread");
    if (status && !(unread && status === "done")) labels.push(statusLabels[status]);
    const details = labels.filter(Boolean).join("\n");
    const unreadDot = unread || status === "done";
    const railStatus = status === "done" ? null : status;
    return h_flex().id(`space-tree-tab-${tab.id}`).h(item.height)
      .when(!narrow, el => el.pl(TAB_SPACING.indent).pr(TAB_SPACING.end).gap(TAB_SPACING.gap))
      .min_w(0).rounded(8).items_center().flex_none().cursor_pointer()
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
      .when(narrow, el => el.justify_center())
      .when(!narrow, el => el.child(tabBranch(t, item)))
      .child(tabIcons(t, ps, lead, narrow, selected))
      .when(!narrow, el => el.child(div().flex_1().min_w(0).truncate().text_size(12)
        .text_color(selected ? t.foreground : t.muted).when(selected, d => d.font_medium()).child(name)))
      .when(narrow && !!railStatus, el => el.child(railDot(t[railStatus], 3)))
      .when(narrow && unreadDot, el => el.child(railDot(t.done, railStatus ? 11 : 3)))
      .when(!narrow && unreadDot, el => el.child(statusDot(t.done)))
      .when(!narrow && status === "blocked", el => el.child(statusDot(t.blocked)))
      .when(!narrow && status === "working", el => el.child(icon("spinner", 12).text_color(t.working).spin(900)));
  }

  render() {
    const t = theme();
    const narrow = isSidebarNarrow();
    const all = spaces();
    const unread = new Set(shared("tab-unread.tabs") ?? []);
    const states = machineStates(all, this.connections);
    const machineNames = !narrow && states.size > 1 ? [...states.keys()] : [];
    const programs = panesByTab();
    const { rows, targets } = describeTree(all, machineNames);
    const preview = this.reorder.previewRows(all, machineNames);
    const selectedAt = rows.findIndex(row => row.kind === "tab" && row.space.active && row.tab.active);
    const selected = rows[selectedAt]?.id;
    if (selectedAt >= 0 && (selected !== this.selected || selectedAt !== this.selectedAt)) {
      this.scroll.scroll_to_item(selectedAt);
    }
    this.selected = selected;
    this.selectedAt = selectedAt;
    const zoom = settings().zoom || 1;
    const inset = narrow ? RAIL_INSET : LIST_INSET;
    const paint = original => {
      const row = preview?.get(original.id) ?? original;
      const { space, tab, kind, id } = row;
      const element = kind === "space" ? this.spaceRow(t, space, row, narrow)
        : kind === "tab" ? this.tabRow(t, space, tab, row, programs.get(id) ?? [], narrow, unread.has(id))
          : this.machineRow(t, row, states.get(row.machine));
      const left = kind === "tab" && !narrow ? inset + TAB_INDENT : inset;
      return element.absolute().left(left).right(inset).top(row.top).transition("top", glide);
    };
    return v_flex().id("space-tree").size_full().min_h(0)
      .child(div().id("space-tree-drag-area").flex_1().min_h(0).overflow_hidden()
        .on_window_mouse_move((e, cx) => this.reorder.dragMove(targets, zoom, e, cx))
        .on_window_mouse_up("left", (e, cx) => this.reorder.release(targets, zoom, e, cx))
        .child(v_flex().id("space-tree-list").relative().size_full().min_h(0).gap(ROW_GAP)
          .on_scroll_wheel((_e, cx) => this.reorder.hidePreview(cx))
          .overflow_y_scrollbar().mode("hover").track_scroll(this.scroll)
          // In-flow slots give the scrollbar and scroll_to_item their normal geometry.
          .children(rows.map(row => div().h(row.slot).flex_none()))
          .children(rows.map(paint))));
  }
}
