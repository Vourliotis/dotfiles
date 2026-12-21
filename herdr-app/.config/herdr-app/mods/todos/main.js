import { View, div } from "gpui-kit";
import { checking, nextCommand, notify, props } from "herdr";
import TodoDialog from "./dialog.js";
import TodoList from "./list.js";
import TodoMenu from "./menu.js";
import { clearCompleted, importScratchpad, syncCount } from "./store.js";

export default class Todos extends View {
  init(_props, cx) {
    const options = props() ?? {};
    const { overlay, part } = options;
    if (overlay) {
      this.view = options.menu ? new TodoMenu(options, cx) : new TodoDialog(options, cx);
    } else if (part !== "controls") {
      this.view = new TodoList(cx);
      if (!checking()) cx.spawn(async taskCx => {
        for (;;) {
          if (await nextCommand() === "focus-list") this.view.focus(taskCx);
        }
      });
    } else if (!checking()) {
      syncCount();
      cx.spawn(async () => {
        try { await importScratchpad(); }
        catch (error) { notify({ title: "Couldn’t import Scratchpad", body: error.message, level: "error" }); }
      });
      cx.spawn(async () => {
        for (;;) {
          if (await nextCommand() === "clear-completed") clearCompleted();
        }
      });
    }
  }

  close() {
    this.view?.close?.();
  }

  render() {
    return this.view?.render() ?? div();
  }
}
