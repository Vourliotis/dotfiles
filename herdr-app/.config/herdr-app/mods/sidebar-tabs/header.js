import { div, svg } from "gpui-kit";
import { h_flex, Tab, Tabs } from "gpui-base";
import { shared, theme } from "herdr";

function panel({ id, content }) {
  const props = content?.props ?? {};
  return {
    id,
    title: props.sidebarTitle ?? id,
    shortTitle: props.sidebarShortTitle,
    icon: props.sidebarIcon ?? "mods/workspace-chrome/layers.svg",
    countLabel: props.sidebarCountLabel,
  };
}

function switches(t, pages, active, select) {
  return Tabs.new("right-sidebar-tabs").flex().gap(2).flex_none().items_center()
    .children(pages.map(({ id, title, icon }) => {
      const selected = id === active;
      return Tab.new(id).selected(selected).flex().size(28).flex_none().items_center().justify_center()
        .rounded(7).cursor_pointer().accessibility_label(title)
        .text_color(selected ? t.foreground : t.muted)
        .when(selected, el => el.bg(t.selected))
        .when(!selected, el => el.hover(s => s.bg(t.hover).text_color(t.foreground)))
        .on_click(() => select(id))
        .child(h_flex().id(`panel-switch-${id}`).size_full().items_center().justify_center()
          .tooltip(title).child(svg(icon).size(16)));
    }));
}

export function header(stack, width, select) {
  const pages = stack?.children?.filter(node => !node.hidden).map(panel) ?? [];
  const page = pages.find(p => p.id === stack.active) ?? pages[0];
  if (!page) return div();

  const t = theme();
  const multiple = pages.length > 1;
  const title = multiple && width < 245 ? page.shortTitle ?? page.title : page.title;
  const count = shared(`sidebar.${page.id}.count`);
  const label = page.countLabel ?? page.title;

  return h_flex().size_full().min_w(0).pl(16).pr(multiple ? 10 : 16).gap(8).items_center().bg(t.chrome)
    .when(!multiple, el => el.child(svg(page.icon).size(16).flex_none().text_color(t.muted)))
    .child(div().id("panel-title").min_w(0).truncate().text_size(14).font_semibold().text_color(t.foreground)
      .when(!multiple, el => el.flex_1()).tooltip(page.title).child(title))
    .when(Number.isInteger(count) && count >= 0, el => el.child(
      div().id("panel-count").flex_none().text_size(12).text_color(t.muted)
        .tooltip(label).accessibility_label(`${label} ${count}`).child(String(count))))
    .when(multiple, el => el.child(div().flex_1().min_w(0)).child(switches(t, pages, page.id, select)));
}
