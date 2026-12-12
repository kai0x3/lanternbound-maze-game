// world.js — one flooded floor: objectives, tools, gates, wraiths and rising water.

import { FLOORS } from './config.js';
import { chooseSpreadCells, deadEnds, distancesFrom, farthestCell, generateMaze, keyOf, neighbours, openCells } from './maze.js';
import { makeRng } from './rng.js';

let nextId = 1;

function makePickup(type, cell, label) {
  return { id: nextId++, type, x: cell.x, y: cell.y, taken: false, label, bob: Math.random() * Math.PI * 2 };
}

function routeStillWorks(maze, start, goals, blocked) {
  const dist = distancesFrom(maze, start, blocked);
  return goals.every((goal) => dist.has(keyOf(goal.x, goal.y)));
}

function placeOptionalGates(maze, start, goals, reserved, count, kind, rng, existingGates = []) {
  const gates = [];
  const candidates = rng.shuffle(openCells(maze).filter((cell) => {
    const degree = neighbours(maze, cell).length;
    return degree >= 2 && !reserved.has(keyOf(cell.x, cell.y));
  }));

  for (const cell of candidates) {
    if (gates.length >= count) break;
    const blocked = new Set([...existingGates, ...gates].map((gate) => keyOf(gate.x, gate.y)));
    blocked.add(keyOf(cell.x, cell.y));
    // A locked gate may guard a shortcut or a vault, never the only honest route.
    if (!routeStillWorks(maze, start, goals, blocked)) continue;
    gates.push({ id: nextId++, kind, x: cell.x, y: cell.y, open: false, leverId: null });
    reserved.add(keyOf(cell.x, cell.y));
  }
  return gates;
}

export function createFloor(floorIndex, seedText) {
  const spec = FLOORS[floorIndex];
  const rng = makeRng(`${seedText}-floor-${floorIndex + 1}`);
  const maze = generateMaze(spec.width, spec.height, rng, spec.loops);
  const start = { x: 1, y: 1 };
  const far = farthestCell(maze, start);
  const exit = far.cell;
  const distances = far.distances;
  const reserved = new Set([keyOf(start.x, start.y), keyOf(exit.x, exit.y)]);
  const allOpen = openCells(maze);
  const farCells = allOpen
    .filter((cell) => (distances.get(keyOf(cell.x, cell.y)) || 0) > far.distance * 0.42)
    .sort((a, b) => (distances.get(keyOf(b.x, b.y)) || 0) - (distances.get(keyOf(a.x, a.y)) || 0));
  const ends = deadEnds(maze).filter((cell) => !reserved.has(keyOf(cell.x, cell.y)));

  const astrolabeCells = chooseSpreadCells(
    [...ends, ...farCells],
    spec.astrolabes,
    rng,
    reserved,
    Math.max(5, Math.floor(spec.width / 5)),
  );
  const pickups = [];
  for (const cell of astrolabeCells) {
    pickups.push(makePickup('astrolabe', cell, 'Brass astrolabe'));
    reserved.add(keyOf(cell.x, cell.y));
  }

  const goals = [exit, ...astrolabeCells];
  const brassGates = placeOptionalGates(maze, start, goals, reserved, spec.gates, 'brass', rng);
  const sluiceGates = placeOptionalGates(maze, start, goals, reserved, spec.levers, 'sluice', rng, brassGates);
  const gates = [...brassGates, ...sluiceGates];

  const leverCells = chooseSpreadCells(allOpen, sluiceGates.length, rng, reserved, 5);
  const levers = leverCells.map((cell, index) => {
    reserved.add(keyOf(cell.x, cell.y));
    const lever = { id: nextId++, x: cell.x, y: cell.y, on: false };
    if (sluiceGates[index]) sluiceGates[index].leverId = lever.id;
    return lever;
  });

  const scatter = (type, count, label, minGap = 4, pool = allOpen) => {
    const cells = chooseSpreadCells(pool, count, rng, reserved, minGap);
    for (const cell of cells) {
      pickups.push(makePickup(type, cell, label));
      reserved.add(keyOf(cell.x, cell.y));
    }
    return cells;
  };

  scatter('key', Math.max(spec.keys, brassGates.length ? 1 : 0), 'Brass key', 6);
  scatter('relic', spec.relics, 'Sunken relic', 3, [...ends, ...allOpen]);
  scatter('flare', 3 + floorIndex, 'Sun flare', 5);
  scatter('oil', 3, 'Lantern oil', 6);
  scatter('heart', floorIndex >= 2 ? 2 : 1, 'Warm heart', 7);
  scatter('chalk', 2, 'Chalk bundle', 6);

  const wraithCells = chooseSpreadCells(farCells, spec.wraiths, rng, reserved, 7);
  const wraiths = wraithCells.map((cell, index) => ({
    id: nextId++,
    x: cell.x + 0.5,
    y: cell.y + 0.5,
    cell: { ...cell },
    path: [],
    pathTimer: index * 0.37,
    speed: 1.55 + floorIndex * 0.16 + index * 0.05,
    stun: 0,
    phase: rng.range(0, Math.PI * 2),
    alert: 0,
  }));

  const drains = chooseSpreadCells(farCells, 3 + floorIndex, rng, new Set(), 6);
  const flooded = new Set();
  for (const drain of drains) {
    flooded.add(keyOf(drain.x, drain.y));
    for (const next of neighbours(maze, drain)) {
      if (rng.next() < 0.55) flooded.add(keyOf(next.x, next.y));
    }
  }

  return {
    index: floorIndex,
    spec,
    maze,
    start,
    exit,
    pickups,
    gates,
    levers,
    wraiths,
    drains,
    flooded,
    explored: new Set(),
    revealed: new Set(),
    chalk: new Set(),
    trail: [],
    tideLevel: 0,
    floodTimer: 0,
    requiredAstrolabes: spec.astrolabes,
    foundAstrolabes: 0,
    seedText,
  };
}

export function blockedSet(world, { forPlayer = true } = {}) {
  const blocked = new Set();
  for (const gate of world.gates) {
    if (!gate.open) blocked.add(keyOf(gate.x, gate.y));
  }
  if (!forPlayer) {
    // Wraiths drift through sluices, but brass gates still bar them.
    for (const gate of world.gates) {
      if (gate.kind === 'sluice') blocked.delete(keyOf(gate.x, gate.y));
    }
  }
  return blocked;
}

export function pickupAt(world, x, y) {
  return world.pickups.find((pickup) => !pickup.taken && pickup.x === x && pickup.y === y);
}

export function gateAt(world, x, y) {
  return world.gates.find((gate) => gate.x === x && gate.y === y);
}

export function leverAt(world, x, y) {
  return world.levers.find((lever) => lever.x === x && lever.y === y);
}

export function revealAround(world, center, radius, permanent = true) {
  const target = permanent ? world.explored : world.revealed;
  for (let y = center.y - radius; y <= center.y + radius; y++) {
    for (let x = center.x - radius; x <= center.x + radius; x++) {
      if (x < 0 || y < 0 || x >= world.maze.width || y >= world.maze.height) continue;
      const dx = x - center.x;
      const dy = y - center.y;
      if (dx * dx + dy * dy <= radius * radius + 0.6) target.add(keyOf(x, y));
    }
  }
}

export function exploredRatio(world) {
  const total = openCells(world.maze).length;
  let seen = 0;
  for (const key of world.explored) {
    const [x, y] = key.split(',').map(Number);
    if (!world.maze.walls[y]?.[x]) seen++;
  }
  return total ? seen / total : 0;
}
