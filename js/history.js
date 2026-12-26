// Past results and targets. A set is matched on day, exercise, move, round and side,
// so Day 1's second left-arm press set is only ever compared with earlier ones.
// These are plain functions of the saved sessions so the tests can run them.

const same = (s, q) => s.ex === q.ex && s.move === q.move && s.round === q.round && (s.side || null) === (q.side || null);

// The last n sessions of this day, oldest first, each with its matching set (or null).
export function pastSets(sessions, dayId, q, n = 3) {
  return sessions
    .filter((s) => s.day === dayId && !s.test)
    .slice(-n)
    .map((s) => ({ week: s.week, date: s.date, set: s.sets.find((x) => same(x, q)) || null }));
}

// Target = best reps at this bell in those sessions, plus one. Null when there is
// nothing at this bell yet (first time, or a new heavier bell).
export function targetReps(past, bell) {
  const reps = past.map((p) => p.set).filter((s) => s && s.bell === bell && s.reps > 0).map((s) => s.reps);
  return reps.length ? Math.max(...reps) + 1 : null;
}

// Most recent set of this move in this exercise (any day, any round), preferring the same side.
export function lastSet(sessions, q) {
  for (let i = sessions.length - 1; i >= 0; i--) {
    const sets = sessions[i].sets.filter((x) => x.ex === q.ex && x.move === q.move);
    const hit = sets.find((x) => (x.side || null) === (q.side || null)) || sets[0];
    if (hit) return hit;
  }
  return null;
}

// Starting values for a set's log: last bell used, and last time's reps at that bell.
export function prefill(sessions, dayId, q, fallbackBell) {
  const last = lastSet(sessions, q);
  const bell = last ? last.bell : fallbackBell;
  const past = pastSets(sessions, dayId, q, 1)[0];
  const reps = past && past.set && past.set.bell === bell ? past.set.reps : 0;
  return { bell, reps };
}

// "Move up a bell" when every set of this move last session reached upAt at the same bell.
export function bellSuggestion(sessions, dayId, exId, move, owned) {
  if (!move.upAt) return null;
  const last = sessions.filter((s) => s.day === dayId && !s.test).at(-1);
  if (!last) return null;
  const sets = last.sets.filter((x) => x.ex === exId && x.move === move.id);
  if (!sets.length) return null;
  const bell = sets[0].bell;
  if (bell == null || !sets.every((x) => x.bell === bell && x.reps >= move.upAt)) return null;
  const next = [...owned].sort((a, b) => a - b).find((kg) => kg > bell);
  return next ? { from: bell, to: next, reps: move.upAt } : null;
}

// Week 1 best for a test (compare = { day, ex, move }): best single set and average per set.
export function weekOneBest(sessions, compare) {
  const s = sessions.find((x) => x.week === 1 && x.day === compare.day && !x.test);
  if (!s) return null;
  const sets = s.sets.filter((x) => x.ex === compare.ex && x.move === compare.move && x.reps > 0);
  if (!sets.length) return null;
  const best = sets.reduce((a, b) => (b.reps > a.reps ? b : a));
  const avg = sets.reduce((t, x) => t + x.reps, 0) / sets.length;
  return { reps: best.reps, bell: best.bell, avg };
}

// Days in a row with a workout; Sundays never break the streak.
export function streak(sessions, today = new Date()) {
  const days = new Set(sessions.map((s) => s.date.slice(0, 10)));
  const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const d = new Date(today);
  if (!days.has(key(d))) d.setDate(d.getDate() - 1); // today isn't over yet
  let n = 0;
  for (let i = 0; i < 400; i++) {
    if (days.has(key(d))) n++;
    else if (d.getDay() !== 0) break;
    d.setDate(d.getDate() - 1);
  }
  return n;
}
