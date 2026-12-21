import { appHome, readTextFile, setShared, shared } from "herdr";

const KEY = "todos.v1";
const COUNT_KEY = "sidebar.todos.count";
const read = () => shared(KEY) ?? { items: [], imported: false };
const isOpen = item => item.doneAt === null;

export function syncCount(items = read().items) {
  const count = items.filter(isOpen).length;
  if (shared(COUNT_KEY) !== count) setShared(COUNT_KEY, count);
}

function write(state) {
  setShared(KEY, state);
  syncCount(state.items);
}

const nextId = state => state.nextId ?? state.items.reduce((next, item) => Math.max(next, item.id + 1), 1);

function append(state, items) {
  let id = nextId(state);
  const added = items.map(item => ({ ...item, id: id++ }));
  write({ ...state, items: [...state.items, ...added], nextId: id });
}

export const pending = () => read().items.filter(isOpen);
export const completed = () => read().items.filter(item => item.doneAt !== null).sort((a, b) => b.doneAt - a.doneAt);

export function categories() {
  return [...new Set(read().items.map(item => item.section).filter(Boolean))];
}

export function add(value, selected) {
  const input = value.trim();
  // A picked or renamed category can itself contain a colon.
  const prefix = selected && "#" + selected + ":";
  const picked = prefix && input.startsWith(prefix);
  const match = /^#([^:\n]+):(.*)$/.exec(input);
  const category = picked ? selected : match?.[1].trim();
  const text = picked ? input.slice(prefix.length).trim() : category ? match[2].trim() : input;
  if (!text) return false;
  const state = read();
  const section = category
    ? state.items.find(item => item.section?.toLowerCase() === category.toLowerCase())?.section ?? category
    : null;
  append(state, [{ text, section, createdAt: Date.now(), doneAt: null }]);
  return true;
}

export function complete(id, done = true) {
  const state = read();
  const before = state.items.find(item => item.id === id);
  if (!before) return;
  const doneAt = done ? Date.now() : null;
  write({ ...state, items: state.items.map(item => item.id === id ? { ...item, doneAt } : item) });
  return () => {
    const latest = read();
    write({ ...latest, items: latest.items.map(item => item.id === id && item.doneAt === doneAt
      ? { ...item, doneAt: before.doneAt } : item) });
  };
}

function retainTodos(keep) {
  const state = read();
  const items = state.items.filter(keep);
  if (items.length !== state.items.length) write({ ...state, items, nextId: nextId(state) });
}

export function deleteTodo(id) {
  const original = read().items;
  const index = original.findIndex(item => item.id === id);
  if (index < 0) return;
  const removed = original[index];
  retainTodos(item => item.id !== id);
  return () => {
    const state = read();
    if (state.items.some(item => item.id === id)) return;
    const items = [...state.items];
    items.splice(index, 0, removed);
    write({ ...state, items });
  };
}

export function clearCompleted() {
  retainTodos(item => item.doneAt === null);
}

export function renameTodo(id, name) {
  const text = name.trim();
  if (!text) return false;
  const state = read();
  write({ ...state, items: state.items.map(item => item.id === id ? { ...item, text } : item) });
  return true;
}

export function renameGroup(section, name) {
  const label = name.trim();
  if (!label) return false;
  const state = read();
  const existing = state.items.find(item => item.section !== section
    && item.section?.toLowerCase() === label.toLowerCase())?.section;
  write({ ...state, items: state.items.map(item => item.section === section ? { ...item, section: existing ?? label } : item) });
  return true;
}

function parseNote(note) {
  let section = null;
  return note.split(/\r?\n/).flatMap(line => {
    let text = line.trim();
    const heading = /^(#{1,6})\s+(.+)$/.exec(text);
    if (heading) {
      section = heading[1].length > 1 ? heading[2] : null;
      return [];
    }
    text = text.replace(/^(?:[-+*]|\d+[.)])\s+/, "");
    const box = /^\[([ xX])\]\s*/.exec(text);
    if (box) text = text.slice(box[0].length);
    return text ? [{ text, section, doneAt: box && box[1] !== " " ? Date.now() : null }] : [];
  });
}

export async function importScratchpad() {
  if (read().imported) return;
  const note = await readTextFile(`${appHome()}/data/scratchpad/note.txt`);
  const state = read();
  if (state.imported) return;
  append({ ...state, imported: true }, parseNote(note ?? ""));
}
