import { layout, panes, run } from "herdr";

export function workView(root = layout()) {
  return root?.children?.find(node => node.id === "work")?.children?.find(node => node.id === "work-view");
}

export function inTerminals(command, args) {
  const work = workView();
  if (work && work.active !== "terminals-view") run("layout.select", { stack: work.id, child: "terminals-view" });
  run(command, args);
}

export function panesByTab() {
  const programs = new Map();
  for (const pane of panes()) {
    if (!programs.has(pane.tab)) programs.set(pane.tab, []);
    programs.get(pane.tab).push(pane);
  }
  return programs;
}

export function tabInfo(tab, panes = []) {
  const lead = panes.find(p => p.program?.agent) ?? panes[0];
  return { lead, name: tabName(tab, lead) };
}

function tabName(tab, lead) {
  const program = lead?.program?.name;
  if (tab.named && tab.name !== program) return tab.name;
  if (lead?.program?.agent) {
    const raw = (lead.title ?? "").replace(/^[^\p{L}\p{N}~/\p{Ps}\p{Pi}]+/u, "").trim();
    const title = raw.replace(/^\[ [!.] \] /, "");
    if (title && !/^[~/]|^[A-Za-z]:\\/.test(title) && !title.includes("@")
        && title !== lead.terminal && title.toLowerCase() !== lead.program.key) return title;
  }
  return lead?.name || program || lead?.title || "Terminal";
}
