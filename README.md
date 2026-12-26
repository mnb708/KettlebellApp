# Kettlebell

A web app for a 6-week kettlebell program, built for iPad and iPhone (add it to the Home Screen). Everything is done for time, and every set's bell and reps are logged so each set has a target to beat.

## What's in it

- **Home:** current week, the next day to do, all six days with ✓ for finished ones, streak (Sundays don't break it), recent workouts
- **Day preview:** each exercise's format (e.g. "3 rounds · 40 s each side · 40 s rest"), its bell, and a tap-open table of the last 3 sessions of that day per set, with today's target
- **Workout:**
  - Progress bar across the top, one block per exercise, with time left and %
  - Big clock coloured by phase: orange work, green rest, blue get ready, yellow switch sides
  - Beeps: 10 seconds left on work, 3-2-1 on everything, a start and a stop sound. Optional spoken cues ("Get ready. Goblet squat. Grab 20 kilos.")
  - During work: the same set from the last 3 weeks and the target (best reps at this bell + 1)
  - During rest: log cards for what you just did (bell and reps), pre-filled with last time's numbers
  - Pause (tap the clock), back, skip, +15 s on rests, end early
  - Keeps the screen awake, and resumes after a reload or a closed app (paused)
- **Summary:** fix any numbers, tick "form slipped" (offers to repeat the week), add a note, save
- **Bell suggestions:** when every set of a move reached its `upAt` reps last time, it suggests the next bell you own
- **Week 6, Day 6:** test day, compared with week 1
- **History:** every workout and its sets, CSV export through the share sheet
- **Settings:** bells you own, which ones are L/M/H, sound, voice, week override, repeat this week

## The program

All in `js/program.js`. Weekly numbers live in the `PROGRESSION` table; each exercise sets its rounds, work, rest, between (supersets) and switch (sides) times. To change a time, edit it there.

| Type | Work / rest |
|---|---|
| Main lifts, one side | 40 s left → 40 s right → 40 s rest |
| Main lifts, two hands | 45 s on / 45 s off |
| Supersets and finishers | 40 s per move, 20 s between |
| Swings | 30 s on / 30 s off |
| Complex | 60 s per arm, 60 s rest |
| Get-ups | 90 s per side |
| Carries, core | 30–40 s |

Weeks: 2 adds a round to finishers and swings, 3 goes to 4 rounds on main lifts, 4 moves get-ups to M, 5 adds 5 s of work, 6 is a deload with tests on Day 6. Days run 27–40 minutes including the warm-up (5 moves × 40 s).

## On the TV

Control Center → Screen Mirroring → pick the Apple TV. Turn the iPad sideways: the clock goes on the left and targets/logging on the right. Beeps play through the TV.

## Running it on a Mac

```bash
cd KettlebellApp && python3 -m http.server 8000
```

Then open http://localhost:8000.

## Tests

```bash
/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc -m tests/run.mjs
```

Checks every day of every week builds and fits 25–41 minutes, sides and alternating arms, targets, prefill, bell suggestions, week 1 comparisons and the streak.

## Publishing

Netlify runs `make-publish.sh` on every push (see `netlify.toml`), which copies the app files into `publish/` and stamps a new offline-cache version into `sw.js`.

## Data

Saved on the device only (localStorage). Clearing Safari's website data erases it, so export a CSV from History now and then.
