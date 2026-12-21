import { run, spaces } from "herdr";
import { ROW_GAP, describeTree, moveIndices, previewTree, siblings } from "./tree.js";

export default class Reorder {
  constructor(scroll) {
    this.scroll = scroll;
  }

  press(item, e, cx, doubleClick) {
    this.cancelDrag(cx);
    if (e.click_count === 2 && doubleClick) {
      this.suppressClick = true;
      doubleClick();
      return;
    }
    this.suppressClick = false;
    if (this.pendingMove) return;
    this.drag = { item, origin: e.position, active: false, target: null };
  }

  cancelDrag(cx) {
    const wasDragging = this.drag?.active;
    this.drag = null;
    if (wasDragging) cx.notify();
  }

  dropTarget(source, targets, e, zoom) {
    const { bounds, local_position: point } = e;
    if (!bounds || !point || point.x < 0 || point.x >= bounds.width || point.y < 0 || point.y >= bounds.height) return null;
    const y = point.y / zoom + this.scroll.offset().y;
    return targets[source.kind].find(row => row.group === source.group && row.id !== source.id
      && y >= row.top - ROW_GAP / 2 && y < row.bottom + ROW_GAP / 2)?.id ?? null;
  }

  dragMove(targets, zoom, e, cx) {
    const drag = this.drag;
    if (!drag) return;
    if (e.pressed_button !== "left") { this.cancelDrag(cx); return; }
    const start = !drag.active;
    if (start && Math.hypot(e.position.x - drag.origin.x, e.position.y - drag.origin.y) < 5 * zoom) return;
    this.suppressClick = drag.active = true;
    const next = this.dropTarget(drag.item, targets, e, zoom);
    if (start || drag.target !== next) {
      drag.target = next;
      cx.notify();
    }
  }

  hidePreview(cx) {
    if (!this.drag?.target) return;
    this.drag.target = null;
    cx.notify();
  }

  release(targets, zoom, e, cx) {
    const drag = this.drag;
    this.cancelDrag(cx);
    if (!drag?.active) return;
    const source = drag.item;
    const dest = this.dropTarget(source, targets, e, zoom);
    if (!dest || dest !== drag.target) return;
    // Look up positions again so a concurrent close or reorder can't move the wrong item.
    const list = siblings(spaces(), source);
    const indices = moveIndices(list, source, dest);
    if (!indices) return;
    // Keep the preview in place while the core publishes the new order.
    const pending = this.pendingMove = { item: source, target: dest, before: list.map(row => row.id).join("\0") };
    cx.timer.after(750, cx => {
      if (this.pendingMove !== pending) return;
      this.pendingMove = null;
      cx.notify();
    });
    run(`${source.kind}.move`, { id: source.id, index: indices.to + 1 });
  }

  previewRows(all, machineNames) {
    const pending = this.pendingMove;
    if (pending && siblings(all, pending.item).map(row => row.id).join("\0") !== pending.before) this.pendingMove = null;
    const move = this.drag?.target ? this.drag : this.pendingMove;
    if (!move) return null;
    // Preview both the position and the last branch while hit testing the original rows.
    const { rows } = describeTree(previewTree(all, move), machineNames);
    return new Map(rows.map(row => [row.id, row]));
  }
}
