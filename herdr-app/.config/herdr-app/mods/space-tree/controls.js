import { div } from "gpui-kit";
import { v_flex } from "gpui-base";
import { checking, focused, layout, nextCommand, openOverlay, panes, run, spaces, window } from "herdr";
import { openResizeMode } from "./resize.js";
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

export function promptNewSpace(machine) {
  openOverlay({ mod: "prompt", kind: "dialog", width: 360, props: {
    title: "New space", command: { name: "space.new", args: { machine } },
  } });
}

function openPicker(picker) {
  openOverlay({ mod: "space-tree", kind: "dialog", width: 360, props: { picker } });
}

function syncSidebarLayout() {
  const root = layout();
  // The titlebar only needs a drag area and window controls outside fullscreen.
  const titlebar = root?.children?.find(node => node.id === "sidebar")
    ?.children?.find(node => node.id === "sidebar-top");
  const fullscreen = window()?.fullscreen;
  if (titlebar && fullscreen != null && Boolean(titlebar.hidden) !== fullscreen) {
    run(fullscreen ? "layout.hide" : "layout.show", { id: titlebar.id });
  }

  const body = workView(root)
    ?.children?.find(node => node.id === "terminals-view")
    ?.children?.find(node => node.id === "work-body");
  // Leave a gutter at the window edge; an open sidebar meets the resize divider.
  for (const [sidebarId, marginId] of [
    ["sidebar", "sheet-left-margin"],
    ["right-sidebar", "sheet-right-margin"],
  ]) {
    const sidebar = root?.children?.find(node => node.id === sidebarId);
    const margin = body?.children?.find(node => node.id === marginId);
    if (sidebar && margin && Boolean(margin.hidden) === Boolean(sidebar.hidden)) {
      run(sidebar.hidden ? "layout.show" : "layout.hide", { id: margin.id });
    }
  }
}

export default class Controls {
  constructor(cx) {
    if (checking()) return;
    cx.spawn(async () => {
      for (;;) {
        switch (await nextCommand()) {
          case "pick-space": openPicker("spaces"); break;
          case "pick-machine": openPicker("machines"); break;
          case "new-space": promptNewSpace(activeSpace()?.machine ?? ""); break;
          case "resize": openResizeMode(); break;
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
    if (!checking()) syncSidebarLayout();
    return div();
  }
}
