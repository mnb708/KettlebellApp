// Beeps (Web Audio) and spoken cues (speech synthesis).
// iOS only allows sound after a tap, so unlock() runs from the Start button.
import { store } from './store.js';

let ctx = null;

export function unlock() {
  // Mix with music or podcasts instead of stopping them (Safari 16.4+).
  try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch { /* older Safari */ }
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state !== 'running') ctx.resume();
  // A silent utterance from a tap lets later announcements play on iOS.
  if (store.settings.voice && 'speechSynthesis' in window) {
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0;
    speechSynthesis.speak(u);
  }
}

function tone(freq, start, length, volume = 0.5) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'square';
  osc.frequency.value = freq;
  const t = ctx.currentTime + start;
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + length + 0.05);
}

const SOUNDS = {
  warn: () => { tone(880, 0, 0.15); tone(880, 0.22, 0.15); },   // 10 seconds left
  tick: () => tone(660, 0, 0.12, 0.4),                          // 3, 2, 1
  go: () => tone(1320, 0, 0.6),                                 // work starts
  rest: () => { tone(990, 0, 0.18); tone(660, 0.2, 0.35); },    // work ends
  done: () => { tone(660, 0, 0.2); tone(880, 0.22, 0.2); tone(1320, 0.44, 0.6); },
};

export function beep(name) {
  if (!store.settings.sound || !ctx) return;
  if (ctx.state !== 'running') ctx.resume();
  SOUNDS[name]?.();
}

export function say(text) {
  if (!store.settings.voice || !('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.rate = 1.05;
  speechSynthesis.speak(u);
}
