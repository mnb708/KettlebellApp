// Checks for the program, the timeline and the target logic, using macOS's built-in JavaScript engine:
//   /System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc -m tests/run.mjs
import { DAYS, WEEKS, PROGRESSION, dayFor } from '../js/program.js';
import { buildSegments, totalSeconds } from '../js/plan.js';
import { pastSets, targetReps, prefill, bellSuggestion, weekOneBest, streak } from '../js/history.js';

const out = typeof print === 'function' ? print : console.log;
let checks = 0;
const failures = [];
const ok = (cond, msg) => { checks++; if (!cond) failures.push(msg); };

// Every weekly table has one value per week.
for (const [k, v] of Object.entries(PROGRESSION)) ok(v.length === WEEKS, `${k} has ${v.length} weeks`);

// Every day of every week builds, has sensible segments and fits the 30-40 minute plan (peak week can run a minute over)
// (week 6 is a deload, so it only needs to be shorter).
const table = [];
for (let week = 1; week <= WEEKS; week++) {
  const row = [];
  for (const d of DAYS) {
    const day = dayFor(d.id, week);
    const segs = buildSegments(day, week);
    for (const s of segs) {
      ok(Number.isFinite(s.seconds) && s.seconds > 0, `W${week} D${d.id} ${s.label}: seconds ${s.seconds}`);
      if (s.kind === 'work') ok(day.exercises[s.exIndex].moves[s.moveIndex].id === s.move, `W${week} D${d.id} move index`);
    }
    ok(segs[0].kind === 'prep' && segs.at(-1).kind === 'work', `W${week} D${d.id} starts with prep, ends with work`);
    const min = totalSeconds(segs) / 60;
    row.push(min.toFixed(0));
    if (week < WEEKS) ok(min >= 25 && min <= 41, `W${week} D${d.id} is ${min.toFixed(1)} min`);
    else ok(min <= 30, `W6 D${d.id} deload is ${min.toFixed(1)} min`);
  }
  table.push(`W${week}: ${row.join(' ')}`);
}

// Week 6 Day 6 is the test day.
ok(dayFor('6', 6).test === true && !dayFor('6', 5).test, 'test day only in week 6');

// Per-arm moves come out as left then right; alternating swings switch each round.
const d1 = buildSegments(dayFor('1', 1), 1).filter((s) => s.kind === 'work' && s.ex === 'oh_press');
ok(d1.length === 6 && d1[0].side === 'L' && d1[1].side === 'R' && d1[5].round === 3, 'press: 3 rounds × L/R');
const sw = buildSegments(dayFor('5', 1), 1).filter((s) => s.ex === 'swings5' && s.kind === 'work');
ok(sw[0].side === 'L' && sw[1].side === 'R' && sw[2].side === 'L', 'one-arm swings alternate');

// Targets: best reps at the same bell over the last 3 sessions of the day, plus one.
const q = { ex: 'oh_press', move: 'oh_press', round: 2, side: 'L' };
const sess = (week, day, sets, date) => ({ week, day, date, sets });
const set = (reps, bell, extra = {}) => ({ ...q, reps, bell, ...extra });
const history = [
  sess(1, '1', [set(7, 16)], '2026-12-01T08:00:00'),
  sess(1, '2', [], '2026-12-02T08:00:00'),
  sess(2, '1', [set(9, 16)], '2026-12-08T08:00:00'),
  sess(3, '1', [set(8, 16)], '2026-12-15T08:00:00'),
  sess(4, '1', [set(5, 20)], '2026-12-22T08:00:00'),
];
const past = pastSets(history, '1', q);
ok(past.length === 3 && past[0].week === 2 && past[2].week === 4, 'last 3 sessions of day 1, oldest first');
ok(targetReps(past, 16) === 10, `target at 16 kg = 10 (got ${targetReps(past, 16)})`);
ok(targetReps(past, 20) === 6, 'target at 20 kg = 6');
ok(targetReps(past, 24) === null, 'no target at a new bell');
const pre = prefill(history, '1', q, 12);
ok(pre.bell === 20 && pre.reps === 5, 'prefill uses last bell and reps');
ok(prefill([], '1', q, 12).bell === 12, 'prefill falls back to the program bell');

// Bell suggestion: every set at upAt → next owned bell.
const move = { id: 'oh_press', upAt: 10 };
const hit = [sess(1, '1', [set(10, 16, { side: 'L' }), set(11, 16, { side: 'R' })], '2026-12-01T08:00:00')];
ok(bellSuggestion(hit, '1', 'oh_press', move, [12, 16, 20])?.to === 20, 'suggest 20 kg after hitting 10+');
const miss = [sess(1, '1', [set(10, 16), set(9, 16)], '2026-12-01T08:00:00')];
ok(bellSuggestion(miss, '1', 'oh_press', move, [12, 16, 20]) === null, 'no suggestion when a set missed');
ok(bellSuggestion(hit, '1', 'oh_press', move, [12, 16]) === null, 'no suggestion without a heavier bell');

// Week 1 comparison for the tests.
const w1 = weekOneBest(history, { day: '1', ex: 'oh_press', move: 'oh_press' });
ok(w1 && w1.reps === 7 && w1.bell === 16, 'week 1 best');

// Streak: Sundays don't break it. 2026-12-26 is a Saturday.
const days = ['2026-12-26', '2026-12-25', '2026-12-24', '2026-12-22', '2026-12-21', '2026-12-19']
  .map((d) => ({ date: d + 'T08:00:00', sets: [] }));
ok(streak(days, new Date(2026, 11, 26, 20)) === 3, `streak breaks on a missed Wednesday (got ${streak(days, new Date(2026, 11, 26, 20))})`);
const withSunday = ['2026-12-21', '2026-12-19'].map((d) => ({ date: d + 'T08:00:00', sets: [] }));
ok(streak(withSunday, new Date(2026, 11, 21, 20)) === 2, 'Sunday 20th skipped without breaking');

out('Minutes per day (days 1-6):\n' + table.join('\n'));
for (const f of failures) out('FAIL ' + f);
out(failures.length ? `${failures.length} failures out of ${checks} checks` : `All ${checks} checks passed`);
