import { View, div } from "gpui-kit";
import { checking, focused, layout, nextCommand, props, run } from "herdr";
import { header } from "./header.js";

function sidebar() {
  return layout()?.children?.find(node => node.id === "right-sidebar");
}

function stack(panel) {
  return panel?.children?.find(node => node.id === "right-tabs");
}

function focusWork() {
  const pane = focused()?.pane;
  if (pane) run("pane.focus", { pane });
}

function openPage(id, focusIfOpen) {
  const panel = sidebar();
  const tabs = stack(panel);
  const page = tabs?.children?.find(node => node.id === id && !node.hidden);
  if (!page) return;
  if (!panel.hidden && tabs.active === id) {
    if (focusIfOpen && page.content?.mod) run(`${page.content.mod}.focus-list`);
    return;
  }
  run("layout.select", { stack: tabs.id, child: id });
  if (panel.hidden) run("layout.show", { id: panel.id });
  if (focusIfOpen) focusWork();
}

function toggleSidebar() {
  const panel = sidebar();
  if (!panel) return;
  run(panel.hidden ? "layout.show" : "layout.hide", { id: panel.id });
  if (!panel.hidden) focusWork();
}

export default class SidebarTabs extends View {
  init(_props, cx) {
    this.controls = props()?.part === "controls";
    if (!this.controls || checking()) return;
    cx.spawn(async () => {
      for (;;) {
        const command = await nextCommand();
        if (command === "toggle") toggleSidebar();
        else if (command.startsWith("show-")) openPage(command.slice(5), false);
        else openPage(command, true);
      }
    });
  }

  render() {
    if (this.controls) return div();
    const panel = sidebar();
    return header(stack(panel), panel?.size?.px, id => openPage(id, false));
  }
}
