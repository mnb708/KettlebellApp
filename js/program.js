// The 6-week program. Everything is done for time: each exercise is a number of rounds,
// and each round runs its moves back to back (one-arm moves do left, then right).
//
// A value written as a string (like 'mainRounds') is looked up in PROGRESSION for the
// current week, so the weekly numbers live in one table.
//
// Exercise fields:
//   rounds, work     rounds and seconds of work per move (or side)
//   rest             seconds of rest after each round
//   between          seconds of rest between moves inside a round (supersets, circuits)
//   switch           seconds to swap sides on a one-arm move
// Move fields:
//   bell             'L' | 'M' | 'H' | 'body', or a PROGRESSION key
//   perSide          do left, then right
//   alternate        one side per round (left, right, left...)
//   log              'reps' (bell + reps), 'bell' (bell only) or 'none'
//   upAt             reps in one work period on every set that earns a heavier bell
//   work             seconds of work for this move, when it differs from the exercise
//   compare          for the week 6 tests: { day, ex, move } to compare against week 1

export const WEEKS = 6;

export const PROGRESSION = {
  mainRounds:     [3, 3, 4, 4, 4, 2],
  mainWork:       [40, 40, 40, 40, 45, 40],
  heavyWork:      [45, 45, 45, 45, 50, 45],
  accRounds:      [3, 3, 3, 3, 3, 2],
  accWork:        [40, 40, 40, 40, 45, 40],
  finisherRounds: [2, 3, 3, 3, 3, 2],
  swingRounds:    [6, 7, 8, 9, 10, 5],
  tguRounds:      [3, 3, 4, 3, 4, 2],
  tguBell:        ['L', 'L', 'L', 'M', 'M', 'L'],
  complexRounds:  [3, 3, 4, 4, 5, 2],
  circuitRounds:  [3, 3, 4, 4, 4, 2],
  circuitWork:    [30, 30, 30, 30, 35, 30],
  carryRounds:    [2, 2, 3, 3, 3, 2],
  carryWork:      [30, 30, 30, 40, 40, 30],
};

export const WEEK_NOTES = [
  'Base week: learn the times and set your baselines.',
  'One more round on finishers and swings.',
  'Main lifts go to 4 rounds.',
  'Get-ups move up to the M bell. Try a heavier bell where the app suggests it.',
  'Peak week: 5 more seconds of work on main lifts and supersets.',
  'Deload: about half the work. Day 6 is test day.',
];

export const WARMUP = [
  { name: 'Halos, both directions', bell: 'L' },
  { name: 'Goblet squat with pause and pry', bell: 'M' },
  { name: 'Hip hinge drill', bell: 'body' },
  { name: 'Glute bridges', bell: 'body' },
  { name: 'Two-hand swings', bell: 'M' },
];
export const WARMUP_WORK = 40;
export const WARMUP_REST = 10;
export const PREP = 20;

const sides = { rest: 40, switch: 5 };
const superset = { between: 20, rest: 20, switch: 5 };

export const DAYS = [
  {
    id: '1', title: 'Upper A', focus: 'Push',
    exercises: [
      { id: 'oh_press', name: 'Single-arm overhead press', rounds: 'mainRounds', work: 'mainWork', ...sides,
        cue: 'Squeeze the glutes, punch to lockout, bicep by the ear.',
        moves: [{ id: 'oh_press', name: 'Overhead press', bell: 'M', perSide: true, log: 'reps', upAt: 10 }] },
      { id: 'floor_press', name: 'Floor press', rounds: 'mainRounds', work: 'mainWork', ...sides,
        cue: 'Elbow at 45°, pause on the floor, press straight up.',
        moves: [{ id: 'floor_press', name: 'Floor press', bell: 'M', perSide: true, log: 'reps', upAt: 14 }] },
      { id: 'd1_superset', name: 'Superset: row + push-ups', rounds: 'accRounds', work: 'accWork', ...superset,
        cue: 'Row to the hip. Push-ups: stop 2 reps short of failure.',
        moves: [
          { id: 'row', name: 'One-arm row', bell: 'H', perSide: true, log: 'reps', upAt: 14 },
          { id: 'pushups', name: 'Push-ups', bell: 'body', log: 'reps' },
        ] },
      { id: 'd1_finisher', name: 'Finisher: curls + triceps', rounds: 'finisherRounds', work: 40, between: 20, rest: 20,
        cue: 'Slow on the way down.',
        moves: [
          { id: 'curls', name: 'Curls', bell: 'L', log: 'reps', upAt: 18 },
          { id: 'triceps', name: 'Lying triceps extensions', bell: 'L', log: 'reps', upAt: 18 },
        ] },
    ],
  },
  {
    id: '2', title: 'Lower A', focus: 'Squat',
    exercises: [
      { id: 'goblet', name: 'Goblet squat', rounds: 'mainRounds', work: 'heavyWork', rest: 45,
        cue: 'Elbows inside the knees, chest tall, full depth.',
        moves: [{ id: 'goblet', name: 'Goblet squat', bell: 'H', log: 'reps', upAt: 15 }] },
      { id: 'rev_lunge', name: 'Reverse lunge', rounds: 'mainRounds', work: 'mainWork', ...sides,
        cue: 'Step back softly, front shin vertical.',
        moves: [{ id: 'rev_lunge', name: 'Reverse lunge', bell: 'M', perSide: true, log: 'reps', upAt: 12 }] },
      { id: 'd2_superset', name: 'Superset: single-leg RDL + calf raise', rounds: 'accRounds', work: 'accWork', ...superset,
        cue: 'Hips square on the RDL. Full stretch and pause on calf raises.',
        moves: [
          { id: 'sl_rdl', name: 'Single-leg RDL', bell: 'M', perSide: true, log: 'reps', upAt: 12 },
          { id: 'calf', name: 'Single-leg calf raise', bell: 'M', perSide: true, log: 'reps', upAt: 22 },
        ] },
      { id: 'swings2', name: 'Finisher: two-hand swings', rounds: 'swingRounds', work: 30, rest: 30,
        cue: 'Snap the hips, float the bell, crisp reps only.',
        moves: [{ id: 'swings', name: 'Two-hand swings', bell: 'H', log: 'reps', upAt: 20 }] },
    ],
  },
  {
    id: '3', title: 'Conditioning', focus: 'Get-ups + complex',
    exercises: [
      { id: 'tgu', name: 'Turkish get-up', rounds: 'tguRounds', work: 90, switch: 10, rest: 30,
        cue: 'Eyes on the bell, one slow get-up per side.',
        moves: [{ id: 'tgu', name: 'Turkish get-up', bell: 'tguBell', perSide: true, log: 'bell' }] },
      { id: 'complex', name: 'Complex (no set-down)', rounds: 'complexRounds', work: 60, switch: 10, rest: 60,
        cue: '5 swings, 5 cleans, 5 presses, 5 front squats, 5 reverse lunges.',
        moves: [{ id: 'complex', name: 'Complex: swing, clean, press, squat, lunge ×5', bell: 'M', perSide: true, log: 'bell' }] },
      { id: 'carry3', name: 'Farmer carry', rounds: 'carryRounds', work: 'carryWork', rest: 30,
        cue: 'A bell in each hand, tall posture, short quick steps.',
        moves: [{ id: 'carry', name: 'Farmer carry', bell: 'H', log: 'bell' }] },
      { id: 'dead_bugs', name: 'Dead bugs', rounds: 2, work: 40, rest: 20,
        cue: 'Low back pressed to the floor, slow alternating reps.',
        moves: [{ id: 'dead_bugs', name: 'Dead bugs', bell: 'body', log: 'reps' }] },
    ],
  },
  {
    id: '4', title: 'Upper B', focus: 'Pull',
    exercises: [
      { id: 'clean_press', name: 'Clean & press', rounds: 'mainRounds', work: 'mainWork', ...sides,
        cue: 'Clean softly to the rack, then press. Every rep from the bottom.',
        moves: [{ id: 'clean_press', name: 'Clean & press', bell: 'M', perSide: true, log: 'reps', upAt: 9 }] },
      { id: 'row4', name: 'One-arm row', rounds: 'mainRounds', work: 'mainWork', ...sides,
        cue: 'Flat back, pull to the hip, pause at the top.',
        moves: [{ id: 'row', name: 'One-arm row', bell: 'H', perSide: true, log: 'reps', upAt: 14 }] },
      { id: 'd4_superset', name: 'Superset: rear-delt fly + push-ups', rounds: 'accRounds', work: 'accWork', ...superset,
        cue: 'Light bells, squeeze the shoulder blades. Feet up for push-ups.',
        moves: [
          { id: 'rear_fly', name: 'Bent-over rear-delt fly', bell: 'L', log: 'reps', upAt: 16 },
          { id: 'fe_pushups', name: 'Feet-elevated push-ups', bell: 'body', log: 'reps' },
        ] },
      { id: 'd4_finisher', name: 'Finisher: high pulls + hammer curls', rounds: 'finisherRounds', work: 40, between: 20, rest: 20, switch: 5,
        cue: 'High pull: hips drive, elbow high and back.',
        moves: [
          { id: 'high_pull', name: 'High pulls', bell: 'M', perSide: true, log: 'reps', upAt: 15 },
          { id: 'hammer', name: 'Hammer curls', bell: 'L', log: 'reps', upAt: 18 },
        ] },
    ],
  },
  {
    id: '5', title: 'Lower B', focus: 'Hinge',
    exercises: [
      { id: 'rdl', name: 'Two-hand Romanian deadlift', rounds: 'mainRounds', work: 'heavyWork', rest: 45,
        cue: 'Push the hips back, soft knees, flat back.',
        moves: [{ id: 'rdl', name: 'Romanian deadlift', bell: 'H', log: 'reps', upAt: 16 }] },
      { id: 'bss', name: 'Bulgarian split squat', rounds: 'mainRounds', work: 'mainWork', ...sides,
        cue: 'Back foot on a bench, drop straight down.',
        moves: [{ id: 'bss', name: 'Bulgarian split squat', bell: 'M', perSide: true, log: 'reps', upAt: 12 }] },
      { id: 'd5_superset', name: 'Superset: hip thrust + side plank', rounds: 'accRounds', work: 'accWork', ...superset,
        cue: 'Pause at the top of each thrust. Side plank: straight line.',
        moves: [
          { id: 'hip_thrust', name: 'Hip thrust', bell: 'H', log: 'reps', upAt: 18 },
          { id: 'side_plank', name: 'Side plank', bell: 'body', perSide: true, log: 'none', work: 25 },
        ] },
      { id: 'swings5', name: 'Finisher: one-arm swings', rounds: 'swingRounds', work: 30, rest: 30,
        cue: 'Switch arms every round.',
        moves: [{ id: 'swings1', name: 'One-arm swings', bell: 'M', alternate: true, log: 'reps', upAt: 18 }] },
    ],
  },
  {
    id: '6', title: 'Full body', focus: 'Circuit',
    exercises: [
      { id: 'tgu6', name: 'Turkish get-up warm-up', rounds: 1, work: 90, switch: 10, rest: 0,
        cue: 'One smooth get-up each side.',
        moves: [{ id: 'tgu', name: 'Turkish get-up', bell: 'L', perSide: true, log: 'bell' }] },
      { id: 'push_press', name: 'Push press', rounds: 3, work: 'mainWork', rest: 45, switch: 5,
        cue: 'Dip and drive with the legs, lock out overhead.',
        moves: [{ id: 'push_press', name: 'Push press', bell: 'M', perSide: true, log: 'reps', upAt: 12 }] },
      { id: 'circuit6', name: 'Circuit', rounds: 'circuitRounds', work: 'circuitWork', between: 15, rest: 60, switch: 5,
        cue: 'Keep moving, one bell for everything.',
        moves: [
          { id: 'goblet', name: 'Goblet squat', bell: 'M', log: 'reps', upAt: 16 },
          { id: 'pushups', name: 'Push-ups', bell: 'body', log: 'reps' },
          { id: 'row', name: 'One-arm row', bell: 'M', perSide: true, log: 'reps', upAt: 14 },
          { id: 'swings', name: 'Two-hand swings', bell: 'M', log: 'reps', upAt: 22 },
        ] },
      { id: 'carry6', name: 'Farmer carry', rounds: 'carryRounds', work: 'carryWork', rest: 30,
        cue: 'A bell in each hand, tall posture.',
        moves: [{ id: 'carry', name: 'Farmer carry', bell: 'H', log: 'bell' }] },
    ],
  },
];

// Week 6, Day 6: the tests, timed exactly like week 1 so the numbers compare directly.
export const TEST_DAY = {
  id: '6', title: 'Test day', focus: 'Compare with week 1', test: true,
  exercises: [
    { id: 'test_press', name: 'Test: max strict presses', rounds: 1, work: 40, switch: 60, rest: 0,
      cue: 'Strict presses only, as many good reps as you can.',
      moves: [{ id: 'oh_press', name: 'Strict press, max reps', bell: 'M', perSide: true, log: 'reps',
        compare: { day: '1', ex: 'oh_press', move: 'oh_press' } }] },
    { id: 'test_goblet', name: 'Test: max goblet squats', rounds: 1, work: 45, rest: 0,
      cue: 'Full depth on every rep.',
      moves: [{ id: 'goblet', name: 'Goblet squat, max reps', bell: 'H', log: 'reps',
        compare: { day: '2', ex: 'goblet', move: 'goblet' } }] },
    { id: 'test_swings', name: 'Test: 10 rounds of two-hand swings', rounds: 10, work: 30, rest: 30,
      cue: 'Crisp reps only. Count them every round.',
      moves: [{ id: 'swings', name: 'Two-hand swings', bell: 'H', log: 'reps',
        compare: { day: '2', ex: 'swings2', move: 'swings' } }] },
  ],
};

export function dayFor(dayId, week) {
  if (week === WEEKS && dayId === TEST_DAY.id) return TEST_DAY;
  return DAYS.find((d) => d.id === dayId);
}

// Look up a weekly value: a number stays as it is, a key reads this week's entry.
export function val(x, week) {
  return typeof x === 'string' && PROGRESSION[x] ? PROGRESSION[x][week - 1] : x;
}
