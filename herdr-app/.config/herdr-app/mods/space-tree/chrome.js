import { div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { closeOverlay, focused, layout, openOverlay, panes, run, settings, setShared, shared, theme, window } from "herdr";

// Match the pane frame and insets in layouts/herdrdr.json.
const SHEET = { top: 17, margin: 8, radius: 11, border: 1 };
const CONTROLS = { left: 13, height: 28, radius: 6, gap: 8 };
const BUTTON = { size: 24, gap: 4, padding: 5, radius: 5, icon: 14 };
const TRAFFIC_LIGHTS = { size: 14, spacing: 20 };
const TITLE_PADDING = 14;
const OVERLAP = "space-tree.control-overlap";

export const TITLE_ROW_HEIGHT = CONTROLS.height - 2 * SHEET.border;

function hasControls(app) {
  return app && !app.fullscreen && (app.buttons || app.platform === "macos");
}

function controlBounds(app, zoom = settings().zoom || 1) {
  const { left, height } = CONTROLS;
  if (app?.platform !== "macos") {
    const width = 3 * BUTTON.size + 2 * (BUTTON.gap + BUTTON.padding);
    return { left, top: SHEET.top, width, height, right: left + width };
  }

  // Native traffic lights stay in window pixels when Herdr zooms.
  const { size, spacing } = TRAFFIC_LIGHTS;
  const inset = (height - size) / 2;
  const [x, y] = layout()?.traffic_lights ?? [26, SHEET.top + inset];
  const width = 2 * (x - left) + size + 2 * spacing;
  return {
    left: left / zoom, top: (y - inset) / zoom,
    width: width / zoom, height: height / zoom, right: (left + width) / zoom,
  };
}

// layout() updates on release. Share only the overlap during a drag so wider
// sidebar resizes don't trigger a redraw of every mod.
export function measureSidebar({ width }) {
  if (width <= 0) return;
  const zoom = settings().zoom || 1;
  const overlap = Math.max(0, controlBounds(window(), zoom).right + CONTROLS.gap - width / zoom);
  if (shared(OVERLAP) !== overlap) setShared(OVERLAP, overlap);
}

export function isSidebarNarrow() {
  return shared(OVERLAP) > CONTROLS.gap;
}

function headerLayout({ right }) {
  const root = layout();
  const sidebar = root?.children?.find(node => node.id === "sidebar");
  const limit = right + CONTROLS.gap;
  if (sidebar?.hidden) return { hidden: true, overlap: limit - SHEET.margin };

  const overlap = Math.max(0, (shared(OVERLAP) ?? 0) - (root?.divider?.width ?? 0));
  return { overlap, join: overlap > 0 ? limit - overlap : null };
}

function leadingPane(all, tab) {
  return all.find(p => p.tab === tab && p.zoomed) ?? all.find(p => p.tab === tab);
}

export function titleInset(pane, all) {
  const app = window();
  if (!hasControls(app) || pane !== leadingPane(all, pane.tab)) return TITLE_PADDING;
  return TITLE_PADDING + headerLayout(controlBounds(app)).overlap;
}

export function syncWindowControls(root, id) {
  const app = window();
  if (!app) return id;
  const sidebar = root?.children?.find(node => node.id === "sidebar");
  const titlebar = sidebar?.children?.find(node => node.id === "sidebar-top");
  if (titlebar && Boolean(titlebar.hidden) !== app.fullscreen) {
    run(app.fullscreen ? "layout.hide" : "layout.show", { id: titlebar.id });
  }
  if (!hasControls(app)) {
    if (id) closeOverlay(id);
    return;
  }
  // One window-level surface spans the divider, even when the sidebar disappears.
  return id ?? openOverlay({
    mod: "space-tree", props: { part: "window-controls" },
    kind: "window", key: "space-tree-controls", frame: "none",
    at: { x: 0, y: 0 },
  });
}

// Clip one quadrant so the inside corner keeps the full radius. Paint the
// translucent border over the terminal background, just like the straight edges.
function insideCorner(t, background, left, bottom) {
  const outer = CONTROLS.radius + SHEET.border;
  return div().absolute().left(left).top(bottom - SHEET.border).size(outer).bg(background).overflow_hidden()
    .child(div().absolute().right(0).top(0).size(2 * outer).rounded_tr(outer).bg(t.border)
      .pt(SHEET.border).pr(SHEET.border)
      .child(div().size_full().rounded_tr(CONTROLS.radius).bg(t.chrome)));
}

// Keep the left end of the frame identical as the sheet meets the controls.
function controlFrame(t, bounds, join) {
  const { left, top, width, height } = bounds;
  const background = leadingPane(panes(), focused()?.tab)?.program_background ?? t.background;
  const frame = div().absolute().left(left).top(top).h(height).rounded_l(CONTROLS.radius)
    .bg(background).border_color(t.border).border_l_1().border_t_1().border_b_1();
  if (!join) return frame.w(width).rounded_r(CONTROLS.radius).border_r_1();

  const turn = join - CONTROLS.radius;
  const bottom = top + height;
  return div().absolute().inset_0()
    // Stop the divider's hover highlight below the header.
    .child(div().absolute().left(0).top(0).w(join).h(bottom + CONTROLS.radius).bg(t.chrome))
    .child(frame.w(turn - left))
    .child(div().absolute().left(turn).top(top).w(CONTROLS.radius + SHEET.radius + SHEET.border)
      .h(height).bg(background).border_t_1().border_color(t.border))
    .child(insideCorner(t, background, turn, bottom));
}

export function windowControls() {
  const t = theme();
  const app = window();
  const bounds = controlBounds(app);
  const { left, top, width, height, right } = bounds;
  const { hidden, join } = headerLayout(bounds);
  const span = join ? Math.max(right, join + SHEET.radius + SHEET.border) : right;
  const group = h_flex().id("window-buttons").absolute().left(left).top(top).w(width).h(height)
    .items_center().justify_center();
  return div().id("window-controls").relative().w(span).h(top + height + (join ? CONTROLS.radius : 0))
    .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
    .when(!hidden, el => el.child(controlFrame(t, bounds, join)))
    .child(app?.buttons ? windowButtons(group, t, app) : group);
}

function windowButtons(group, t, app) {
  const buttons = [
    ["min", "Minimize", "window.minimize"],
    [app.maximized ? "restore" : "max", app.maximized ? "Restore" : "Maximize", "window.maximize"],
    ["close", "Close", "window.close"],
  ];
  return group.gap(BUTTON.gap).children(buttons.map(([icon, label, command]) =>
    h_flex().id(command).size(BUTTON.size).rounded(BUTTON.radius)
      .cursor_pointer().flex_none().items_center().justify_center()
      .text_color(t.muted).hover(style => style.bg(t.hover).text_color(t.foreground))
      .accessibility_label(label).tooltip(label).on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .on_click((_e, cx) => { cx.stop_propagation(); run(command); })
      .child(svg(`mods/tabs/win-${icon}.svg`).size(BUTTON.icon))));
}
