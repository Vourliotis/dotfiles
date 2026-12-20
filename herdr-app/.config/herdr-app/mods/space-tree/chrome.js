import { svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { layout, run, theme, window } from "herdr";

const MIN_EXPANDED_WIDTH = 160;

export function isSidebarNarrow() {
  const sidebar = layout()?.children?.find(node => node.id === "sidebar");
  return sidebar?.size?.px < MIN_EXPANDED_WIDTH;
}

export function windowControls() {
  const bar = h_flex().size_full().px(8).gap(4).items_center();
  const app = window();
  if (!app?.buttons || isSidebarNarrow()) return bar;

  const t = theme();
  const buttons = [
    ["min", "Minimize", "window.minimize"],
    [app.maximized ? "restore" : "max", app.maximized ? "Restore" : "Maximize", "window.maximize"],
    ["close", "Close", "window.close"],
  ];
  return bar.children(buttons.map(([icon, label, command]) =>
    h_flex().id(command).size(22).flex_none().items_center().justify_center().rounded(5)
      .text_color(t.muted).hover(style => style.bg(t.hover).text_color(t.foreground))
      .accessibility_label(label).tooltip(label).on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .on_click(() => run(command)).child(svg(`mods/tabs/win-${icon}.svg`).size(14))));
}
