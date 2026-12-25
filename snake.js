/* Snake's rules are independent of the canvas, timers, and window manager. */
'use strict';

class SnakeGame {
  constructor({ size = 20, random = Math.random } = {}) {
    this.size = size;
    this.random = random;
    this.reset();
  }

  reset() {
    const center = Math.floor(this.size / 2);
    this.snake = [{ x: center, y: center }, { x: center - 1, y: center }, { x: center - 2, y: center }];
    this.direction = { x: 1, y: 0 };
    this.nextDirection = this.direction;
    this.queued = false;
    this.score = 0;
    this.over = false;
    this.won = false;
    this.placeFood();
  }

  placeFood() {
    const occupied = new Set(this.snake.map(cell => cell.y * this.size + cell.x));
    const free = [];
    for (let y = 0; y < this.size; y++) {
      for (let x = 0; x < this.size; x++) {
        if (!occupied.has(y * this.size + x)) free.push({ x, y });
      }
    }
    this.food = free.length ? free[Math.min(free.length - 1, Math.floor(this.random() * free.length))] : null;
  }

  turn(x, y) {
    if (this.over || this.queued || Math.abs(x) + Math.abs(y) !== 1) return false;
    if (x === -this.direction.x && y === -this.direction.y) return false;
    if (x === this.direction.x && y === this.direction.y) return false;
    this.nextDirection = { x, y };
    this.queued = true;
    return true;
  }

  step() {
    if (this.over) return;
    this.direction = this.nextDirection;
    this.queued = false;
    const head = { x: this.snake[0].x + this.direction.x, y: this.snake[0].y + this.direction.y };
    const eats = this.food && head.x === this.food.x && head.y === this.food.y;
    const body = eats ? this.snake : this.snake.slice(0, -1);
    if (head.x < 0 || head.y < 0 || head.x >= this.size || head.y >= this.size || body.some(cell => cell.x === head.x && cell.y === head.y)) {
      this.over = true;
      return;
    }
    this.snake.unshift(head);
    if (eats) {
      this.score++;
      this.placeFood();
      if (!this.food) { this.over = true; this.won = true; }
    } else this.snake.pop();
  }
}

if (typeof module !== 'undefined' && module.exports) module.exports = { SnakeGame };

(() => {
  if (typeof window === 'undefined') return;

  window.initSnakeGame = function (root, signal) {
    const board = root.querySelector('.snake-board');
    const context = board.getContext('2d');
    const status = root.querySelector('.snake-status');
    const score = root.querySelector('.snake-score');
    const bestScore = root.querySelector('.snake-best');
    const startButton = root.querySelector('[data-snake-action="start"]');
    const pauseButton = root.querySelector('[data-snake-action="pause"]');
    const game = new SnakeGame();
    const options = { signal };
    let state = 'ready';
    let timer = null;
    let gesture = null;
    let best = 0;
    try { best = Math.max(0, Number(localStorage.getItem('alexis-snake-best')) || 0); } catch {}

    function draw() {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      if (board.width !== 400 * ratio) board.width = board.height = 400 * ratio;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      const colors = getComputedStyle(root);
      const foreground = colors.getPropertyValue('--text').trim();
      context.fillStyle = colors.getPropertyValue('--inset').trim();
      context.fillRect(0, 0, 400, 400);
      context.fillStyle = foreground;
      context.globalAlpha = .13;
      for (let y = 0; y < 20; y++) {
        for (let x = 0; x < 20; x++) {
          context.beginPath(); context.arc(x * 20 + 10, y * 20 + 10, 1.2, 0, Math.PI * 2); context.fill();
        }
      }
      context.globalAlpha = 1;
      if (game.food) {
        context.fillStyle = colors.getPropertyValue('--accent').trim();
        context.beginPath(); context.arc(game.food.x * 20 + 10, game.food.y * 20 + 10, 6, 0, Math.PI * 2); context.fill();
      }
      context.fillStyle = foreground;
      game.snake.forEach((cell, index) => {
        if (index === 0) context.fillRect(cell.x * 20 + 3, cell.y * 20 + 3, 14, 14);
        else { context.beginPath(); context.arc(cell.x * 20 + 10, cell.y * 20 + 10, 6, 0, Math.PI * 2); context.fill(); }
      });
      root.dataset.snakeState = state;
      score.textContent = String(game.score).padStart(2, '0');
      bestScore.textContent = String(best).padStart(2, '0');
      pauseButton.disabled = state === 'ready' || state === 'over';
      pauseButton.textContent = state === 'paused' ? 'Resume' : 'Pause';
      pauseButton.setAttribute('aria-label', state === 'paused' ? 'Resume Snake' : 'Pause Snake');
      startButton.textContent = state === 'ready' ? 'Start game ↗' : 'Restart ↺';
    }

    function stop() { clearTimeout(timer); timer = null; }

    function pause() {
      if (state !== 'running') return;
      stop(); state = 'paused'; status.textContent = 'Paused. Resume when you’re ready.'; draw();
    }

    function tick() {
      timer = null;
      if (state !== 'running' || signal.aborted) return;
      const previousScore = game.score;
      game.step();
      if (game.score > previousScore) {
        status.textContent = `Score ${game.score}. Keep going.`;
        window.NothingAudio?.score();
        window.GlyphMatrix?.pulse('score', `SNAKE // SCORE ${String(game.score).padStart(2, '0')}`);
      }
      if (game.score > best) {
        best = game.score;
        try { localStorage.setItem('alexis-snake-best', String(best)); } catch {}
      }
      if (game.over) {
        state = 'over';
        window.NothingAudio?.error();
        window.GlyphMatrix?.pulse('over', `SNAKE // FINAL ${String(game.score).padStart(2, '0')}`);
        status.textContent = game.won ? `Board complete. Score ${game.score}. Play again?` : `Game over. Score ${game.score}. Restart to try again.`;
      } else timer = setTimeout(tick, 150);
      draw();
    }

    function run() {
      stop(); state = 'running'; status.textContent = 'In play. Find the red dot.'; draw();
      timer = setTimeout(tick, 150);
    }

    function steer(x, y) {
      game.turn(x, y);
      board.focus({ preventScroll: true });
    }

    startButton.addEventListener('click', () => { stop(); game.reset(); run(); board.focus({ preventScroll: true }); }, options);
    pauseButton.addEventListener('click', () => {
      if (state === 'running') pause();
      else if (state === 'paused') { run(); board.focus({ preventScroll: true }); }
    }, options);
    board.addEventListener('keydown', event => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const directions = { ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1], ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0] };
      const direction = directions[event.key] || directions[event.key.toLowerCase()];
      if (direction) { event.preventDefault(); steer(...direction); }
      else if (event.key === ' ' || event.key.toLowerCase() === 'p') {
        event.preventDefault();
        if (event.repeat) return;
        if (state === 'running') pause();
        else if (state === 'paused') run();
        else { game.reset(); run(); }
      }
    }, options);
    root.querySelectorAll('[data-snake-direction]').forEach(button => {
      button.addEventListener('click', () => {
        const directions = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
        steer(...directions[button.dataset.snakeDirection]);
      }, options);
    });
    board.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      gesture = { x: event.clientX, y: event.clientY, id: event.pointerId };
      board.setPointerCapture(event.pointerId);
    }, options);
    board.addEventListener('pointerup', event => {
      if (!gesture || event.pointerId !== gesture.id) return;
      const x = event.clientX - gesture.x, y = event.clientY - gesture.y;
      gesture = null;
      if (board.hasPointerCapture(event.pointerId)) board.releasePointerCapture(event.pointerId);
      if (Math.max(Math.abs(x), Math.abs(y)) < 14) return;
      if (Math.abs(x) > Math.abs(y)) steer(Math.sign(x), 0);
      else steer(0, Math.sign(y));
    }, options);
    board.addEventListener('pointercancel', () => { gesture = null; }, options);
    document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); }, options);
    window.addEventListener('blur', pause, options);
    root.closest('.app-window').addEventListener('portfolio:visibility', event => { if (!event.detail.active) pause(); }, options);
    const themeObserver = new MutationObserver(draw);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    signal.addEventListener('abort', () => { stop(); themeObserver.disconnect(); }, { once: true });
    draw();
    return { pause };
  };
})();
