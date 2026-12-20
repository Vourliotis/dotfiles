import { View, div } from "gpui-kit";
import { checking, nextCommand, setShared, shared, spaces } from "herdr";

const unreadKey = "tab-unread.tabs";
const unreadTabs = () => shared(unreadKey) ?? [];
const activeTab = () => spaces().find(space => space.active)?.tabs.find(tab => tab.active)?.id ?? null;

export default class TabUnread extends View {
  init(_props, cx) {
    if (checking()) return;
    this.current = activeTab();
    cx.spawn(async () => {
      for (;;) {
        if (await nextCommand() === "mark") this.mark();
      }
    });
  }

  mark() {
    const tab = activeTab();
    const unread = unreadTabs();
    if (tab && !unread.includes(tab)) setShared(unreadKey, [...unread, tab]);
  }

  render() {
    if (checking()) return div();
    const tab = activeTab();
    if (tab !== this.current) {
      // Clear on arrival so marking the tab you're still on survives a redraw.
      this.current = tab;
      const unread = unreadTabs();
      if (unread.includes(tab)) setShared(unreadKey, unread.filter(id => id !== tab));
    }
    return div();
  }
}
