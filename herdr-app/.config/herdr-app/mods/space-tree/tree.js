const SPACE_HEIGHT = 24;
const TAB_HEIGHT = 30;
const MACHINE_HEIGHT = 36;
export const ROW_GAP = 2;
export const machineLabel = machine => machine || "Local";

export function describeTree(all, machineNames = []) {
  const rows = [], targets = { space: [], tab: [] };
  let top = 0;
  const add = (row, height, inset = 0) => {
    const entry = { ...row, top: top + inset, height, slot: height + inset, bottom: top + inset + height };
    rows.push(entry);
    top = entry.bottom + ROW_GAP;
    return entry;
  };
  // Keep paired machines visible even when their last space closes.
  const groups = new Map(machineNames.map(name => [name, []]));
  for (const space of all) {
    if (!groups.has(space.machine)) groups.set(space.machine, []);
    groups.get(space.machine).push(space);
  }
  for (const [machine, spaces] of groups) {
    if (machineNames.length) {
      add({
        kind: "machine", id: `machine:${machine ?? ""}`, machine,
        name: machineLabel(machine),
      }, MACHINE_HEIGHT);
    }
    for (const space of spaces) {
      const inset = space === spaces[0] ? 4 : 12;
      const header = add({ kind: "space", id: space.id, group: machine, space }, SPACE_HEIGHT, inset);
      for (const tab of space.tabs) {
        const last = tab === space.tabs[space.tabs.length - 1];
        targets.tab.push(add({ kind: "tab", id: tab.id, group: space.id, tab, space, last }, TAB_HEIGHT));
      }
      targets.space.push({ ...header, bottom: top - ROW_GAP });
    }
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
