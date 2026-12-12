// maze.js — procedural labyrinth carving, route finding and placement helpers.

export const DIRS = [
  { x: 1, y: 0, name: 'east' },
  { x: -1, y: 0, name: 'west' },
  { x: 0, y: 1, name: 'south' },
  { x: 0, y: -1, name: 'north' },
];

export function keyOf(x, y) {
  return `${x},${y}`;
}

export function parseKey(key) {
  const [x, y] = key.split(',').map(Number);
  return { x, y };
}

export function inside(maze, x, y) {
  return x >= 0 && y >= 0 && x < maze.width && y < maze.height;
}

export function isWall(maze, x, y) {
  return !inside(maze, x, y) || maze.walls[y][x];
}

export function generateMaze(width, height, rng, loops = 6) {
  const walls = Array.from({ length: height }, () => Array(width).fill(true));
  const stack = [{ x: 1, y: 1 }];
  walls[1][1] = false;

  while (stack.length) {
    const current = stack[stack.length - 1];
    const options = DIRS
      .map((dir) => ({ x: current.x + dir.x * 2, y: current.y + dir.y * 2, dir }))
      .filter((next) => next.x > 0 && next.y > 0 && next.x < width - 1 && next.y < height - 1 && walls[next.y][next.x]);

    if (!options.length) {
      stack.pop();
      continue;
    }

    const next = rng.pick(options);
    walls[current.y + next.dir.y][current.x + next.dir.x] = false;
    walls[next.y][next.x] = false;
    stack.push({ x: next.x, y: next.y });
  }

  // A few honest loops: shortcuts that reward mapping instead of wall-following.
  let opened = 0;
  let guard = 0;
  while (opened < loops && guard++ < loops * 80) {
    const x = rng.int(1, width - 2);
    const y = rng.int(1, height - 2);
    if (!walls[y][x]) continue;
    const horizontal = !walls[y][x - 1] && !walls[y][x + 1] && walls[y - 1][x] && walls[y + 1][x];
    const vertical = !walls[y - 1][x] && !walls[y + 1][x] && walls[y][x - 1] && walls[y][x + 1];
    if (horizontal || vertical) {
      walls[y][x] = false;
      opened++;
    }
  }

  return { width, height, walls };
}

export function openCells(maze) {
  const cells = [];
  for (let y = 1; y < maze.height - 1; y++) {
    for (let x = 1; x < maze.width - 1; x++) {
      if (!maze.walls[y][x]) cells.push({ x, y });
    }
  }
  return cells;
}

export function neighbours(maze, cell, blocked = new Set()) {
  return DIRS
    .map((dir) => ({ x: cell.x + dir.x, y: cell.y + dir.y }))
    .filter((next) => !isWall(maze, next.x, next.y) && !blocked.has(keyOf(next.x, next.y)));
}

export function distancesFrom(maze, start, blocked = new Set()) {
  const dist = new Map([[keyOf(start.x, start.y), 0]]);
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    const current = queue[head];
    const nextDist = dist.get(keyOf(current.x, current.y)) + 1;
    for (const next of neighbours(maze, current, blocked)) {
      const key = keyOf(next.x, next.y);
      if (!dist.has(key)) {
        dist.set(key, nextDist);
        queue.push(next);
      }
    }
  }
  return dist;
}

export function findPath(maze, start, goal, blocked = new Set()) {
  if (start.x === goal.x && start.y === goal.y) return [start];
  const cameFrom = new Map([[keyOf(start.x, start.y), null]]);
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    const current = queue[head];
    for (const next of neighbours(maze, current, blocked)) {
      const key = keyOf(next.x, next.y);
      if (cameFrom.has(key)) continue;
      cameFrom.set(key, current);
      if (next.x === goal.x && next.y === goal.y) {
        const path = [next];
        let cursor = current;
        while (cursor) {
          path.push(cursor);
          cursor = cameFrom.get(keyOf(cursor.x, cursor.y));
        }
        return path.reverse();
      }
      queue.push(next);
    }
  }
  return [];
}

export function deadEnds(maze) {
  return openCells(maze).filter((cell) => neighbours(maze, cell).length === 1);
}

export function farthestCell(maze, start, blocked = new Set()) {
  const dist = distancesFrom(maze, start, blocked);
  let best = start;
  let bestDist = -1;
  for (const [key, value] of dist) {
    if (value > bestDist) {
      best = parseKey(key);
      bestDist = value;
    }
  }
  return { cell: best, distance: bestDist, distances: dist };
}

export function chooseSpreadCells(cells, count, rng, reserved = new Set(), minGap = 4) {
  const shuffled = rng.shuffle(cells.filter((cell) => !reserved.has(keyOf(cell.x, cell.y))));
  const chosen = [];
  for (const cell of shuffled) {
    if (chosen.every((other) => Math.abs(other.x - cell.x) + Math.abs(other.y - cell.y) >= minGap)) {
      chosen.push(cell);
      if (chosen.length >= count) return chosen;
    }
  }
  for (const cell of shuffled) {
    if (!chosen.some((other) => other.x === cell.x && other.y === cell.y)) chosen.push(cell);
    if (chosen.length >= count) break;
  }
  return chosen;
}
