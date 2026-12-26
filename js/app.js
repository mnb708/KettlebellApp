// Screens: Home, Day preview, Workout, Summary, History, Settings.
import { store } from './store.js';
import { DAYS, WEEKS, WEEK_NOTES, dayFor, val } from './program.js';
import { buildSegments, totalSeconds, describe, formatTime, bellCode } from './plan.js';
import { pastSets, targetReps, bellSuggestion, weekOneBest, streak } from './history.js';
import { startWorkout, stopWorkout, logCard, adjustLog } from './workout.js';
import { esc, kgText, sideText, niceDate } from './ui.js';

const app = document.getElementById('app');
let screen = null;

function show(name, ...args) {
  stopWorkout();
  app.onclick = null;
  app.onchange = null;
  screen = name;
  SCREENS[name](...args);
  window.scrollTo(0, 0);
}

function on(handlers) {
  app.onclick = (e) => {
    const b = e.target.closest('[data-go]');
    if (b && handlers[b.dataset.go]) handlers[b.dataset.go](b.dataset, e);
  };
}

const minutes = (day, week) => Math.round(totalSeconds(buildSegments(day, week)) / 60);

// ---- Home ----

function home() {
  const d = store.data;
  const week = d.week;
  const next = store.nextDay();
  const done = store.doneThisWeek();
  const nextDay = dayFor(next, week);
  const run = store.run;
  const recent = d.sessions.slice(-3).reverse();
  const allDone = week === WEEKS && done.length >= DAYS.length;

  app.innerHTML = `
    <div class="page">
      <header class="top">
        <h1>🏋️ Kettlebell</h1>
        <nav><button data-go="history">History</button><button data-go="settings">Settings</button></nav>
      </header>

      ${run ? `<div class="card resume">
        <div><b>Workout in progress</b><br><span class="muted">Week ${run.week}, Day ${run.dayId}: ${esc(dayFor(run.dayId, run.week).title)}</span></div>
        <div class="row"><button data-go="resume" class="primary">Resume</button><button data-go="discard">Discard</button></div>
      </div>` : ''}

      <section class="card hero">
        <div class="week">Week ${week} of ${WEEKS}</div>
        <p class="muted">${esc(WEEK_NOTES[week - 1])}</p>
        ${allDone ? `<h2>Program complete! 🎉</h2><button class="primary huge" data-go="newblock">Start a new 6-week block</button>` : `
        <h2>Day ${next}: ${esc(nextDay.title)} <small>${esc(nextDay.focus)}</small></h2>
        <p class="muted">About ${minutes(nextDay, week)} minutes with the warm-up</p>
        <button class="primary huge" data-go="preview" data-day="${next}">Start workout</button>`}
      </section>

      <section class="days">
        ${DAYS.map((day) => {
          const dd = dayFor(day.id, week);
          const isDone = done.includes(day.id);
          return `<button class="day${isDone ? ' done' : ''}${day.id === next ? ' next' : ''}" data-go="preview" data-day="${day.id}">
            <b>Day ${day.id}</b><span>${esc(dd.title)}</span><small>${isDone ? '✓ Done' : `${minutes(dd, week)} min`}</small>
          </button>`;
        }).join('')}
      </section>

      <section class="card stats">
        <div><b>${streak(d.sessions)}</b><span>day streak<br><small>(Sundays off)</small></span></div>
        <div><b>${done.length}/${DAYS.length}</b><span>this week</span></div>
        <div><b>${d.sessions.length}</b><span>workouts</span></div>
      </section>

      ${recent.length ? `<section class="card"><h3>Recent</h3>${recent.map(sessionRow).join('')}</section>` : ''}

      <p class="tip">📺 <b>On the TV:</b> open Control Center, tap Screen Mirroring and pick your Apple TV. Turn the iPad sideways for the big-screen layout.</p>
    </div>`;

  on({
    preview: (ds) => show('preview', ds.day),
    history: () => show('history'),
    settings: () => show('settings'),
    resume: () => show('workout', run.dayId, run.week, run),
    discard: () => { if (confirm('Discard the workout in progress?')) { store.clearRun(); home(); } },
    newblock: () => { store.newBlock(); home(); },
    session: (ds) => show('session', ds.id),
  });
}

function sessionRow(s) {
  const reps = s.sets.reduce((t, x) => t + (x.reps || 0), 0);
  return `<button class="srow" data-go="session" data-id="${esc(s.id)}">
    <span>${niceDate(s.date)}</span><b>Wk ${s.week} · Day ${s.day}: ${esc(s.title)}</b>
    <span class="muted">${s.minutes} min · ${reps} reps${s.completed ? '' : ' · ended early'}${s.formSlipped ? ' · form slipped' : ''}</span>
  </button>`;
}

// ---- Day preview with past weeks ----

function preview(dayId) {
  const week = store.data.week;
  const day = dayFor(dayId, week);
  const sessions = store.data.sessions;

  app.innerHTML = `
    <div class="page">
      <header class="top"><button data-go="home">‹ Home</button><span class="muted">Week ${week}</span></header>
      <h1>Day ${dayId}: ${esc(day.title)} <small>${esc(day.focus)}</small></h1>
      <p class="muted">About ${minutes(day, week)} minutes · warm-up first (5 moves, 40 s each). Tap an exercise to see past weeks.</p>
      ${day.exercises.map((ex) => {
        const sugg = ex.moves.map((m) => bellSuggestion(sessions, dayId, ex.id, m, store.settings.owned)).filter(Boolean);
        return `<details class="card ex">
          <summary>
            <div><b>${esc(ex.name)}</b><span class="muted">${esc(describe(ex, week))}</span></div>
            <span class="bells">${ex.moves.map((m) => bellLabel(bellCode(m, week))).join(' / ')}</span>
          </summary>
          ${sugg.map((s) => `<div class="badge up">⬆ Try ${kgText(s.to)} (you hit ${s.reps}+ on every set at ${kgText(s.from)})</div>`).join('')}
          <p class="cue">${esc(ex.cue || '')}</p>
          ${ex.moves.map((m) => pastTable(day, ex, m, week)).join('')}
        </details>`;
      }).join('')}
      <button class="primary huge sticky" data-go="start">Start workout</button>
    </div>`;

  on({ home: () => show('home'), start: () => show('workout', dayId, week) });
}

function bellLabel(code) {
  return code === 'body' ? 'Body' : `${code} · ${kgText(store.kg(code))}`;
}

// Rows = round (and side), columns = the last 3 sessions of this day, then today's target.
function pastTable(day, ex, move, week) {
  if (move.log === 'none') return '';
  const sessions = store.data.sessions;
  if (move.compare) {
    const best = weekOneBest(sessions, move.compare);
    return `<p class="muted">${esc(move.name)}: ${best ? `week 1 best was <b>${best.reps}</b> @ ${kgText(best.bell)} (average ${best.avg.toFixed(1)} per set).` : 'no week 1 result to compare with.'}</p>`;
  }
  const rounds = val(ex.rounds, week);
  const sides = move.perSide ? ['L', 'R'] : [null];
  const rows = [];
  for (let r = 1; r <= rounds; r++) {
    const side = move.alternate ? (r % 2 ? 'L' : 'R') : null;
    for (const s of move.alternate ? [side] : sides) rows.push({ ex: ex.id, move: move.id, round: r, side: s });
  }
  const cols = pastSets(sessions, day.id, rows[0]);
  if (!cols.length) return `<p class="muted">${esc(move.name)}: no history yet. Today sets your baseline.</p>`;
  const cell = (set) => (set ? (move.log === 'reps' ? `${set.reps}<small>${set.bell != null ? ` @${set.bell}` : ''}</small>` : kgText(set.bell)) : '–');
  return `<table class="past">
    <caption>${esc(move.name)}</caption>
    <thead><tr><th>Set</th>${cols.map((c) => `<th>Wk ${c.week}</th>`).join('')}${move.log === 'reps' ? '<th>Target</th>' : ''}</tr></thead>
    <tbody>${rows.map((q) => {
      const past = pastSets(sessions, day.id, q);
      const lastBell = past.map((p) => p.set?.bell).filter((b) => b !== undefined).at(-1);
      const t = move.log === 'reps' ? targetReps(past, lastBell ?? null) : null;
      return `<tr><td>${q.round}${q.side ? ` ${q.side}` : ''}</td>${past.map((p) => `<td>${cell(p.set)}</td>`).join('')}${move.log === 'reps' ? `<td class="tgt">${t ?? '–'}</td>` : ''}</tr>`;
    }).join('')}</tbody>
  </table>`;
}

// ---- Workout ----

function workout(dayId, week, resume) {
  app.innerHTML = '';
  startWorkout(app, dayId, week, (session) => show('summary', session), resume);
}

// ---- Summary: check the numbers, then save ----

function summary(session) {
  // Rebuild the timeline so the same log cards can be used to fix numbers.
  const day = dayFor(session.day, session.week);
  const segs = buildSegments(day, session.week);
  const logs = {};
  const keys = [];
  segs.forEach((seg, i) => {
    if (seg.kind !== 'work') return;
    const set = session.sets.find((x) => x.ex === seg.ex && x.move === seg.move && x.round === seg.round && (x.side || null) === (seg.side || null));
    if (set) { logs[i] = { bell: set.bell, reps: set.reps ?? 0 }; keys.push(i); }
  });
  const ctx = { segs, day, run: { dayId: session.day, week: session.week, logs } };

  const render = () => {
    const tests = day.test ? day.exercises.map((ex) => {
      const m = ex.moves[0];
      const best = weekOneBest(store.data.sessions, m.compare);
      const mine = keys.filter((k) => segs[k].ex === ex.id).map((k) => logs[k].reps);
      if (!mine.length) return '';
      const top = Math.max(...mine);
      const avg = mine.reduce((a, b) => a + b, 0) / mine.length;
      return `<li><b>${esc(ex.name)}</b>: best ${top}${mine.length > 1 ? `, average ${avg.toFixed(1)}` : ''}${best ? ` · week 1: ${best.reps}${mine.length > 1 ? `, average ${best.avg.toFixed(1)}` : ''} ${top > best.reps ? '🎉' : ''}` : ''}</li>`;
    }).join('') : '';
    let lastEx = null;
    app.innerHTML = `
      <div class="page">
        <h1>${session.completed ? 'Workout complete! 💪' : 'Workout ended'}</h1>
        <p class="muted">Week ${session.week}, Day ${session.day}: ${esc(session.title)} · ${session.minutes} min. Check your numbers, then save.</p>
        ${tests ? `<section class="card"><h3>Test results vs week 1</h3><ul>${tests}</ul></section>` : ''}
        ${keys.length ? keys.map((k) => {
          const head = segs[k].ex !== lastEx ? `<h3>${esc(day.exercises[segs[k].exIndex].name)}</h3>` : '';
          lastEx = segs[k].ex;
          return head + logCard(k, { ctx });
        }).join('') : '<p class="muted">No sets were logged.</p>'}
        <section class="card">
          <label class="check"><input type="checkbox" id="slipped"${session.formSlipped ? ' checked' : ''}> Form slipped (consider repeating this week)</label>
          <label class="note">Note<textarea id="note" rows="2" placeholder="How did it feel?">${esc(session.note)}</textarea></label>
        </section>
        <div class="row end">
          <button data-go="discard">Don't save</button>
          <button class="primary huge" data-go="save">Save workout</button>
        </div>
      </div>`;
  };
  render();

  app.onclick = (e) => {
    const b = e.target.closest('[data-act],[data-go]');
    if (!b) return;
    if (b.dataset.k != null) {
      const y = window.scrollY;
      if (adjustLog(logs, Number(b.dataset.k), b.dataset.act)) { session.formSlipped = app.querySelector('#slipped').checked; session.note = app.querySelector('#note').value; render(); window.scrollTo(0, y); }
      return;
    }
    if (b.dataset.go === 'save') {
      session.sets.forEach((set) => {
        const k = keys.find((i) => segs[i].ex === set.ex && segs[i].move === set.move && segs[i].round === set.round && (segs[i].side || null) === (set.side || null));
        if (k != null) { set.bell = logs[k].bell; if (set.reps != null) set.reps = logs[k].reps; }
      });
      session.formSlipped = app.querySelector('#slipped').checked;
      session.note = app.querySelector('#note').value.trim();
      const weekBefore = store.data.week;
      store.addSession(session);
      if (session.formSlipped && confirm('Form slipped. Repeat this week instead of moving on?')) {
        store.setWeek(session.week);
        store.repeatWeek();
      } else if (store.data.week !== weekBefore) {
        alert(`Week ${weekBefore} done! On to week ${store.data.week}.`);
      }
      show('home');
    } else if (b.dataset.go === 'discard') {
      if (confirm('Throw away this workout?')) show('home');
    }
  };
}

// ---- History ----

function history() {
  const sessions = store.data.sessions.slice().reverse();
  app.innerHTML = `
    <div class="page">
      <header class="top"><button data-go="home">‹ Home</button><button data-go="csv">Export CSV</button></header>
      <h1>History</h1>
      ${sessions.length ? `<section class="card">${sessions.map(sessionRow).join('')}</section>` : '<p class="muted">No workouts yet.</p>'}
    </div>`;
  on({ home: () => show('home'), session: (ds) => show('session', ds.id), csv: exportCsv });
}

function session(id) {
  const s = store.data.sessions.find((x) => x.id === id);
  const day = dayFor(s.day, s.week);
  const name = (exId, moveId) => day.exercises.find((e) => e.id === exId)?.moves.find((m) => m.id === moveId)?.name || moveId;
  app.innerHTML = `
    <div class="page">
      <header class="top"><button data-go="back">‹ History</button><button data-go="delete" class="danger">Delete</button></header>
      <h1>${niceDate(s.date)}</h1>
      <p class="muted">Week ${s.week}, Day ${s.day}: ${esc(s.title)} · ${s.minutes} min${s.formSlipped ? ' · form slipped' : ''}</p>
      ${s.note ? `<p class="cue">${esc(s.note)}</p>` : ''}
      <table class="past wide"><thead><tr><th>Move</th><th>Set</th><th>Bell</th><th>Reps</th></tr></thead>
        <tbody>${s.sets.map((x) => `<tr><td>${esc(name(x.ex, x.move))}</td><td>${x.round}${x.side ? ` ${sideText(x.side)}` : ''}</td><td>${kgText(x.bell)}</td><td>${x.reps ?? '–'}</td></tr>`).join('')}</tbody>
      </table>
    </div>`;
  on({
    back: () => show('history'),
    delete: () => {
      if (!confirm('Delete this workout? This cannot be undone.')) return;
      store.data.sessions = store.data.sessions.filter((x) => x.id !== id);
      store.save();
      show('history');
    },
  });
}

function exportCsv() {
  const rows = [['date', 'week', 'day', 'exercise', 'move', 'set', 'side', 'bell_kg', 'reps', 'form_slipped']];
  for (const s of store.data.sessions) {
    for (const x of s.sets) rows.push([s.date, s.week, s.day, x.ex, x.move, x.round, x.side || '', x.bell ?? '', x.reps ?? '', s.formSlipped ? 'yes' : '']);
  }
  const csv = rows.map((r) => r.map((c) => (/[",\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : c)).join(',')).join('\n');
  const file = new File([csv], 'kettlebell-history.csv', { type: 'text/csv' });
  if (navigator.canShare?.({ files: [file] })) {
    navigator.share({ files: [file], title: 'Kettlebell history' }).catch(() => {});
  } else {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
}

// ---- Settings ----

const ALL_BELLS = [4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 28, 32, 36, 40, 48];

function settings() {
  const st = store.settings;
  const week = store.data.week;
  const owned = st.owned.slice().sort((a, b) => a - b);
  app.innerHTML = `
    <div class="page">
      <header class="top"><button data-go="home">‹ Home</button></header>
      <h1>Settings</h1>

      <section class="card">
        <h3>My bells</h3>
        <p class="muted">Tap the weights you own. The bell buttons during a workout step through these.</p>
        <div class="chips">${ALL_BELLS.map((kg) => `<button class="chip${owned.includes(kg) ? ' on' : ''}" data-go="own" data-kg="${kg}">${kg}</button>`).join('')}</div>
        <h3>Light, medium, heavy</h3>
        <p class="muted">The program says L, M or H. Pick which bell each one means.</p>
        ${['L', 'M', 'H'].map((c) => `<label class="pick">${{ L: 'Light', M: 'Medium', H: 'Heavy' }[c]}
          <select data-code="${c}">${owned.map((kg) => `<option value="${kg}"${st.bells[c] === kg ? ' selected' : ''}>${kg} kg</option>`).join('')}</select></label>`).join('')}
      </section>

      <section class="card">
        <h3>Sound</h3>
        <label class="check"><input type="checkbox" data-set="sound"${st.sound ? ' checked' : ''}> Beeps (10 seconds left, 3-2-1, start and stop)</label>
        <label class="check"><input type="checkbox" data-set="voice"${st.voice ? ' checked' : ''}> Spoken cues ("Get ready, goblet squat…")</label>
        <p class="muted">On iPhone, sounds follow the silent switch. Music keeps playing underneath.</p>
      </section>

      <section class="card">
        <h3>Week</h3>
        <p>Current week: <b>${week}</b> of ${WEEKS} · days done: ${store.doneThisWeek().join(', ') || 'none'}</p>
        <div class="row">
          <button data-go="weekdown"${week <= 1 ? ' disabled' : ''}>‹ Previous week</button>
          <button data-go="weekup"${week >= WEEKS ? ' disabled' : ''}>Next week ›</button>
          <button data-go="repeat">Repeat this week</button>
        </div>
      </section>

      <section class="card">
        <h3>Data</h3>
        <p class="muted">Everything is saved on this device only.</p>
        <button data-go="reset" class="danger">Erase all workouts and settings</button>
      </section>
    </div>`;

  on({
    home: () => show('home'),
    own: (ds) => {
      const kg = Number(ds.kg);
      const set = new Set(st.owned);
      if (set.has(kg)) { if (set.size > 1) set.delete(kg); } else set.add(kg);
      const list = [...set].sort((a, b) => a - b);
      // Keep L/M/H pointing at a bell that's still owned.
      const bells = { ...st.bells };
      for (const c of ['L', 'M', 'H']) if (!list.includes(bells[c])) bells[c] = list.reduce((a, b) => (Math.abs(b - bells[c]) < Math.abs(a - bells[c]) ? b : a));
      store.setSettings({ owned: list, bells });
      settings();
    },
    weekdown: () => { store.setWeek(week - 1); settings(); },
    weekup: () => { store.setWeek(week + 1); settings(); },
    repeat: () => { if (confirm(`Clear the finished days of week ${week} and do it again?`)) { store.repeatWeek(); settings(); } },
    reset: () => { if (confirm('Erase all workouts and settings? This cannot be undone.')) { store.resetAll(); show('home'); } },
  });
  app.onchange = (e) => {
    const t = e.target;
    if (t.dataset.code) store.setSettings({ bells: { ...st.bells, [t.dataset.code]: Number(t.value) } });
    if (t.dataset.set) store.setSettings({ [t.dataset.set]: t.checked });
  };
}

const SCREENS = { home, preview, workout, summary, history, session, settings };

show('home');

if ('serviceWorker' in navigator && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') {
  navigator.serviceWorker.register('sw.js');
}
