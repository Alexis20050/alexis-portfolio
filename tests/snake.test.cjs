const test = require('node:test');
const assert = require('node:assert/strict');
const { SnakeGame } = require('../snake.js');

test('starts with three cells and food outside the snake', () => {
  const game = new SnakeGame({ random: () => 0 });
  assert.equal(game.snake.length, 3);
  assert.equal(game.score, 0);
  assert.ok(!game.snake.some(cell => cell.x === game.food.x && cell.y === game.food.y));
});

test('moves one cell and grows only when eating', () => {
  const game = new SnakeGame({ random: () => 0 });
  game.food = { x: 12, y: 10 };
  game.step();
  assert.deepEqual(game.snake[0], { x: 11, y: 10 });
  assert.equal(game.snake.length, 3);
  game.step();
  assert.deepEqual(game.snake[0], { x: 12, y: 10 });
  assert.equal(game.snake.length, 4);
  assert.equal(game.score, 1);
  assert.ok(!game.snake.some(cell => cell.x === game.food.x && cell.y === game.food.y));
});

test('rejects reversing and multiple turns within the same tick', () => {
  const game = new SnakeGame();
  assert.equal(game.turn(-1, 0), false);
  assert.equal(game.turn(0, -1), true);
  assert.equal(game.turn(-1, 0), false);
  game.step();
  assert.deepEqual(game.snake[0], { x: 10, y: 9 });
  assert.equal(game.turn(-1, 0), true);
  game.step();
  assert.deepEqual(game.snake[0], { x: 9, y: 9 });
});

test('wall collision ends the game and further ticks cannot change it', () => {
  const game = new SnakeGame({ size: 4 });
  game.food = { x: 0, y: 0 };
  game.step(); game.step();
  assert.equal(game.over, true);
  const stopped = JSON.stringify(game.snake);
  game.step();
  assert.equal(JSON.stringify(game.snake), stopped);
  game.reset();
  assert.equal(game.over, false);
  assert.equal(game.score, 0);
});

test('can enter the tail cell when it vacates, but cannot enter the body', () => {
  const game = new SnakeGame({ size: 6 });
  game.food = { x: 5, y: 5 };
  game.snake = [{ x: 1, y: 1 }, { x: 1, y: 2 }, { x: 2, y: 2 }, { x: 2, y: 1 }];
  game.step();
  assert.equal(game.over, false);
  assert.deepEqual(game.snake[0], { x: 2, y: 1 });
  game.snake = [{ x: 1, y: 1 }, { x: 1, y: 2 }, { x: 2, y: 1 }, { x: 2, y: 2 }];
  game.step();
  assert.equal(game.over, true);
});

test('filling the board wins without an infinite food-placement loop', () => {
  const game = new SnakeGame({ size: 4 });
  game.snake = [{ x: 2, y: 3 }];
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    if (!(x === 2 && y === 3) && !(x === 3 && y === 3)) game.snake.push({ x, y });
  }
  game.food = { x: 3, y: 3 };
  game.step();
  assert.equal(game.won, true);
  assert.equal(game.over, true);
  assert.equal(game.food, null);
  assert.equal(game.snake.length, 16);
});
