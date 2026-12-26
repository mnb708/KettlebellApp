// The workout screen: one timeline of segments, a big clock, the progress bar,
// targets during work and quick set logging during rest.
//
// Time is measured from the wall clock, not by counting ticks, so the timer stays right
// when the screen sleeps or Safari slows the page down; it catches up when you come back.
import { store } from './store.js';
import { dayFor, WARMUP } from './program.js';
import { buildSegments, bellCode, describe, formatTime } from './plan.js';
import { pastSets, targetReps, prefill, bellSuggestion, weekOneBest, lastSet } from './history.js';
import { beep, say, unlock } from './sound.js';
import { esc, kgText, sideText, localStamp } from './ui.js';

let w = null; // the running workout: { run, day, segs, starts, total, blocks, root, timer }

export function startWorkout(root, dayId, week, onFinish, resume = null) {
  const day = dayFor(dayId, week);
  const segs = buildSegments(day, week);
  const run = resume || {
    dayId, week, startedAt: localStamp(), i: 0, elapsed: 0, paused: false, startWall: Date.now(), logs: {}, extra: {},
  };
  if (resume) { run.paused = true; } // never jump ahead after the app was closed
  w = { run, day, segs, root, onFinish, lastRemaining: null };
  layout();
  unlock();
  enter(run.i, !resume);
  render();
  w.timer = setInterval(tick, 100);
  wakeLock(true);
  document.addEventListener('visibilitychange', onVisible);
  root.onclick = onClick;
}

export function stopWorkout() {
  if (!w) return;
  clearInterval(w.timer);
  document.removeEventListener('visibilitychange', onVisible);
  wakeLock(false);
  w.root.onclick = null;
  w = null;
}

// ---- timeline ----

const segLen = (i) => w.segs[i].seconds + (w.run.extra[i] || 0);

function layout() {
  w.starts = [];
  let t = 0;
  w.segs.forEach((s, i) => { w.starts.push(t); t += segLen(i); });
  w.total = t;
  // Progress bar blocks: the warm-up, then one per exercise.
  w.blocks = [];
  w.segs.forEach((s, i) => {
    const key = s.exIndex ?? 'warmup';
    const last = w.blocks.at(-1);
    if (!last || last.key !== key) w.blocks.push({ key, label: key === 'warmup' ? 'Warm-up' : w.day.exercises[key].name, start: w.starts[i] });
  });
  w.blocks.forEach((b, k) => { b.end = w.blocks[k + 1]?.start ?? w.total; });
}

const elapsed = () => (w.run.paused ? w.run.elapsed : (Date.now() - w.run.startWall) / 1000);

function tick() {
  if (!w || w.run.paused) return;
  let e = elapsed();
  let moved = false;
  while (e >= segLen(w.run.i)) {
    e -= segLen(w.run.i);
    w.run.startWall += segLen(w.run.i) * 1000;
    if (w.run.i + 1 >= w.segs.length) { finish(true); return; }
    w.run.i += 1;
    moved = true;
    w.lastRemaining = null;
    enter(w.run.i, e < 1.5); // only cue the segment we land in if we're not catching up
  }
  const remaining = segLen(w.run.i) - e;
  cues(remaining);
  if (moved) { save(); render(); } else update(remaining);
}

// Beeps inside a segment: 10 seconds left on work, then 3-2-1 on everything.
function cues(remaining) {
  const prev = w.lastRemaining;
  w.lastRemaining = remaining;
  if (prev == null || prev - remaining > 1.5) return;
  const seg = w.segs[w.run.i];
  const crossed = (t) => prev > t && remaining <= t;
  if ((seg.kind === 'work' || seg.kind === 'warmup') && segLen(w.run.i) >= 20 && crossed(10)) beep('warn');
  if (segLen(w.run.i) >= 5 && (crossed(3) || crossed(2) || crossed(1))) beep('tick');
}

// Arriving at a segment: fill in its log, play the start sound, announce what's next.
function enter(i, announce) {
  const seg = w.segs[i];
  if (seg.kind === 'work') {
    const move = moveOf(seg);
    if (move.log !== 'none' && !w.run.logs[i]) {
      w.run.logs[i] = prefill(store.data.sessions, w.run.dayId, seg, store.kg(bellCode(move, w.run.week)));
    }
  }
  if (!announce) return;
  const prev = w.segs[i - 1];
  if (seg.kind === 'work' || seg.kind === 'warmup') beep('go');
  else if (prev && (prev.kind === 'work' || prev.kind === 'warmup')) beep('rest');
  if (seg.kind === 'prep' && seg.ex) {
    const ex = w.day.exercises[seg.exIndex];
    const bell = firstBell(ex);
    say(`Get ready. ${ex.name}.${bell ? ` Grab ${bell} kilos.` : ''}`);
  } else if (seg.kind === 'prep') {
    say('Warm-up');
  } else if (seg.kind === 'rest') {
    const next = w.segs[i + 1];
    if (seg.role === 'switch') say('Switch sides');
    else if (next?.kind === 'work') say(`Rest. Next, ${next.label}${next.side ? `, ${sideText(next.side).toLowerCase()}` : ''}`);
    else if (next?.kind === 'warmup') say(`Next, ${next.label}`);
  }
}

function jump(i) {
  w.run.i = Math.max(0, Math.min(w.segs.length - 1, i));
  w.run.elapsed = 0;
  w.run.startWall = Date.now();
  w.lastRemaining = null;
  enter(w.run.i, !w.run.paused);
  save();
  render();
}

function togglePause() {
  const r = w.run;
  if (r.paused) { r.startWall = Date.now() - r.elapsed * 1000; r.paused = false; unlock(); wakeLock(true); }
  else { r.elapsed = elapsed(); r.paused = true; }
  save();
  render();
}

function finish(completed) {
  const { run, day, segs } = w;
  if (completed) { beep('done'); say('Workout complete. Nice work.'); }
  const sets = [];
  segs.forEach((seg, i) => {
    const log = run.logs[i];
    if (seg.kind !== 'work' || !log) return;
    const move = moveOf(seg);
    sets.push({ ex: seg.ex, move: seg.move, round: seg.round, side: seg.side, bell: log.bell, reps: move.log === 'reps' ? log.reps : null });
  });
  const session = {
    id: run.startedAt, date: run.startedAt, week: run.week, day: run.dayId, title: day.title, test: !!day.test,
    minutes: Math.round(w.starts[run.i] / 60 + elapsed() / 60), completed, formSlipped: false, note: '', sets,
  };
  const onFinish = w.onFinish;
  stopWorkout();
  store.clearRun();
  onFinish(session);
}

function save() {
  const r = { ...w.run };
  if (!r.paused) r.elapsed = elapsed();
  store.saveRun(r);
}

// ---- helpers ----

const moveOf = (seg) => w.day.exercises[seg.exIndex].moves[seg.moveIndex];

function firstBell(ex) {
  const m = ex.moves.find((x) => bellCode(x, w.run.week) !== 'body');
  if (!m) return null;
  const last = lastSet(store.data.sessions, { ex: ex.id, move: m.id, side: m.perSide ? 'L' : null });
  return last?.bell ?? store.kg(bellCode(m, w.run.week));
}

// Work segments to log during this rest: walk back to the last round rest or prep.
function pendingLogs(i) {
  const out = [];
  for (let k = i - 1; k >= 0; k--) {
    const s = w.segs[k];
    if (s.kind === 'prep' || s.kind === 'warmup' || (s.kind === 'rest' && s.role === 'round')) break;
    if (s.kind === 'work' && w.run.logs[k]) out.unshift(k);
  }
  return out;
}

const nextWork = (i) => w.segs.slice(i + 1).find((s) => s.kind === 'work' || s.kind === 'warmup');

// ---- rendering ----

const PHASE = { work: 'Work', warmup: 'Warm-up', rest: 'Rest', prep: 'Get ready' };

function render() {
  const { run, segs, day } = w;
  const seg = segs[run.i];
  const ex = seg.exIndex != null ? day.exercises[seg.exIndex] : null;
  const phase = seg.kind === 'rest' && seg.role === 'switch' ? 'switch' : seg.kind;
  let title = seg.label;
  let sub = '';
  if (seg.kind === 'work') {
    const log = run.logs[run.i];
    title = seg.label + (seg.side ? ` · ${sideText(seg.side)}` : '');
    sub = `Round ${seg.round} of ${seg.rounds}${log && log.bell ? ` · ${kgText(log.bell)}` : ''}`;
  } else if (seg.kind === 'warmup') {
    sub = `${seg.step} of ${seg.steps}${seg.bell !== 'body' ? ` · ${kgText(store.kg(seg.bell))}` : ''}`;
  } else if (seg.kind === 'prep' && ex) {
    title = ex.name;
    sub = describe(ex, run.week);
  } else if (seg.kind === 'rest') {
    const nx = nextWork(run.i);
    if (nx) title = `Next: ${nx.label}${nx.side ? ` · ${sideText(nx.side)}` : ''}`;
    sub = nx?.round ? `Round ${nx.round} of ${nx.rounds}` : '';
  }

  w.root.innerHTML = `
    <div class="wk phase-${phase}${run.paused ? ' paused' : ''}">
      <header class="wk-top">
        <div class="bar" role="progressbar" aria-label="Workout progress">
          ${w.blocks.map((b, k) => `<div class="blk" style="flex:${b.end - b.start}" title="${esc(b.label)}"><i id="blk${k}"></i></div>`).join('')}
        </div>
        <div class="bar-meta">
          <span>${esc(day.title)} · Week ${run.week}</span>
          <span id="left"></span>
        </div>
      </header>
      <section class="wk-main">
        <div class="wk-clockcol">
          <div class="wk-phase">${run.paused ? 'Paused' : phase === 'switch' ? 'Switch sides' : PHASE[seg.kind]}</div>
          <h1 class="wk-title">${esc(title)}</h1>
          <button class="wk-clock" data-act="pause" aria-label="Pause or resume" id="clock"></button>
          <div class="seg-bar"><i id="segfill"></i></div>
          <div class="wk-sub">${esc(sub)}</div>
        </div>
        <aside class="wk-side">${sidePanel(seg, ex)}</aside>
      </section>
      <footer class="wk-controls">
        <button data-act="back" aria-label="Back">⏮</button>
        <button data-act="pause" class="big">${run.paused ? '▶ Resume' : '❚❚ Pause'}</button>
        <button data-act="skip" aria-label="Skip">⏭</button>
        <button data-act="more"${seg.kind === 'rest' || seg.kind === 'prep' ? '' : ' class="hide" tabindex="-1" aria-hidden="true"'}>+15 s</button>
        <button data-act="end" class="end">End</button>
      </footer>
    </div>`;
  update(segLen(run.i) - elapsed());
}

function update(remaining) {
  const r = w.run;
  const clock = w.root.querySelector('#clock');
  if (!clock) return;
  clock.textContent = formatTime(remaining);
  clock.classList.toggle('last10', remaining <= 10 && (w.segs[r.i].kind === 'work' || w.segs[r.i].kind === 'warmup'));
  const done = w.starts[r.i] + (segLen(r.i) - remaining);
  w.blocks.forEach((b, k) => {
    const f = Math.max(0, Math.min(1, (done - b.start) / (b.end - b.start)));
    const el = w.root.querySelector('#blk' + k);
    if (el) el.style.width = (f * 100).toFixed(2) + '%';
  });
  w.root.querySelector('#segfill').style.width = (100 * (1 - remaining / segLen(r.i))).toFixed(1) + '%';
  w.root.querySelector('#left').textContent = `${formatTime(w.total - done)} left · ${Math.floor((100 * done) / w.total)}%`;
}

function sidePanel(seg, ex) {
  const { run } = w;
  if (seg.kind === 'warmup' || (seg.kind === 'prep' && !ex) || (seg.kind === 'rest' && !ex)) {
    const cur = seg.kind === 'warmup' ? seg.step - 1 : seg.kind === 'rest' ? WARMUP.findIndex((x) => x.name === seg.next) : 0;
    return `<h2>Warm-up</h2><ol class="wu">${WARMUP.map((x, k) => `<li class="${k < cur ? 'done' : k === cur ? 'cur' : ''}">${esc(x.name)}</li>`).join('')}</ol>
      <p class="muted">40 s each, 10 s to switch.</p>`;
  }
  if (seg.kind === 'prep') return prepPanel(ex);
  if (seg.kind === 'work') return workPanel(seg, ex);
  // Rest: log what you just did.
  const items = pendingLogs(run.i);
  const nx = nextWork(run.i);
  return `${items.length ? `<h2>Log it</h2>${items.map((k) => logCard(k)).join('')}` : ''}
    ${nx ? `<p class="next">Next: <b>${esc(nx.label)}${nx.side ? ` · ${sideText(nx.side)}` : ''}</b></p>` : ''}`;
}

function prepPanel(ex) {
  const { run } = w;
  const sugg = ex.moves.map((m) => bellSuggestion(store.data.sessions, run.dayId, ex.id, m, store.settings.owned))
    .map((s, k) => s && `<div class="badge up">⬆ ${esc(ex.moves[k].name)}: you hit ${s.reps}+ on every set last time. Try ${kgText(s.to)}.</div>`)
    .filter(Boolean).join('');
  const bell = firstBell(ex);
  return `${bell ? `<div class="grab">Grab <b>${kgText(bell)}</b></div>` : ''}
    ${sugg}
    <p class="cue">${esc(ex.cue || '')}</p>
    <ul class="moves">${ex.moves.map((m) => `<li>${esc(m.name)}${m.perSide ? ' (each side)' : ''}</li>`).join('')}</ul>`;
}

function workPanel(seg, ex) {
  const { run } = w;
  const move = moveOf(seg);
  const log = run.logs[run.i];
  if (move.compare) {
    const best = weekOneBest(store.data.sessions, move.compare);
    return `<h2>Test</h2><p class="cue">${esc(ex.cue)}</p>
      ${best ? `<div class="target"><span>Week 1 best</span><b>${best.reps}</b><small>@ ${kgText(best.bell)} · avg ${best.avg.toFixed(1)}</small></div>` : '<p class="muted">No week 1 result to compare with.</p>'}`;
  }
  if (move.log === 'none') return `<p class="cue">${esc(ex.cue || '')}</p>`;
  const past = pastSets(store.data.sessions, run.dayId, seg);
  const target = move.log === 'reps' && log ? targetReps(past, log.bell) : null;
  const cells = past.filter((p) => p.set);
  return `
    ${cells.length ? `<div class="weeks">${cells.map((p) => `<div><span>Wk ${p.week}</span><b>${move.log === 'reps' ? p.set.reps : '✓'}</b><small>${kgText(p.set.bell)}</small></div>`).join('')}</div>` : ''}
    ${move.log === 'reps' ? (target
      ? `<div class="target"><span>Target</span><b>${target}</b><small>reps @ ${kgText(log.bell)}</small></div>`
      : `<div class="target new"><span>${cells.length ? 'New bell' : 'First time'}</span><b>—</b><small>Set your baseline</small></div>`) : ''}
    <p class="cue">${esc(ex.cue || '')}</p>`;
}

// A set's log card: bell and reps steppers. Also used on the summary screen.
export function logCard(k, opts = {}) {
  const ctx = opts.ctx || w;
  const seg = ctx.segs[k];
  const move = ctx.day.exercises[seg.exIndex].moves[seg.moveIndex];
  const log = ctx.run.logs[k];
  const past = pastSets(store.data.sessions, ctx.run.dayId, seg);
  const target = move.log === 'reps' ? targetReps(past, log.bell) : null;
  const badge = target && log.reps >= target ? '<span class="badge beat">Beat it!</span>' : '';
  return `<div class="log" data-k="${k}">
    <div class="log-h">${esc(move.name)}${seg.side ? ` · ${sideText(seg.side)}` : ''} <small>Set ${seg.round}</small> ${badge}${target ? `<small class="tgt">target ${target}</small>` : ''}</div>
    <div class="log-row">
      ${log.bell != null ? `<div class="stepper"><button data-act="bell-" data-k="${k}" aria-label="Lighter bell">−</button><span>${log.bell}<small> kg</small></span><button data-act="bell+" data-k="${k}" aria-label="Heavier bell">+</button></div>` : '<div class="stepper body">Bodyweight</div>'}
      ${move.log === 'reps' ? `<div class="stepper reps"><button data-act="reps-" data-k="${k}" aria-label="One less rep">−</button><span>${log.reps}<small> reps</small></span><button data-act="reps+" data-k="${k}" aria-label="One more rep">+</button></div>` : ''}
    </div>
  </div>`;
}

// Change a log from a stepper button. Returns true when something changed.
export function adjustLog(logs, k, act) {
  const log = logs[k];
  if (!log) return false;
  if (act === 'reps+') log.reps += 1;
  else if (act === 'reps-') log.reps = Math.max(0, log.reps - 1);
  else if (act === 'bell+' || act === 'bell-') {
    const bells = [...new Set([...store.settings.owned, log.bell])].filter((x) => x != null).sort((a, b) => a - b);
    const at = bells.indexOf(log.bell);
    log.bell = bells[Math.max(0, Math.min(bells.length - 1, at + (act === 'bell+' ? 1 : -1)))];
  } else return false;
  return true;
}

function onClick(e) {
  const b = e.target.closest('[data-act]');
  if (!b || !w) return;
  const act = b.dataset.act;
  if (b.dataset.k != null) {
    if (adjustLog(w.run.logs, Number(b.dataset.k), act)) { save(); render(); }
    return;
  }
  if (act === 'pause') togglePause();
  else if (act === 'skip') jump(w.run.i + 1);
  else if (act === 'back') { if (elapsed() > 3) jump(w.run.i); else jump(w.run.i - 1); }
  else if (act === 'more') { w.run.extra[w.run.i] = (w.run.extra[w.run.i] || 0) + 15; layout(); save(); render(); }
  else if (act === 'end') {
    if (confirm('End the workout now? Sets you did so far are kept.')) finish(false);
  }
}

// ---- keep the screen on ----

let lock = null;
async function wakeLock(on) {
  try {
    if (on && 'wakeLock' in navigator && !lock) {
      lock = await navigator.wakeLock.request('screen');
      lock.addEventListener('release', () => { lock = null; });
    } else if (!on && lock) { await lock.release(); lock = null; }
  } catch { lock = null; }
}

function onVisible() {
  if (document.visibilityState === 'visible' && w) { wakeLock(true); tick(); }
}
