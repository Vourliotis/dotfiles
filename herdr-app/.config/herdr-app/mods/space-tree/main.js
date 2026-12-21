import { View } from "gpui-kit";
import { props } from "herdr";
import { windowControls } from "./chrome.js";
import PaneHeader from "./pane-header.js";
import Controls from "./controls.js";
import Find from "./find.js";
import { ResizeMode } from "./resize.js";
import Sidebar from "./sidebar.js";
import SpacePicker from "./space-picker.js";

export default class SpaceTree extends View {
  init(_props, cx) {
    const { part, overlay, picker, pane } = props() ?? {};
    if (part === "window-controls") this.view = { render: windowControls };
    else if (part === "pane-header") this.view = new PaneHeader();
    else if (part === "controls") this.view = new Controls(cx);
    else if (!overlay) this.view = new Sidebar(cx);
    else if (picker === "resize") this.view = new ResizeMode({ overlay, pane }, cx);
    else if (picker === "spaces") this.view = new SpacePicker(overlay, cx);
    else this.view = new Find(overlay, cx, picker);
  }

  close() {
    this.view.close?.();
  }

  render() {
    return this.view.render();
  }
}
