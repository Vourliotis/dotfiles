import { svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { layout, run, settings, theme, window } from "herdr";

const MIN_EXPANDED_WIDTH = 160;
const PANE_GUTTER = 4;
const PANE_HEADER_HEIGHT = 32;
const SIDEBAR_GUTTER = 6;
const CONTROL_INSET = 9 + SIDEBAR_GUTTER;
const CONTROL_WIDTH = 88;
// Keep the same centre as the sidebar group inside the 8px margin and 1px frame.
const PANE_WIDTH = CONTROL_WIDTH + 2 * (SIDEBAR_GUTTER - PANE_GUTTER);

export function isSidebarNarrow() {
  const sidebar = layout()?.children?.find(node => node.id === "sidebar");
  return sidebar?.size?.px < MIN_EXPANDED_WIDTH;
}

// Align with the pane header: 12px inset, 1px frame, 16px to its centre.
export function windowControls() {
  const bar = h_flex().size_full().pl(CONTROL_INSET).pt(10).items_center();
  const group = controlGroup(false);
  return group ? bar.child(group) : bar;
}

export function controlGroup(inPane) {
  const app = window();
  if (!app || app.fullscreen) return null;
  const root = layout();
  const sidebar = root?.children?.find(node => node.id === "sidebar");
  const width = sidebar?.hidden ? 0 : (sidebar?.size?.px ?? 0);
  const t = theme();
  const height = inPane ? PANE_HEADER_HEIGHT - 2 * PANE_GUTTER : 28;
  const group = h_flex().h(height).flex_none().items_center().justify_center()
    .rounded(7).bg(inPane ? t.chrome : t.hover)
    .when(inPane, el => el.ml(PANE_GUTTER).overflow_hidden().border_1().border_color(t.foreground.slice(0, 7) + "40"));

  // Native traffic lights stay in window pixels, even as the app zoom changes.
  if (app.platform === "macos") {
    const end = ((root?.traffic_lights?.[0] ?? 26) + 64) / (settings().zoom || 1);
    const room = inPane ? end - width - PANE_GUTTER : Math.min(width - CONTROL_INSET, end - SIDEBAR_GUTTER);
    return room > 0 ? group.w(room) : null;
  }
  if (!app.buttons || (width < CONTROL_INSET + CONTROL_WIDTH) !== inPane) return null;
  const buttons = [
    ["min", "Minimize", "window.minimize"],
    [app.maximized ? "restore" : "max", app.maximized ? "Restore" : "Maximize", "window.maximize"],
    ["close", "Close", "window.close"],
  ];
  return group.w(inPane ? PANE_WIDTH : CONTROL_WIDTH).gap(4).children(buttons.map(([icon, label, command]) =>
    h_flex().id(command).size(24).cursor_pointer().flex_none().items_center().justify_center().rounded(5)
      .text_color(t.muted).hover(style => style.bg(t.hover).text_color(t.foreground))
      .accessibility_label(label).tooltip(label).on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .on_click((_e, cx) => { cx.stop_propagation(); run(command); })
      .child(svg(`mods/tabs/win-${icon}.svg`).size(14))));
}
