const SPACE_HEIGHT = 26;
const TAB_HEIGHT = 30;
const MACHINE_HEIGHT = 32;
export const ROW_GAP = 2;

export function describeTree(all, showMachines) {
  const rows = [], targets = { space: [], tab: [] };
  let top = 0, machine;
  const add = (row, height) => {
    const entry = { ...row, top, height, bottom: top + height };
    rows.push(entry);
    top = entry.bottom + ROW_GAP;
    return entry;
  };
  for (const space of all) {
    if (showMachines && space.machine !== machine) {
      add({
        kind: "machine",
        id: `machine:${space.machine ?? ""}`,
        machine: space.machine,
        name: space.machine ?? "This computer",
      }, MACHINE_HEIGHT);
    }
    machine = space.machine;
    const header = add({ kind: "space", id: space.id, group: machine, space }, SPACE_HEIGHT);
    for (const tab of space.tabs) {
      targets.tab.push(add({ kind: "tab", id: tab.id, group: space.id, tab, space }, TAB_HEIGHT));
    }
    targets.space.push({ ...header, bottom: top - ROW_GAP });
  }
  return { rows, targets };
}

export function siblings(all, source) {
  return source.kind === "space" ? all : all.find(space => space.id === source.group)?.tabs ?? [];
}

export function moveIndices(list, item, target) {
  const from = list.findIndex(row => row.id === item.id);
  const to = list.findIndex(row => row.id === target);
  if (from < 0 || to < 0 || from === to) return null;
  if (item.kind === "space" && list[from].machine !== list[to].machine) return null;
  return { from, to };
}

export function previewTree(all, move) {
  const list = siblings(all, move.item);
  const indices = moveIndices(list, move.item, move.target);
  if (!indices) return all;
  const ordered = [...list];
  ordered.splice(indices.to, 0, ordered.splice(indices.from, 1)[0]);
  return move.item.kind === "space" ? ordered
    : all.map(space => space.id === move.item.group ? { ...space, tabs: ordered } : space);
}
