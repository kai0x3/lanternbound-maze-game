// shots.js — deterministic staged scenes for the entry screenshots.
// Every scene is the real game state, rendered by the real renderer.

import { findPath } from './maze.js';
import { blockedSet, revealAround } from './world.js';

function placeOnRoute(state, fraction, revealRadius = 3) {
  const world = state.world;
  const route = findPath(world.maze, world.start, world.exit, blockedSet(world));
  const index = Math.max(1, Math.min(route.length - 2, Math.floor(route.length * fraction)));
  const cell = route[index];
  state.player.x = cell.x + 0.5;
  state.player.y = cell.y + 0.5;
  state.player.cell = { ...cell };
  state.player.facing = {
    x: Math.sign(route[index + 1].x - cell.x) || 1,
    y: Math.sign(route[index + 1].y - cell.y),
  };
  world.trail = route.slice(0, index + 1);
  for (const step of world.trail) revealAround(world, step, revealRadius);
  revealAround(world, cell, revealRadius + 1);
  return { route, index, cell };
}

function takeAstrolabes(state, count) {
  let taken = 0;
  for (const pickup of state.world.pickups) {
    if (pickup.type !== 'astrolabe' || taken >= count) continue;
    pickup.taken = true;
    taken++;
    revealAround(state.world, pickup, 3);
  }
  state.world.foundAstrolabes = taken;
}

function revealObjectives(state) {
  for (const pickup of state.world.pickups) {
    if (pickup.type === 'astrolabe' && !pickup.taken) revealAround(state.world, pickup, 2, false);
  }
  revealAround(state.world, state.world.exit, 3, false);
}

function positionWraiths(state, route, index) {
  state.world.wraiths.forEach((wraith, i) => {
    const routeIndex = Math.max(0, Math.min(route.length - 1, index + (i % 2 === 0 ? 5 + i * 3 : -6 - i * 2)));
    const cell = route[routeIndex];
    wraith.x = cell.x + 0.5;
    wraith.y = cell.y + 0.5;
    wraith.cell = { ...cell };
    wraith.alert = i === 0 ? 1 : 0.4;
    revealAround(state.world, cell, 2);
  });
}

function commonRun(state, floor, difficulty = 'standard') {
  state.run.seed = 'lanternbound-atlas';
  state.run.difficulty = difficulty;
  state.startRun({ keepScreen: true });
  state.loadFloor(floor, { keepRunStats: true });
  state.screen = 'playing';
  state.showMap = false;
}

export function applyShot(state, shot) {
  if (shot === 'title') {
    commonRun(state, 0);
    placeOnRoute(state, 0.38, 3);
    takeAstrolabes(state, 0);
    state.screen = 'title';
    state.run.floorTime = 0;
    state.run.floorSteps = 0;
    state.run.score = 0;
    state.tideRemaining = state.world.spec.tideSeconds;
    state.message = { text: '', timer: 0 };
    return;
  }

  if (shot === 'flare') {
    commonRun(state, 2);
    const { route, index } = placeOnRoute(state, 0.58, 3);
    takeAstrolabes(state, 1);
    revealObjectives(state);
    positionWraiths(state, route, index);
    if (state.world.wraiths[0]) state.world.wraiths[0].stun = 3.4;
    state.player.health = 4;
    state.player.oil = 68;
    state.player.keys = 1;
    state.player.flares = 2;
    state.player.chalk = 5;
    state.run.floorTime = 151;
    state.run.floorSteps = 203;
    state.run.score = 4180;
    state.run.relics = 5;
    state.run.stunned = 2;
    state.run.flaresUsed = 2;
    state.tideRemaining = 74;
    state.flareFx = { x: state.player.x, y: state.player.y, life: 0.52, maxLife: 0.9 };
    state.message = { text: 'Sun flare! The wraiths forget your name — for now.', timer: 99 };
    return;
  }

  if (shot === 'victory') {
    commonRun(state, 4, 'standard');
    const { route, index } = placeOnRoute(state, 0.92, 4);
    takeAstrolabes(state, state.world.requiredAstrolabes);
    for (let y = 0; y < state.world.maze.height; y++) {
      for (let x = 0; x < state.world.maze.width; x++) {
        if ((x + y) % 17 !== 0) state.world.explored.add(`${x},${y}`);
      }
    }
    positionWraiths(state, route, index);
    state.player.health = 3;
    state.player.oil = 54;
    state.player.keys = 0;
    state.player.flares = 1;
    state.player.chalk = 2;
    state.run.floorTime = 226;
    state.run.floorSteps = 318;
    state.run.totalTime = 812;
    state.run.totalSteps = 1186;
    state.run.score = 12840;
    state.run.relics = 27;
    state.run.stunned = 6;
    state.run.flaresUsed = 7;
    state.tideRemaining = 43;
    state.screen = 'victory';
    state.message = { text: '', timer: 0 };
    return;
  }

  // Cover: the whole promise in one glance — maze, Moon Gate, atlas, timer, steps.
  commonRun(state, 1);
  const { route, index } = placeOnRoute(state, 0.52, 3);
  takeAstrolabes(state, 1);
  revealObjectives(state);
  positionWraiths(state, route, index);
  state.player.health = 5;
  state.player.oil = 82;
  state.player.stamina = 76;
  state.player.keys = 1;
  state.player.flares = 3;
  state.player.chalk = 4;
  state.run.floorTime = 107;
  state.run.floorSteps = 128;
  state.run.score = 2450;
  state.run.relics = 3;
  state.tideRemaining = 96;
  state.message = { text: 'One astrolabe found. The Moon Gate is listening.', timer: 99 };
}
