// Turns a day of the program into a timeline of segments for the timer:
//   { kind: 'prep' | 'warmup' | 'work' | 'rest', seconds, label, ... }
// Work segments carry what to log: ex, move, round, side.
import { WARMUP, WARMUP_WORK, WARMUP_REST, PREP, val } from './program.js';

export function bellCode(move, week) {
  return val(move.bell, week);
}

export function buildSegments(day, week) {
  const segs = [];
  segs.push({ kind: 'prep', seconds: 10, label: 'Warm-up', next: WARMUP[0].name });
  WARMUP.forEach((w, i) => {
    segs.push({ kind: 'warmup', seconds: WARMUP_WORK, label: w.name, bell: w.bell, step: i + 1, steps: WARMUP.length });
    if (i < WARMUP.length - 1) segs.push({ kind: 'rest', role: 'between', seconds: WARMUP_REST, label: 'Next', next: WARMUP[i + 1].name });
  });

  day.exercises.forEach((ex, ei) => {
    const rounds = val(ex.rounds, week);
    segs.push({ kind: 'prep', seconds: PREP, label: 'Get ready', exIndex: ei, ex: ex.id });
    for (let r = 1; r <= rounds; r++) {
      ex.moves.forEach((m, mi) => {
        const sides = m.perSide ? ['L', 'R'] : m.alternate ? [r % 2 ? 'L' : 'R'] : [null];
        sides.forEach((side, si) => {
          segs.push({
            kind: 'work', seconds: val(m.work ?? ex.work, week), label: m.name,
            exIndex: ei, ex: ex.id, move: m.id, moveIndex: mi, round: r, rounds, side,
          });
          if (si < sides.length - 1) segs.push({ kind: 'rest', role: 'switch', seconds: ex.switch ?? 5, label: 'Switch sides', exIndex: ei });
        });
        if (mi < ex.moves.length - 1) {
          segs.push({ kind: 'rest', role: 'between', seconds: ex.between ?? 20, label: 'Next', exIndex: ei, next: ex.moves[mi + 1].name });
        }
      });
      if (r < rounds && ex.rest > 0) segs.push({ kind: 'rest', role: 'round', seconds: ex.rest, label: 'Rest', exIndex: ei });
    }
  });
  return segs;
}

export function totalSeconds(segs) {
  return segs.reduce((t, s) => t + s.seconds, 0);
}

// A short line describing an exercise's format, e.g. "3 rounds · 40 s each side · 40 s rest".
export function describe(ex, week) {
  const rounds = val(ex.rounds, week);
  const work = val(ex.work, week);
  const parts = [`${rounds} round${rounds === 1 ? '' : 's'}`];
  if (ex.moves.length === 1) {
    const m = ex.moves[0];
    parts.push(`${val(m.work ?? work, week)} s${m.perSide ? ' each side' : m.alternate ? ', switch arms each round' : ''}`);
  } else {
    parts.push(`${ex.moves.length} moves × ${work} s`);
    if (ex.between) parts.push(`${ex.between} s between`);
  }
  if (ex.rest) parts.push(`${ex.rest} s rest`);
  return parts.join(' · ');
}

export function formatTime(sec) {
  sec = Math.max(0, Math.ceil(sec));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
