/* ALEXIS / NOTHING ARCADE — Glyph Memory & Signal Reflex
   Zero-dependency Nothing OS mini-games with AbortSignal cleanup and Audio/Glyph hooks. */
'use strict';

(() => {
  /* ============================================================
     03 / GLYPH MEMORY — 3x3 LED Sequence Game
     ============================================================ */
  window.initGlyphMemory = function initGlyphMemory(root, signal) {
    if (!root) return { stop() {} };
    const pads = Array.from(root.querySelectorAll('[data-glyph-pad]'));
    const startBtn = root.querySelector('[data-memory-action="start"]');
    const roundEl = root.querySelector('.memory-round');
    const bestEl = root.querySelector('.memory-best');
    const statusEl = root.querySelector('.memory-status');
    const STORAGE_KEY = 'alexis-glyph-memory-best';
    const PITCHES = [392, 440, 494, 523, 587, 659, 740, 784, 880];
    const options = { signal };

    let sequence = [];
    let inputIndex = 0;
    let state = 'ready'; // ready | showing | input | over
    let timers = [];
    let best = 0;
    try { best = Math.max(0, Number(localStorage.getItem(STORAGE_KEY)) || 0); } catch {}

    function clearTimers() {
      timers.forEach(id => clearTimeout(id));
      timers = [];
    }

    function later(fn, ms) {
      const id = setTimeout(() => {
        timers = timers.filter(t => t !== id);
        if (!signal?.aborted) fn();
      }, ms);
      timers.push(id);
    }

    function playPadTone(idx) {
      const audio = window.NothingAudio;
      if (!audio?.isEnabled()) return;
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const amp = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(PITCHES[idx] || 660, ctx.currentTime);
        amp.gain.setValueAtTime(0.0001, ctx.currentTime);
        amp.gain.linearRampToValueAtTime(0.16, ctx.currentTime + 0.015);
        amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.18);
        osc.connect(amp);
        amp.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.2);
        osc.onended = () => ctx.close().catch(() => {});
      } catch {}
    }

    function syncUI() {
      root.dataset.memoryState = state;
      const round = sequence.length;
      if (roundEl) roundEl.textContent = String(round).padStart(2, '0');
      if (bestEl) bestEl.textContent = String(best).padStart(2, '0');
      if (startBtn) startBtn.textContent = state === 'ready' ? 'Start sequence ↗' : 'Restart ↺';
      pads.forEach(pad => {
        pad.disabled = state !== 'input';
      });
    }

    function flashPad(idx, ms = 320, isError = false) {
      const pad = pads[idx];
      if (!pad) return;
      pad.classList.add(isError ? 'is-error' : 'is-lit');
      if (!isError) playPadTone(idx);
      later(() => {
        pad.classList.remove('is-lit', 'is-error');
      }, ms);
    }

    function playSequence() {
      clearTimers();
      state = 'showing';
      inputIndex = 0;
      statusEl.textContent = `Watch the Glyph pattern (${sequence.length})…`;
      syncUI();

      const stepMs = Math.max(300, 520 - sequence.length * 16);
      sequence.forEach((padIdx, i) => {
        later(() => flashPad(padIdx, Math.round(stepMs * 0.62)), 380 + i * stepMs);
      });

      later(() => {
        state = 'input';
        statusEl.textContent = 'Your turn. Repeat the sequence.';
        syncUI();
      }, 420 + sequence.length * stepMs);
    }

    function nextRound() {
      const nextPad = Math.floor(Math.random() * pads.length);
      sequence.push(nextPad);
      playSequence();
    }

    function startGame() {
      clearTimers();
      pads.forEach(p => p.classList.remove('is-lit', 'is-error'));
      sequence = [];
      inputIndex = 0;
      window.NothingAudio?.click();
      nextRound();
    }

    function handlePad(idx) {
      if (state !== 'input') return;
      const expected = sequence[inputIndex];
      if (idx === expected) {
        flashPad(idx, 220, false);
        inputIndex++;
        if (inputIndex === sequence.length) {
          const cleared = sequence.length;
          if (cleared > best) {
            best = cleared;
            try { localStorage.setItem(STORAGE_KEY, String(best)); } catch {}
          }
          state = 'showing';
          statusEl.textContent = `Round ${cleared} cleared! Preparing next signal…`;
          syncUI();
          window.NothingAudio?.score();
          window.GlyphMatrix?.pulse('score', `GLYPH // LVL ${String(cleared).padStart(2, '0')}`);
          later(() => nextRound(), 680);
        }
      } else {
        flashPad(idx, 420, true);
        state = 'over';
        const score = Math.max(0, sequence.length - 1);
        statusEl.textContent = `Signal mismatch! Reached round ${score}. Restart to beat ${best}.`;
        syncUI();
        window.NothingAudio?.error();
        window.GlyphMatrix?.pulse('over', `GLYPH // END ${String(score).padStart(2, '0')}`);
      }
    }

    function stop() {
      clearTimers();
      if (state === 'showing' || state === 'input') {
        state = 'ready';
        sequence = [];
        pads.forEach(p => p.classList.remove('is-lit', 'is-error'));
        statusEl.textContent = 'Ready. Watch the Glyph pads and repeat.';
        syncUI();
      }
    }

    startBtn?.addEventListener('click', startGame, options);
    pads.forEach((pad, idx) => {
      pad.addEventListener('click', () => handlePad(idx), options);
    });
    root.addEventListener('keydown', event => {
      if (state !== 'input') return;
      const num = Number(event.key);
      if (num >= 1 && num <= 9) {
        event.preventDefault();
        handlePad(num - 1);
      }
    }, options);

    root.closest('.app-window')?.addEventListener('portfolio:visibility', event => {
      if (!event.detail.active) stop();
    }, options);
    signal?.addEventListener('abort', clearTimers, { once: true });

    syncUI();
    return { stop };
  };

  /* ============================================================
     04 / SIGNAL REFLEX — Millisecond Reaction Timer
     ============================================================ */
  window.initSignalReflex = function initSignalReflex(root, signal) {
    if (!root) return { stop() {} };
    const pad = root.querySelector('.reflex-pad');
    const padLabel = root.querySelector('.reflex-pad__label');
    const padSub = root.querySelector('.reflex-pad__sub');
    const lastEl = root.querySelector('.reflex-last');
    const bestEl = root.querySelector('.reflex-best');
    const avgEl = root.querySelector('.reflex-avg');
    const statusEl = root.querySelector('.reflex-status');
    const resetBtn = root.querySelector('[data-reflex-action="reset"]');
    const STORAGE_KEY = 'alexis-reflex-best';
    const options = { signal };

    let state = 'idle'; // idle | waiting | ready | result | early
    let waitTimer = null;
    let readyAt = 0;
    let recent = [];
    let best = 0;
    try { best = Math.max(0, Number(localStorage.getItem(STORAGE_KEY)) || 0); } catch {}

    function clearWait() {
      if (waitTimer) {
        clearTimeout(waitTimer);
        waitTimer = null;
      }
    }

    function rating(ms) {
      if (ms < 200) return 'GLYPH SPEED';
      if (ms < 260) return 'SHARP REFLEX';
      if (ms < 340) return 'STEADY SIGNAL';
      return 'WARMING UP';
    }

    function syncUI(lastMs = null) {
      root.dataset.reflexState = state;
      if (lastEl) lastEl.textContent = lastMs !== null ? `${lastMs}ms` : '--';
      if (bestEl) bestEl.textContent = best > 0 ? `${best}ms` : '--';
      if (avgEl) {
        const avg = recent.length ? Math.round(recent.reduce((a, b) => a + b, 0) / recent.length) : 0;
        avgEl.textContent = avg > 0 ? `${avg}ms` : '--';
      }
    }

    function startWaiting() {
      clearWait();
      state = 'waiting';
      padLabel.textContent = 'WAIT…';
      padSub.textContent = 'Hold until the red signal flashes';
      statusEl.textContent = 'Standby. Do not tap early.';
      syncUI();
      window.NothingAudio?.click();

      const delay = 1350 + Math.floor(Math.random() * 2350);
      waitTimer = setTimeout(() => {
        waitTimer = null;
        if (signal?.aborted || state !== 'waiting') return;
        state = 'ready';
        readyAt = performance.now();
        padLabel.textContent = 'TAP NOW!';
        padSub.textContent = 'Signal active';
        statusEl.textContent = 'RED SIGNAL LIVE — TAP!';
        syncUI();
        window.NothingAudio?.pulse();
        window.GlyphMatrix?.pulse('open', 'REFLEX // GO');
      }, delay);
    }

    function handleTrigger() {
      if (state === 'idle' || state === 'result' || state === 'early') {
        startWaiting();
        return;
      }
      if (state === 'waiting') {
        clearWait();
        state = 'early';
        padLabel.textContent = 'TOO EARLY';
        padSub.textContent = 'Tap to try again';
        statusEl.textContent = 'False start! Wait for the red flash.';
        syncUI();
        window.NothingAudio?.error();
        window.GlyphMatrix?.pulse('over', 'REFLEX // EARLY');
        return;
      }
      if (state === 'ready') {
        const ms = Math.max(1, Math.round(performance.now() - readyAt));
        state = 'result';
        recent.push(ms);
        if (recent.length > 5) recent.shift();
        const isRecord = best === 0 || ms < best;
        if (isRecord) {
          best = ms;
          try { localStorage.setItem(STORAGE_KEY, String(best)); } catch {}
        }
        padLabel.textContent = `${ms} ms`;
        padSub.textContent = `${rating(ms)} — Tap for next round`;
        statusEl.textContent = isRecord ? `New personal best: ${ms}ms!` : `${ms}ms (${rating(ms)}). Try to beat ${best}ms.`;
        syncUI(ms);
        window.NothingAudio?.score();
        window.GlyphMatrix?.pulse('score', `REFLEX // ${ms}MS`);
      }
    }

    function stop() {
      clearWait();
      if (state === 'waiting' || state === 'ready') {
        state = 'idle';
        padLabel.textContent = 'START TEST';
        padSub.textContent = 'Tap pad or press Space';
        statusEl.textContent = 'Paused. Tap when ready.';
        syncUI();
      }
    }

    pad?.addEventListener('pointerdown', event => {
      if (event.button && event.button !== 0) return;
      event.preventDefault();
      pad.focus({ preventScroll: true });
      handleTrigger();
    }, options);
    pad?.addEventListener('keydown', event => {
      if (event.key === ' ' || event.key === 'Enter') {
        event.preventDefault();
        if (!event.repeat) handleTrigger();
      }
    }, options);
    resetBtn?.addEventListener('click', () => {
      clearWait();
      recent = [];
      state = 'idle';
      padLabel.textContent = 'START TEST';
      padSub.textContent = 'Tap pad or press Space';
      statusEl.textContent = 'Session reset. Best record kept.';
      syncUI();
      window.NothingAudio?.click();
    }, options);

    root.closest('.app-window')?.addEventListener('portfolio:visibility', event => {
      if (!event.detail.active) stop();
    }, options);
    signal?.addEventListener('abort', clearWait, { once: true });

    syncUI();
    return { stop };
  };
})();
