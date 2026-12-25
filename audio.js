/* ALEXIS / NOTHING ACOUSTIC ENGINE
   Zero-asset Web Audio API synthesizer for subtle tactile clicks and Glyph chimes.
   Muted by default until the user opts in via Quick Settings or Essential Space. */
'use strict';

(() => {
  const STORAGE_KEY = 'nothing-audio';
  let masterVolume = 1.0; // Adjustable multiplier (0.0 – 1.5)
  let ctx = null;
  let enabled = false;

  try {
    enabled = localStorage.getItem(STORAGE_KEY) === 'on';
  } catch {}

  function ensureContext() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone({ freq = 880, endFreq = null, duration = 0.06, type = 'triangle', gain = 0.18, delay = 0 } = {}) {
    if (!enabled) return;
    const audio = ensureContext();
    if (!audio) return;
    const now = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const amp = audio.createGain();
    const peak = Math.min(0.45, Math.max(0.001, gain * masterVolume));
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(peak, now + Math.min(0.01, duration * 0.22));
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(amp);
    amp.connect(audio.destination);
    osc.start(now);
    osc.stop(now + duration + 0.015);
  }

  function notify() {
    document.dispatchEvent(new CustomEvent('nothing:audiochange', { detail: { enabled } }));
  }

  const NothingAudio = {
    isEnabled() {
      return enabled;
    },

    setVolume(level) {
      masterVolume = Math.min(1.5, Math.max(0, Number(level) || 0));
      return masterVolume;
    },

    setEnabled(next) {
      enabled = Boolean(next);
      try {
        localStorage.setItem(STORAGE_KEY, enabled ? 'on' : 'off');
      } catch {}
      notify();
      if (enabled) this.open();
      return enabled;
    },

    toggle() {
      return this.setEnabled(!enabled);
    },

    click() {
      tone({ freq: 1240, endFreq: 760, duration: 0.038, type: 'triangle', gain: 0.18 });
    },

    open() {
      tone({ freq: 540, endFreq: 820, duration: 0.075, type: 'triangle', gain: 0.2 });
      tone({ freq: 1080, endFreq: 1260, duration: 0.085, type: 'sine', gain: 0.18, delay: 0.055 });
    },

    close() {
      tone({ freq: 720, endFreq: 380, duration: 0.075, type: 'triangle', gain: 0.18 });
    },

    pulse() {
      tone({ freq: 940, endFreq: 1360, duration: 0.065, type: 'sine', gain: 0.2 });
      tone({ freq: 1360, endFreq: 1360, duration: 0.065, type: 'triangle', gain: 0.16, delay: 0.065 });
    },

    score() {
      tone({ freq: 760, endFreq: 1020, duration: 0.06, type: 'square', gain: 0.12 });
      tone({ freq: 1200, endFreq: 1520, duration: 0.09, type: 'triangle', gain: 0.2, delay: 0.05 });
    },

    error() {
      tone({ freq: 240, endFreq: 150, duration: 0.1, type: 'sawtooth', gain: 0.14 });
      tone({ freq: 190, endFreq: 110, duration: 0.13, type: 'triangle', gain: 0.18, delay: 0.095 });
    }
  };

  window.NothingAudio = NothingAudio;
})();
