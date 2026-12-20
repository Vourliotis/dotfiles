import { hc, machines } from "herdr";

// Layout availability and core connectivity are separate in Herdr.
export async function readConnections() {
  try {
    const result = await hc(["machine", "ls", "--json"]);
    if (result.code === 0) {
      const { machines: known } = JSON.parse(result.stdout);
      return new Map(known.filter(m => m.name && !m.temporary).map(m => [m.name, m.state]));
    }
  } catch {}
  return null;
}

export function machineStates(spaces, connections) {
  const states = new Map([[null, "connected"]]);
  const layouts = new Map(machines().map(m => [m.name, m.layout]));
  const names = new Set([...layouts.keys(), ...spaces.map(s => s.machine), ...connections.keys()]);
  for (const name of names) {
    if (!name) continue;
    const state = connections.get(name);
    const layout = layouts.get(name);
    if (state === "connected" && layout === "unavailable") states.set(name, "unavailable");
    else states.set(name, state ?? (layout === "loading" ? "loading" : "unknown"));
  }
  return states;
}
