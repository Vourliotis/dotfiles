import { View, div } from "gpui-kit";
import { h_flex, Tab, Tabs } from "gpui-base";
import { checking, focused, layout, nextCommand, props, run, theme } from "herdr";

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
        else if (command === "show-todos") openPage("todos", false);
        else openPage(command, true);
      }
    });
  }

  render() {
    if (this.controls) return div();
    const t = theme();
    const tabs = stack(sidebar());
    const pages = tabs?.children?.filter(node => !node.hidden) ?? [];
    return h_flex().size_full().min_w(0).px(8).items_end().bg(t.chrome)
      .child(Tabs.new("right-sidebar-tabs").flex().w_full().min_w(0).gap(2).items_center()
        .children(pages.map(({ id, content }) => {
          const active = id === tabs.active;
          return Tab.new(id).selected(active).h(28).px(6).flex().flex_auto().min_w(0).items_center()
            .justify_center().rounded(7).cursor_pointer().font_medium().text_size(12.5)
            .text_color(active ? t.foreground : t.muted)
            .when(active, el => el.bg(t.selected))
            .when(!active, el => el.hover(s => s.bg(t.hover).text_color(t.foreground)))
            .on_click(() => openPage(id, false))
            .child(div().min_w(0).truncate().child(content?.props?.sidebarTitle ?? id));
        })));
  }
}
