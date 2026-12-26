// Everything is saved on this device (localStorage). No accounts, no network.
import { WEEKS, DAYS } from './program.js';

const KEY = 'kb-data-v1';
const RUN_KEY = 'kb-run-v1';

const DEFAULTS = {
  settings: {
    bells: { L: 12, M: 16, H: 20 },
    owned: [8, 12, 16, 20, 24],
    sound: true,
    voice: true,
  },
  week: 1,
  done: {},        // week number -> list of finished day ids
  sessions: [],    // finished workouts, oldest first
};

function read(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}
function write(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full or blocked */ }
}

let data = load();

function load() {
  const saved = read(KEY) || {};
  return {
    ...structuredClone(DEFAULTS),
    ...saved,
    settings: { ...structuredClone(DEFAULTS.settings), ...(saved.settings || {}) },
  };
}

export const store = {
  get data() { return data; },
  get settings() { return data.settings; },
  save() { write(KEY, data); },

  setSettings(patch) { Object.assign(data.settings, patch); this.save(); },

  // Bell weight in kg for 'L' | 'M' | 'H'; null for bodyweight.
  kg(code) { return code === 'body' ? null : data.settings.bells[code] ?? null; },

  doneThisWeek() { return data.done[data.week] || []; },

  nextDay() {
    const done = this.doneThisWeek();
    return (DAYS.find((d) => !done.includes(d.id)) || DAYS[0]).id;
  },

  addSession(session) {
    data.sessions.push(session);
    const done = new Set(data.done[session.week] || []);
    done.add(session.day);
    data.done[session.week] = [...done];
    // The week moves on once all six days of the current week are logged.
    if (session.week === data.week && done.size >= DAYS.length && data.week < WEEKS) data.week += 1;
    this.save();
  },

  setWeek(week) {
    data.week = Math.min(WEEKS, Math.max(1, week));
    this.save();
  },

  repeatWeek() {
    delete data.done[data.week];
    this.save();
  },

  // Start a new 6-week block; history stays, so targets keep building on it.
  newBlock() {
    data.week = 1;
    data.done = {};
    this.save();
  },

  resetAll() {
    data = structuredClone(DEFAULTS);
    this.save();
    this.clearRun();
  },

  // A workout in progress, so a reload or a closed app can pick up where it left off.
  get run() { return read(RUN_KEY); },
  saveRun(run) { write(RUN_KEY, run); },
  clearRun() { try { localStorage.removeItem(RUN_KEY); } catch { /* ignore */ } },
};
