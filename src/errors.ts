// A small local crash log. Errors after the loading screen used to vanish; now the last few are kept on the device
// (localStorage "squishy-errors", never sent anywhere: this is a kids' game) and on window.__errors, so a parent or
// tester can read them with ?flags=frameHud or from the browser console. Nothing personal is stored: a message,
// where it happened and when.

const KEY = "squishy-errors";
const MAX = 20;

export interface ErrorNote {
  at: number;
  msg: string;
}

/** Adds one note to a list, newest last, keeping the newest MAX and dropping repeats of the last one. */
export function pushNote(list: ErrorNote[], note: ErrorNote, max = MAX): ErrorNote[] {
  const last = list[list.length - 1];
  if (last && last.msg === note.msg && note.at - last.at < 5000) return list;
  return [...list, { at: note.at, msg: note.msg.slice(0, 300) }].slice(-max);
}

function read(): ErrorNote[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]") as unknown;
    return Array.isArray(v) ? (v as ErrorNote[]).filter((n) => n && typeof n.msg === "string") : [];
  } catch {
    return [];
  }
}

let notes: ErrorNote[] | null = null;

export function noteError(msg: string, now = Date.now()): void {
  notes = pushNote(notes ?? read(), { at: now, msg });
  (window as unknown as { __errors: ErrorNote[] }).__errors = notes;
  try {
    localStorage.setItem(KEY, JSON.stringify(notes));
  } catch {
    // no storage: kept in memory only
  }
}

/** Listens for errors for the rest of the session. */
export function watchErrors(): void {
  window.addEventListener("error", (e) => noteError(`${e.message} @ ${(e.filename ?? "").split("/").pop()}:${e.lineno}`));
  window.addEventListener("unhandledrejection", (e) => noteError(`promise: ${String((e.reason as Error)?.message ?? e.reason)}`));
}
