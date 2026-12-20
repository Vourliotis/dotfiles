import { svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { layout, layoutOptions, run, setShared, shared, theme, window } from "herdr";

const DEFAULT_WIDTH = 268;
const MIN_EXPANDED_WIDTH = 160;
const RAIL_WIDTH = { macos: 76, default: 44 };

export function sidebarState() {
  const sidebar = layout()?.children?.find(node => node.id === "sidebar");
  const width = sidebar?.size?.px ?? DEFAULT_WIDTH;
  return { width, folded: width < MIN_EXPANDED_WIDTH };
}

function toggleSidebar({ width, folded }, hide, platform) {
  // Use the same per-layout key as the native footer's expand button.
  const key = JSON.stringify(["sidebar.width", shared("layout")]);
  if (folded) {
    const saved = shared(key);
    const px = saved >= MIN_EXPANDED_WIDTH ? saved : DEFAULT_WIDTH;
    run("layout.resize", { id: "sidebar", px });
    return;
  }

  setShared(key, width);
  if (hide) {
    run("layout.hide", { id: "sidebar" });
    run("layout.show", { id: "sheet-left-margin" });
  } else {
    run("layout.resize", { id: "sidebar", px: RAIL_WIDTH[platform] ?? RAIL_WIDTH.default });
  }
}

export function windowControls() {
  const app = window() ?? {};
  const state = sidebarState();
  const { folded } = state;
  const bar = h_flex().size_full().px(folded ? 0 : 8).items_center();
  const hide = layoutOptions().sidebar_button === "hide";
  const label = folded ? "Expand sidebar" : hide ? "Hide sidebar" : "Fold sidebar";
  const t = theme();
  const buttons = [
    ["min", "Minimize", "window.minimize"],
    [app.maximized ? "restore" : "max", app.maximized ? "Restore" : "Maximize", "window.maximize"],
    ["close", "Close", "window.close"],
  ];
  if (!folded && app.buttons) bar.gap(4).children(buttons.map(([icon, label, command]) =>
    h_flex().id(command).size(22).flex_none().items_center().justify_center().rounded(5)
      .text_color(t.muted).hover(style => style.bg(t.hover).text_color(t.foreground))
      .accessibility_label(label).tooltip(label).on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .on_click(() => run(command)).child(svg(`mods/tabs/win-${icon}.svg`).size(14))));
  if (folded && app.platform === "macos" && !app.fullscreen) return bar;
  if (folded) bar.justify_center();
  else bar.child(h_flex().flex_1().min_w(0));
  return bar.child(
    h_flex().id("space-tree-fold").size(28).flex_none().items_center().justify_center().rounded(6)
      .cursor_pointer().text_color(t.muted).hover(s => s.bg(t.hover).text_color(t.foreground))
      .accessibility_label(label).tooltip(label).on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .on_click(() => toggleSidebar(state, hide, app.platform))
      .child(svg("mods/workspace-chrome/sidebar.svg").size(16)));
}
