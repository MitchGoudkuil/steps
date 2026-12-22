// Praat met de server. Wat nog niet is opgeslagen, blijft op de telefoon staan tot het wel lukt.
const read = (k, fallback) => { try { return JSON.parse(localStorage.getItem(k)) ?? fallback; } catch { return fallback; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* geen ruimte of geen toegang */ } };

const pending = read('steps-pending', {});
let running = false, timer, onStatus = () => {}, onLogin = () => {};

export const listen = (status, login) => { onStatus = status; onLogin = login; };
export const isPending = () => Object.keys(pending).length > 0;
export const local = { read, write, clear() { for (const k of Object.keys(pending)) delete pending[k]; try { localStorage.clear(); } catch { /* niets te wissen */ } } };

export async function api(method, path, body, keepalive = false) {
  const res = await fetch('/api' + path, {
    method, keepalive,
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (res.ok) return res;
  const { error } = await res.json().catch(() => ({}));
  throw Object.assign(new Error(error ?? 'Er ging iets mis.'), { status: res.status });
}

/** Zet een wijziging klaar. body null betekent weghalen. */
export function save(path, body, wait = 0) {
  pending[path] = structuredClone(body);
  write('steps-pending', pending);
  clearTimeout(timer);
  timer = setTimeout(flush, wait);
}

export async function flush(keepalive = false) {
  if (running) return;
  running = true;
  clearTimeout(timer);
  try {
    for (let path; (path = Object.keys(pending)[0]);) {
      const body = pending[path];
      try {
        await (body === null ? api('DELETE', path, undefined, keepalive) : api('PUT', path, body, keepalive));
      } catch (err) {
        if (err.status === 401) return onLogin();
        if (err.status !== 400 && err.status !== 413) throw err;
        onStatus('Eén wijziging kon niet worden opgeslagen.');
      }
      if (pending[path] === body) delete pending[path];
      write('steps-pending', pending);
    }
    onStatus('');
  } catch {
    onStatus('Nog niet opgeslagen. Ik probeer het zo opnieuw.');
    timer = setTimeout(flush, 10_000);
  } finally {
    running = false;
  }
}

/** Haalt alles op en legt wijzigingen die nog klaarstaan eroverheen. */
export async function load() {
  const state = await (await api('GET', '/state')).json();
  overlay(state);
  write('steps-state', state);
  return state;
}

export function cached() {
  const state = read('steps-state', null);
  return state && overlay(state);
}

function overlay(state) {
  for (const [path, body] of Object.entries(pending)) {
    const [, kind, id] = path.split('/');
    if (kind === 'days') state.days[id] = structuredClone(body);
    if (kind === 'items') {
      const i = state.items.findIndex(x => x.id === id);
      if (body === null) { if (i >= 0) state.items.splice(i, 1); }
      else if (i >= 0) Object.assign(state.items[i], body);
      else state.items.unshift({ id, ...body });
    }
    if (kind === 'reminder') state.reminder = body.time;
  }
  return state;
}
