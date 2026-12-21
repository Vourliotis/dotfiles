import { svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { checking, layout, run, settings, theme, window } from "herdr";

const PANE_GUTTER = 4;
const PANE_HEADER_HEIGHT = 32;
const SIDEBAR_GUTTER = 6;
const FRAME_INSET = 8 + 1; // Window margin and pane border.
const CONTROL_INSET = FRAME_INSET + SIDEBAR_GUTTER;
const TRAFFIC_LIGHTS_WIDTH = 54; // Three native 14px button frames, 20px between centres.
const BUTTON_SIZE = 24;
const BUTTON_GAP = 4;
const CONTROL_WIDTH = 3 * BUTTON_SIZE + 4 * BUTTON_GAP;

function controlLayout(app) {
  const root = layout();
  const sidebar = root?.children?.find(node => node.id === "sidebar");
  const zoom = settings().zoom || 1;
  let span = CONTROL_WIDTH;
  if (app?.platform === "macos") {
    // Native buttons stay in window pixels. Centre their background in layout pixels.
    const x = root?.traffic_lights?.[0] ?? 26;
    const centre = (x + TRAFFIC_LIGHTS_WIDTH / 2) / zoom;
    span = 2 * (centre - CONTROL_INSET);
  }
  return { sidebar, span, minimum: CONTROL_INSET + span, zoom };
}

export function syncSidebarChrome(widthPx) {
  const app = window();
  const { sidebar, minimum, zoom } = controlLayout(app);
  const minimumPx = minimum * zoom;
  const narrow = widthPx == null ? sidebar?.size?.px < minimum : widthPx < minimumPx;
  const titlebar = sidebar?.children?.find(node => node.id === "sidebar-top");
  if (app && titlebar && !checking()) {
    // Native traffic lights still need the titlebar in a narrow sidebar.
    const hide = app.fullscreen || (app.buttons && narrow);
    if (Boolean(titlebar.hidden) !== hide) run(hide ? "layout.hide" : "layout.show", { id: titlebar.id });
  }
  return { narrow, minimumPx, zoom };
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
  const { sidebar, span, minimum } = controlLayout(app);
  const width = sidebar?.hidden ? 0 : (sidebar?.size?.px ?? 0);
  const native = app.platform === "macos";
  // Keep the controls centred at the same position in both layouts.
  let room = inPane ? span + 2 * (SIDEBAR_GUTTER - PANE_GUTTER) : span;
  if (native) {
    room = inPane ? room - width : Math.min(room, width - CONTROL_INSET);
    if (room <= 0) return null;
  } else if (!app.buttons || (width < minimum) !== inPane) return null;

  const t = theme();
  const height = inPane ? PANE_HEADER_HEIGHT - 2 * PANE_GUTTER : 28;
  const group = h_flex().w(room).h(height).flex_none().items_center().justify_center()
    .rounded(7).bg(inPane ? t.chrome : t.hover)
    .when(inPane, el => el.ml(PANE_GUTTER).overflow_hidden().border_1().border_color(t.foreground.slice(0, 7) + "40"));

  if (native) return group;
  const buttons = [
    ["min", "Minimize", "window.minimize"],
    [app.maximized ? "restore" : "max", app.maximized ? "Restore" : "Maximize", "window.maximize"],
    ["close", "Close", "window.close"],
  ];
  return group.gap(BUTTON_GAP).children(buttons.map(([icon, label, command]) =>
    h_flex().id(command).size(BUTTON_SIZE).cursor_pointer().flex_none().items_center().justify_center().rounded(5)
      .text_color(t.muted).hover(style => style.bg(t.hover).text_color(t.foreground))
      .accessibility_label(label).tooltip(label).on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .on_click((_e, cx) => { cx.stop_propagation(); run(command); })
      .child(svg(`mods/tabs/win-${icon}.svg`).size(14))));
}
