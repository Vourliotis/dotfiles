import { div } from "gpui-kit";
import { v_flex } from "gpui-base";
import { checking, closeOverlay, focused, layout, nextCommand, openOverlay, panes, props, run, spaces, theme } from "herdr";
import { inTerminals, workView } from "./tabs.js";

const activeSpace = (all = spaces()) => all.find(space => space.active);

function stepTab(delta) {
  const all = spaces();
  const tabs = all.flatMap(space => space.tabs);
  if (!tabs.length) return;
  const selected = activeSpace(all)?.tabs.find(tab => tab.active)?.id;
  const from = tabs.findIndex(tab => tab.id === selected);
  const to = from < 0 ? (delta > 0 ? 0 : tabs.length - 1) : (from + delta + tabs.length) % tabs.length;
  inTerminals("tab.select", { id: tabs[to].id });
}

function moveItem(kind, delta) {
  const items = kind === "space" ? spaces() : activeSpace()?.tabs ?? [];
  const from = items.findIndex(item => item.active);
  const to = from + delta;
  if (from < 0 || to < 0 || to >= items.length) return;
  if (kind === "space" && items[from].machine !== items[to].machine) return;
  run(`${kind}.move`, { id: items[from].id, index: to + 1 });
}

function stepPane(delta) {
  const current = focused();
  const list = panes().filter(pane => pane.tab === current?.tab);
  const index = list.findIndex(pane => pane.id === current?.pane);
  if (index < 0 || list.length < 2) return;
  run("pane.focus", { pane: list[(index + delta + list.length) % list.length].id });
}

function newSpace() {
  const machine = activeSpace()?.machine ?? "";
  openOverlay({ mod: "prompt", kind: "dialog", width: 360, props: {
    title: "New space", command: { name: "space.new", args: { machine } },
  } });
}

function openSpacePicker() {
  openOverlay({ mod: "space-tree", kind: "dialog", width: 360, props: { picker: "spaces" } });
}

function syncSidebarMargin() {
  const root = layout();
  const sidebar = root?.children?.find(node => node.id === "sidebar");
  const margin = workView(root)
    ?.children?.find(node => node.id === "terminals-view")
    ?.children?.find(node => node.id === "work-body")
    ?.children?.find(node => node.id === "sheet-left-margin");
  if (margin && Boolean(margin.hidden) === Boolean(sidebar?.hidden)) {
    run(sidebar?.hidden ? "layout.show" : "layout.hide", { id: margin.id });
  }
}

export class Controls {
  init(cx) {
    if (checking()) return;
    cx.spawn(async () => {
      for (;;) {
        switch (await nextCommand()) {
          case "pick-space": openSpacePicker(); break;
          case "new-space": newSpace(); break;
          case "next-tab": stepTab(1); break;
          case "previous-tab": stepTab(-1); break;
          case "move-tab-up": moveItem("tab", -1); break;
          case "move-tab-down": moveItem("tab", 1); break;
          case "move-space-up": moveItem("space", -1); break;
          case "move-space-down": moveItem("space", 1); break;
          case "next-pane": stepPane(1); break;
          case "previous-pane": stepPane(-1); break;
          case "last-pane":
            if (this.previous && panes().some(pane => pane.id === this.previous)) {
              run("pane.focus", { pane: this.previous });
            }
            break;
        }
      }
    });
  }

  render() {
    const pane = focused()?.pane;
    if (pane && pane !== this.current) {
      this.previous = this.current;
      this.current = pane;
    }
    if (!checking()) syncSidebarMargin();
    return div();
  }
}

export class SpacePicker {
  init(cx) {
    this.selected = activeSpace()?.id;
    this.handle = cx.focus_handle();
    this.handle.focus();
  }

  choose(id) {
    closeOverlay(props().overlay);
    if (id) run("space.select", { id });
  }

  navigate(event, cx) {
    const list = spaces();
    const index = Math.max(0, list.findIndex(s => s.id === this.selected));
    const key = event.key;
    if (key === "enter") this.choose(list[index]?.id);
    else if (key === "escape") closeOverlay(props().overlay);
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
