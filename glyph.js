/* ALEXIS / GLYPH MATRIX ENGINE
   Nothing Phone–inspired 11x11 interactive LED dot matrix canvas widget.
   Reacts to workspace events (window open/close, copy, Essential Space, Snake)
   and cycles between Reactive, Dot Clock (PHT), Signal Wave, and Minimal modes. */
'use strict';

(() => {
  const STORAGE_KEY = 'nothing-glyph-mode';
  const MODES = ['reactive', 'clock', 'signal', 'minimal'];
  const MODE_LABELS = {
    reactive: 'REACTIVE',
    clock: 'PHT DOT',
    signal: 'SIGNAL',
    minimal: 'STEALTH'
  };

  // 3x5 pixel font for Dot Clock mode (digits 0-9)
  const DIGITS = {
    0: ['111', '101', '101', '101', '111'],
    1: ['010', '110', '010', '010', '111'],
    2: ['111', '001', '111', '100', '111'],
    3: ['111', '001', '111', '001', '111'],
    4: ['101', '101', '111', '001', '001'],
    5: ['111', '100', '111', '001', '111'],
    6: ['111', '100', '111', '101', '111'],
    7: ['111', '001', '001', '010', '010'],
    8: ['111', '101', '111', '101', '111'],
    9: ['111', '101', '111', '001', '111']
  };

  const GRID = 11;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let mode = 'reactive';
  let canvas = null;
  let ctx = null;
  let modeLabelEl = null;
  let eventLabelEl = null;
  let rafId = null;
  let activePulse = null;
  let lastDraw = 0;

  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (MODES.includes(saved)) mode = saved;
  } catch {}

  function getManilaClockParts() {
    try {
      const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Manila',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
      }).formatToParts(new Date());
      const map = Object.fromEntries(parts.map(p => [p.type, p.value]));
      return { h: map.hour || '00', m: map.minute || '00', s: Number(map.second || 0) };
    } catch {
      const d = new Date();
      return {
        h: String(d.getHours()).padStart(2, '0'),
        m: String(d.getMinutes()).padStart(2, '0'),
        s: d.getSeconds()
      };
    }
  }

  function makeGrid() {
    return Array.from({ length: GRID }, () => Array.from({ length: GRID }, () => ({ v: 0, red: false })));
  }

  function stampDigit(grid, digit, ox, oy, intensity = 1, red = false) {
    const glyph = DIGITS[digit];
    if (!glyph) return;
    for (let y = 0; y < 5; y++) {
      for (let x = 0; x < 3; x++) {
        if (glyph[y][x] === '1') {
          const gx = ox + x;
          const gy = oy + y;
          if (gx >= 0 && gx < GRID && gy >= 0 && gy < GRID) {
            grid[gy][gx] = { v: intensity, red };
          }
        }
      }
    }
  }

  function computePattern(now) {
    const grid = makeGrid();
    const cx = 5;
    const cy = 5;

    // 1. Active event pulse overrides ambient pattern briefly
    if (activePulse) {
      const elapsed = now - activePulse.start;
      const progress = elapsed / activePulse.duration;
      if (progress >= 1) {
        activePulse = null;
        if (eventLabelEl) eventLabelEl.textContent = 'IDLE // READY';
      } else {
        const type = activePulse.type;
        if (type === 'open' || type === 'theme' || type === 'audio') {
          const radius = progress * 6.8;
          for (let y = 0; y < GRID; y++) {
            for (let x = 0; x < GRID; x++) {
              const dist = Math.hypot(x - cx, y - cy);
              const band = Math.max(0, 1 - Math.abs(dist - radius) * 0.85);
              if (band > 0.08) {
                grid[y][x] = { v: band * (1 - progress * 0.35), red: type === 'open' && dist < 2.2 };
              }
            }
          }
          grid[cy][cx] = { v: 1 - progress * 0.4, red: true };
          return grid;
        }

        if (type === 'close') {
          const radius = (1 - progress) * 5.8;
          for (let y = 0; y < GRID; y++) {
            for (let x = 0; x < GRID; x++) {
              const dist = Math.hypot(x - cx, y - cy);
              const band = Math.max(0, 1 - Math.abs(dist - radius) * 0.9);
              if (band > 0.1) grid[y][x] = { v: band * (1 - progress * 0.3), red: false };
            }
          }
          return grid;
        }

        if (type === 'essential' || type === 'project') {
          const scan = Math.floor(progress * GRID);
          for (let y = 0; y < GRID; y++) {
            for (let x = 0; x < GRID; x++) {
              const delta = Math.abs(x - scan);
              if (delta <= 1) {
                const wave = 0.55 + 0.45 * Math.sin(y * 0.7 + progress * 10);
                grid[y][x] = { v: delta === 0 ? wave : wave * 0.4, red: delta === 0 && y === cy };
              }
            }
          }
          return grid;
        }

        if (type === 'copy' || type === 'score') {
          // Checkmark / burst LED pattern
          const check = [
            [2, 5], [3, 6], [4, 7], [5, 6], [6, 5], [7, 4], [8, 3]
          ];
          const fade = progress < 0.7 ? 1 : (1 - progress) / 0.3;
          check.forEach(([x, y]) => {
            grid[y][x] = { v: fade, red: type === 'score' };
          });
          grid[0][10] = { v: fade, red: true };
          return grid;
        }

        if (type === 'over') {
          const fade = 1 - progress;
          for (let i = 2; i <= 8; i++) {
            grid[i][i] = { v: fade, red: true };
            grid[i][10 - i] = { v: fade, red: true };
          }
          return grid;
        }
      }
    }

    // 2. Ambient mode rendering
    if (reducedMotion.matches || mode === 'minimal') {
      grid[cy][cx] = { v: 1, red: true };
      grid[cy][cx - 2] = { v: 0.3, red: false };
      grid[cy][cx + 2] = { v: 0.3, red: false };
      return grid;
    }

    if (mode === 'clock') {
      const { h, m, s } = getManilaClockParts();
      const showHours = Math.floor(s / 3) % 2 === 0;
      const pair = showHours ? h : m;
      stampDigit(grid, pair[0], 1, 3, 0.95, false);
      stampDigit(grid, pair[1], 7, 3, 0.95, false);
      // Blinking center indicator + top/bottom mode marker (top = HH, bottom = MM)
      const blink = s % 2 === 0 ? 1 : 0.25;
      grid[4][5] = { v: blink, red: true };
      grid[6][5] = { v: blink, red: true };
      grid[showHours ? 1 : 9][5] = { v: 0.85, red: true };
      return grid;
    }

    if (mode === 'signal') {
      const t = now * 0.003;
      for (let x = 0; x < GRID; x++) {
        const amp = Math.round(((Math.sin(t + x * 0.65) + 1) * 0.5) * 4) + 1;
        for (let dy = -amp; dy <= amp; dy++) {
          const y = cy + dy;
          if (y >= 0 && y < GRID) {
            const edge = Math.abs(dy) === amp;
            grid[y][x] = { v: edge ? 0.95 : 0.35, red: edge && x === cx };
          }
        }
      }
      return grid;
    }

    // Default 'reactive' mode: Nothing-style geometric concentric ring + breathing core
    const t = now * 0.0022;
    const breath = 0.55 + 0.45 * Math.sin(t);
    const orbit = (Math.floor(now / 180) % 16);
    const ring = [
      [3, 1], [4, 1], [5, 1], [6, 1], [7, 1],
      [9, 3], [9, 4], [9, 5], [9, 6], [9, 7],
      [7, 9], [6, 9], [5, 9], [4, 9], [3, 9],
      [1, 7], [1, 6], [1, 5], [1, 4], [1, 3]
    ];
    ring.forEach(([x, y], i) => {
      const dist = Math.min(Math.abs(i - orbit), ring.length - Math.abs(i - orbit));
      grid[y][x] = { v: dist === 0 ? 0.95 : dist === 1 ? 0.45 : 0.14, red: false };
    });
    // Center Glyph jewel
    grid[cy][cx] = { v: 0.75 + 0.25 * breath, red: true };
    [[cx - 1, cy], [cx + 1, cy], [cx, cy - 1], [cx, cy + 1]].forEach(([x, y]) => {
      grid[y][x] = { v: 0.25 + 0.35 * breath, red: false };
    });
    return grid;
  }

  function render(now = performance.now()) {
    if (!canvas || !ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = 110;
    if (canvas.width !== size * dpr) {
      canvas.width = size * dpr;
      canvas.height = size * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const styles = getComputedStyle(document.documentElement);
    const fg = styles.getPropertyValue('--text').trim() || '#0a0a0a';
    const accent = styles.getPropertyValue('--accent').trim() || '#d71920';
    const surface = styles.getPropertyValue('--surface').trim() || '#ffffff';

    ctx.fillStyle = surface;
    ctx.fillRect(0, 0, size, size);

    const pattern = computePattern(now);
    const step = size / GRID;

    for (let y = 0; y < GRID; y++) {
      for (let x = 0; x < GRID; x++) {
        const cell = pattern[y][x];
        const px = x * step + step / 2;
        const py = y * step + step / 2;

        // Base unlit LED socket
        ctx.globalAlpha = 0.12;
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(px, py, 1.5, 0, Math.PI * 2);
        ctx.fill();

        if (cell.v > 0.05) {
          ctx.globalAlpha = Math.min(1, cell.v);
          ctx.fillStyle = cell.red ? accent : fg;
          ctx.beginPath();
          ctx.arc(px, py, 2.3 + cell.v * 0.9, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  function loop(now) {
    rafId = null;
    if (document.hidden) return;
    if (now - lastDraw >= 65) {
      lastDraw = now;
      render(now);
    }
    if (!reducedMotion.matches && (mode !== 'minimal' || activePulse)) {
      rafId = requestAnimationFrame(loop);
    }
  }

  function startLoop() {
    if (rafId !== null) return;
    render();
    if (!reducedMotion.matches && (mode !== 'minimal' || activePulse)) {
      rafId = requestAnimationFrame(loop);
    }
  }

  function syncLabels() {
    if (modeLabelEl) modeLabelEl.textContent = MODE_LABELS[mode] || 'REACTIVE';
    document.dispatchEvent(new CustomEvent('nothing:glyphchange', { detail: { mode, label: MODE_LABELS[mode] } }));
  }

  const GlyphMatrix = {
    getMode() {
      return mode;
    },

    getModeLabel() {
      return MODE_LABELS[mode] || 'REACTIVE';
    },

    setMode(next) {
      if (!MODES.includes(next)) return mode;
      mode = next;
      try {
        localStorage.setItem(STORAGE_KEY, mode);
      } catch {}
      syncLabels();
      startLoop();
      return mode;
    },

    cycleMode() {
      const idx = (MODES.indexOf(mode) + 1) % MODES.length;
      const next = this.setMode(MODES[idx]);
      this.pulse('theme', `MODE // ${MODE_LABELS[next]}`);
      window.NothingAudio?.click();
      return next;
    },

    pulse(type = 'open', label) {
      const labels = {
        open: 'SIGNAL // WINDOW OPEN',
        close: 'SIGNAL // DISMISSED',
        project: 'INDEX // PROJECT FOCUS',
        copy: 'CLIPBOARD // COPIED',
        essential: 'ESSENTIAL // QUERY',
        score: 'ARCADE // POINT SCORED',
        over: 'ARCADE // ROUND END',
        theme: 'SYSTEM // UPDATED',
        audio: 'ACOUSTICS // TOGGLED'
      };
      activePulse = { type, start: performance.now(), duration: type === 'copy' || type === 'score' ? 900 : 650 };
      if (eventLabelEl) eventLabelEl.textContent = label || labels[type] || 'SIGNAL // ACTIVE';

      const headerLed = document.querySelector('.glyph-led');
      if (headerLed && !reducedMotion.matches) {
        headerLed.classList.remove('is-pulsing');
        void headerLed.offsetWidth;
        headerLed.classList.add('is-pulsing');
      }
      startLoop();
    },

    init() {
      canvas = document.getElementById('glyphCanvas');
      modeLabelEl = document.getElementById('glyphModeLabel');
      eventLabelEl = document.getElementById('glyphEventLabel');
      if (!canvas) return;
      ctx = canvas.getContext('2d');
      syncLabels();

      const widget = document.getElementById('glyphWidget');
      if (widget) {
        widget.addEventListener('click', () => this.cycleMode());
      }

      const themeObserver = new MutationObserver(() => render());
      themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) startLoop();
      });
      reducedMotion.addEventListener?.('change', () => startLoop());
      startLoop();
    }
  };

  window.GlyphMatrix = GlyphMatrix;
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => GlyphMatrix.init(), { once: true });
  } else {
    GlyphMatrix.init();
  }
})();
