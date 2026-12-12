// main.js — Lanternbound game state, movement, tools, tide and campaign flow.

import { AtlasAudio } from './audio.js';
import { DIFFICULTIES, FLOORS, clamp } from './config.js';
import { Input } from './input.js';
import { findPath, keyOf } from './maze.js';
import { drawGame, mazeGeometry, pointToCell } from './render.js';
import { dailySeed } from './rng.js';
import { applyShot } from './shots.js';
import { blockedSet, createFloor, gateAt, leverAt, pickupAt, revealAround } from './world.js';

const canvas = document.querySelector('#game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);

const state = {
  screen: 'title',
  returnScreen: 'title',
  showMap: false,
  shotMode: params.has('shot'),
  time: 0,
  world: null,
  player: null,
  run: {
    seed: params.get('seed') || dailySeed(),
    difficulty: DIFFICULTIES[params.get('difficulty')] ? params.get('difficulty') : 'standard',
    floor: 0,
    floorTime: 0,
    floorSteps: 0,
    totalTime: 0,
    totalSteps: 0,
    score: 0,
    scoreAtFloor: 0,
    relics: 0,
    relicsAtFloor: 0,
    stunned: 0,
    flaresUsed: 0,
    deathReason: '',
  },
  tideRemaining: 0,
  message: { text: '', timer: 0 },
  messageCooldown: 0,
  particles: [],
  floaters: [],
  buttons: [],
  pointer: { x: 0, y: 0, down: false, inside: false },
  hoverCell: null,
  hoverPath: [],
  autoPath: [],
  flareFx: null,
  audio: new AtlasAudio(),
  stepSoundTimer: 0,
  oilWarningShown: false,
};

function freshPlayer(world) {
  return {
    x: world.start.x + 0.5,
    y: world.start.y + 0.5,
    cell: { ...world.start },
    facing: { x: 1, y: 0 },
    moving: false,
    walkCycle: 0,
    health: 5,
    maxHealth: 5,
    oil: 100,
    stamina: 100,
    keys: 0,
    flares: 2,
    chalk: 3,
    invuln: 0,
    leverCooldown: 0,
    oilDeathTimer: 0,
  };
}

function say(text, seconds = 3.2) {
  state.message = { text, timer: seconds };
}

function burst(x, y, color, count = 16, speed = 1.8) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const velocity = (0.35 + Math.random() * 0.85) * speed;
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * velocity,
      vy: Math.sin(angle) * velocity - 0.35,
      life: 0.55 + Math.random() * 0.65,
      maxLife: 1.1,
      size: 1.6 + Math.random() * 2.8,
      color,
    });
  }
}

function floater(x, y, text, color = '#ffe9a8') {
  state.floaters.push({ x, y, text, color, life: 1.35, maxLife: 1.35 });
}

function loadFloor(index, options = {}) {
  const previousPlayer = state.player;
  state.run.floor = index;
  state.world = createFloor(index, state.run.seed);
  state.player = freshPlayer(state.world);
  if (previousPlayer && !options.freshInventory) {
    state.player.health = clamp(previousPlayer.health + 1, 1, state.player.maxHealth);
    state.player.oil = clamp(Math.max(previousPlayer.oil, 72), 0, 100);
    state.player.keys = previousPlayer.keys;
    state.player.flares = previousPlayer.flares + 1;
    state.player.chalk = previousPlayer.chalk + 1;
  }
  if (!options.keepRunStats) {
    state.run.floorTime = 0;
    state.run.floorSteps = 0;
  }
  state.run.scoreAtFloor = state.run.score;
  state.run.relicsAtFloor = state.run.relics;
  state.tideRemaining = state.world.spec.tideSeconds * DIFFICULTIES[state.run.difficulty].tideScale;
  state.autoPath = [];
  state.hoverPath = [];
  state.hoverCell = null;
  state.flareFx = null;
  state.oilWarningShown = false;
  revealAround(state.world, state.world.start, 3);
  state.world.trail = [{ ...state.world.start }];
  if (!options.quiet) {
    say(`${state.world.spec.name}: find ${state.world.requiredAstrolabes} astrolabe${state.world.requiredAstrolabes === 1 ? '' : 's'}, then reach the Moon Gate.`, 4.2);
  }
}

function startRun(options = {}) {
  state.run.floor = 0;
  state.run.floorTime = 0;
  state.run.floorSteps = 0;
  state.run.totalTime = 0;
  state.run.totalSteps = 0;
  state.run.score = 0;
  state.run.relics = 0;
  state.run.stunned = 0;
  state.run.flaresUsed = 0;
  state.run.deathReason = '';
  state.player = null;
  loadFloor(0, { freshInventory: true, quiet: options.keepScreen });
  if (!options.keepScreen) state.screen = 'playing';
  state.showMap = false;
}

state.loadFloor = loadFloor;
state.startRun = startRun;

function restartFloor() {
  const floor = state.run.floor;
  state.run.score = state.run.scoreAtFloor;
  state.run.relics = state.run.relicsAtFloor;
  state.player = null;
  loadFloor(floor, { freshInventory: true });
  state.screen = 'playing';
  state.showMap = false;
  say('The page is redrawn. The tide pretends not to notice.', 3);
}

function pathBlocked() {
  const blocked = blockedSet(state.world);
  if (state.player.keys > 0) {
    // A brass gate is a route if you are carrying its answer.
    for (const gate of state.world.gates) {
      if (gate.kind === 'brass' && !gate.open) blocked.delete(keyOf(gate.x, gate.y));
    }
  }
  return blocked;
}

function routeTo(cell) {
  if (!cell || state.world.maze.walls[cell.y]?.[cell.x]) return [];
  return findPath(state.world.maze, state.player.cell, cell, pathBlocked());
}

function solidAt(x, y) {
  const cellX = Math.floor(x);
  const cellY = Math.floor(y);
  if (state.world.maze.walls[cellY]?.[cellX] !== false) return { type: 'wall', x: cellX, y: cellY };
  const gate = gateAt(state.world, cellX, cellY);
  if (gate && !gate.open) return { type: 'gate', gate, x: cellX, y: cellY };
  return null;
}

function tryUnlockGate(gate) {
  if (!gate || gate.open) return true;
  if (gate.kind === 'sluice') {
    if (state.messageCooldown <= 0) {
      say('A sluice gate. Its lever is somewhere in the wet dark.', 2.6);
      state.messageCooldown = 2.6;
    }
    return false;
  }
  if (state.player.keys <= 0) {
    if (state.messageCooldown <= 0) {
      say('Brass gate. It wants a brass key, not optimism.', 2.6);
      state.messageCooldown = 2.6;
    }
    return false;
  }
  state.player.keys--;
  gate.open = true;
  state.run.score += Math.round(120 * DIFFICULTIES[state.run.difficulty].scoreScale);
  state.audio.gate();
  burst(gate.x + 0.5, gate.y + 0.5, '#ffd166', 24, 2.2);
  floater(gate.x + 0.5, gate.y + 0.2, 'GATE OPEN');
  say('The brass gate folds into the wall.', 2.6);
  return true;
}

function collides(x, y) {
  const radius = 0.31;
  const points = [
    [x - radius, y - radius],
    [x + radius, y - radius],
    [x - radius, y + radius],
    [x + radius, y + radius],
    [x, y - radius],
    [x, y + radius],
    [x - radius, y],
    [x + radius, y],
  ];
  for (const [px, py] of points) {
    const solid = solidAt(px, py);
    if (!solid) continue;
    if (solid.type === 'gate' && tryUnlockGate(solid.gate)) continue;
    return true;
  }
  return false;
}

function collectPickup(pickup) {
  pickup.taken = true;
  const difficulty = DIFFICULTIES[state.run.difficulty];
  const addScore = (points) => {
    state.run.score += Math.round(points * difficulty.scoreScale);
  };
  state.audio.pickup(pickup.type);
  burst(pickup.x + 0.5, pickup.y + 0.5, pickup.type === 'astrolabe' ? '#ffd166' : '#b8f7ff', pickup.type === 'astrolabe' ? 34 : 16, 2.1);

  if (pickup.type === 'astrolabe') {
    state.world.foundAstrolabes++;
    addScore(500);
    floater(pickup.x + 0.5, pickup.y, 'ASTROLABE');
    if (state.world.foundAstrolabes >= state.world.requiredAstrolabes) {
      say('The Moon Gate opens. Follow the crescent light!', 4);
      state.audio.bell();
      revealAround(state.world, state.world.exit, 3, false);
    } else {
      say(`Astrolabe recovered (${state.world.foundAstrolabes}/${state.world.requiredAstrolabes}).`, 3.2);
    }
  } else if (pickup.type === 'key') {
    state.player.keys++;
    addScore(90);
    floater(pickup.x + 0.5, pickup.y, '+ KEY');
    say('Brass key pocketed.', 2.2);
  } else if (pickup.type === 'flare') {
    state.player.flares++;
    addScore(60);
    floater(pickup.x + 0.5, pickup.y, '+ FLARE');
  } else if (pickup.type === 'oil') {
    state.player.oil = clamp(state.player.oil + 38, 0, 100);
    addScore(70);
    floater(pickup.x + 0.5, pickup.y, '+ OIL');
    say('Lantern oil topped up. The dark steps back.', 2.4);
  } else if (pickup.type === 'heart') {
    state.player.health = clamp(state.player.health + 1, 0, state.player.maxHealth);
    addScore(100);
    floater(pickup.x + 0.5, pickup.y, '+ HEART', '#ffb3ab');
  } else if (pickup.type === 'chalk') {
    state.player.chalk += 3;
    addScore(50);
    floater(pickup.x + 0.5, pickup.y, '+3 CHALK');
  } else if (pickup.type === 'relic') {
    state.run.relics++;
    addScore(180);
    floater(pickup.x + 0.5, pickup.y, '+180 RELIC', '#b8f7ff');
  }
}

function enterCell(cell) {
  const world = state.world;
  state.player.cell = { ...cell };
  state.run.floorSteps++;
  state.run.totalSteps++;
  const last = world.trail[world.trail.length - 1];
  if (!last || last.x !== cell.x || last.y !== cell.y) world.trail.push({ ...cell });
  revealAround(world, cell, state.player.oil > 18 ? 3 : 2);

  const pickup = pickupAt(world, cell.x, cell.y);
  if (pickup) collectPickup(pickup);

  const lever = leverAt(world, cell.x, cell.y);
  if (lever && state.player.leverCooldown <= 0) {
    lever.on = !lever.on;
    state.player.leverCooldown = 1.1;
    for (const gate of world.gates) {
      if (gate.leverId === lever.id) gate.open = lever.on;
    }
    state.audio.lever();
    burst(cell.x + 0.5, cell.y + 0.5, lever.on ? '#8ff0c8' : '#7bd3ea', 18, 1.7);
    say(lever.on ? 'Somewhere, a sluice gate grinds open.' : 'The sluice gate closes with a wet sigh.', 2.8);
    if (lever.on) state.run.score += Math.round(80 * DIFFICULTIES[state.run.difficulty].scoreScale);
  }

  if (cell.x === world.exit.x && cell.y === world.exit.y) {
    if (world.foundAstrolabes >= world.requiredAstrolabes) completeFloor();
    else if (state.messageCooldown <= 0) {
      say(`The Moon Gate is sealed. ${world.requiredAstrolabes - world.foundAstrolabes} astrolabe${world.requiredAstrolabes - world.foundAstrolabes === 1 ? '' : 's'} still missing.`, 3);
      state.messageCooldown = 3;
    }
  }
}

function completeFloor() {
  const chartedBonus = Math.round(state.world.explored.size * 2);
  const tideBonus = Math.round(Math.max(0, state.tideRemaining) * 4);
  state.run.score += Math.round((chartedBonus + tideBonus) * DIFFICULTIES[state.run.difficulty].scoreScale);
  state.audio.victory();
  burst(state.player.x, state.player.y, '#ffe9a8', 70, 3.2);
  state.screen = state.world.index >= FLOORS.length - 1 ? 'victory' : 'floor-complete';
  state.autoPath = [];
}

function gameOver(reason) {
  if (state.screen === 'game-over') return;
  state.run.deathReason = reason;
  state.screen = 'game-over';
  state.autoPath = [];
  state.audio.hurt();
}

function useFlare() {
  if (state.screen !== 'playing' || state.showMap) return;
  if (state.player.flares <= 0) {
    say('No sun flares left. The wraiths approve.', 2.4);
    return;
  }
  state.player.flares--;
  state.run.flaresUsed++;
  state.flareFx = { x: state.player.x, y: state.player.y, life: 0.9, maxLife: 0.9 };
  revealAround(state.world, state.player.cell, 7, false);
  revealAround(state.world, state.player.cell, 4, true);
  let stunned = 0;
  for (const wraith of state.world.wraiths) {
    const distance = Math.hypot(wraith.x - state.player.x, wraith.y - state.player.y);
    if (distance <= 6.5) {
      wraith.stun = Math.max(wraith.stun, 3.6);
      wraith.alert = 0;
      stunned++;
      burst(wraith.x, wraith.y, '#ffe66d', 18, 2);
    }
  }
  state.run.stunned += stunned;
  state.run.score += stunned * 75;
  state.audio.flare();
  say(stunned ? `Sun flare! ${stunned} wraith${stunned === 1 ? '' : 's'} stunned and the atlas blooms.` : 'Sun flare! The atlas blooms with new ink.', 3);
}

function useChalk() {
  if (state.screen !== 'playing' || state.showMap) return;
  const key = keyOf(state.player.cell.x, state.player.cell.y);
  if (state.world.chalk.has(key)) {
    say('This junction is already chalked.', 2);
    return;
  }
  if (state.player.chalk <= 0) {
    say('No chalk left. Trust the dotted trail.', 2.2);
    return;
  }
  state.player.chalk--;
  state.world.chalk.add(key);
  burst(state.player.x, state.player.y, '#fff8dc', 10, 1.1);
  say('Chalk mark left for the cartographer you will become.', 2.2);
}

function handleAction(action) {
  state.audio.ensure();
  if (action.startsWith('difficulty-')) {
    state.run.difficulty = action.replace('difficulty-', '');
    if (state.screen === 'title') {
      state.player = null;
      loadFloor(0, { freshInventory: true, quiet: true });
    }
    return;
  }

  if (action === 'start' || action === 'play-again') {
    startRun();
    state.audio.bell();
  } else if (action === 'next-floor') {
    loadFloor(state.world.index + 1);
    state.screen = 'playing';
  } else if (action === 'restart' || action === 'restart-floor' || action === 'retry-floor') {
    if (state.screen !== 'title') restartFloor();
  } else if (action === 'pause') {
    if (state.showMap) state.showMap = false;
    else if (state.screen === 'playing') state.screen = 'paused';
    else if (state.screen === 'paused') state.screen = 'playing';
    else if (state.screen === 'help') state.screen = state.returnScreen;
  } else if (action === 'resume') {
    state.screen = 'playing';
  } else if (action === 'help') {
    if (state.screen !== 'help') {
      state.returnScreen = state.screen;
      state.screen = 'help';
    }
  } else if (action === 'close-help') {
    state.screen = state.returnScreen === 'help' ? 'playing' : state.returnScreen;
  } else if (action === 'map') {
    if (state.screen === 'playing') state.showMap = !state.showMap;
  } else if (action === 'close-map') {
    state.showMap = false;
  } else if (action === 'flare') {
    useFlare();
  } else if (action === 'chalk') {
    useChalk();
  } else if (action === 'sound') {
    const muted = state.audio.toggleMute();
    say(muted ? 'Sound off.' : 'Sound on.', 1.6);
  } else if (action === 'title') {
    state.screen = 'title';
    state.showMap = false;
    state.player = null;
    loadFloor(0, { freshInventory: true, quiet: true });
  } else if (action === 'confirm') {
    if (state.screen === 'title') handleAction('start');
    else if (state.screen === 'floor-complete') handleAction('next-floor');
    else if (state.screen === 'victory') handleAction('play-again');
    else if (state.screen === 'game-over') handleAction('retry-floor');
    else if (state.screen === 'paused') handleAction('resume');
    else if (state.screen === 'help') handleAction('close-help');
  }
}

function handlePointer(kind, pointer) {
  state.pointer = pointer;
  if (kind === 'move') {
    state.hoverCell = pointToCell(state, pointer);
    state.hoverPath = state.screen === 'playing' && !state.showMap && state.hoverCell ? routeTo(state.hoverCell) : [];
    return;
  }
  if (kind !== 'down') return;
  state.audio.ensure();

  const button = [...state.buttons].reverse().find((item) => (
    pointer.x >= item.x && pointer.x <= item.x + item.w && pointer.y >= item.y && pointer.y <= item.y + item.h
  ));
  if (button) {
    handleAction(button.id);
    return;
  }

  if (state.screen !== 'playing' || state.showMap) return;
  const cell = pointToCell(state, pointer);
  if (!cell) return;
  const gate = gateAt(state.world, cell.x, cell.y);
  if (gate && !gate.open) {
    const adjacent = Math.abs(cell.x - state.player.cell.x) + Math.abs(cell.y - state.player.cell.y) === 1;
    if (adjacent) {
      tryUnlockGate(gate);
      return;
    }
  }
  const path = routeTo(cell);
  if (path.length > 1) {
    state.autoPath = path.slice(1);
    burst(cell.x + 0.5, cell.y + 0.5, '#ffd166', 8, 1.1);
  } else if (path.length === 1) {
    state.autoPath = [];
  } else {
    say('No charted route there — a gate or wall disagrees.', 2.2);
  }
}

const input = new Input(canvas, handleAction, handlePointer);

function updatePlayer(dt) {
  const player = state.player;
  const manual = input.direction();
  let direction = manual;
  let speed = 3.55;

  if (manual.x || manual.y) {
    state.autoPath = [];
  } else if (state.autoPath.length) {
    const target = state.autoPath[0];
    const dx = target.x + 0.5 - player.x;
    const dy = target.y + 0.5 - player.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 0.08) {
      state.autoPath.shift();
    } else {
      direction = { x: dx / distance, y: dy / distance };
      speed = 3.35;
    }
  }

  const inFlood = state.world.flooded.has(keyOf(player.cell.x, player.cell.y));
  const sprinting = input.sprinting && player.stamina > 1 && (direction.x || direction.y);
  if (sprinting) {
    speed *= 1.48;
    player.stamina = clamp(player.stamina - dt * 24, 0, 100);
  } else {
    player.stamina = clamp(player.stamina + dt * 15, 0, 100);
  }
  if (inFlood) speed *= 0.68;

  player.moving = Boolean(direction.x || direction.y);
  if (player.moving) {
    player.facing = { x: direction.x, y: direction.y };
    player.walkCycle += dt * (sprinting ? 13 : 9);
    const nextX = player.x + direction.x * speed * dt;
    const nextY = player.y + direction.y * speed * dt;
    if (!collides(nextX, player.y)) player.x = nextX;
    if (!collides(player.x, nextY)) player.y = nextY;

    state.stepSoundTimer -= dt;
    if (state.stepSoundTimer <= 0) {
      state.audio.step(inFlood);
      state.stepSoundTimer = sprinting ? 0.24 : 0.34;
      if (inFlood) burst(player.x, player.y + 0.28, '#7bd3ea', 3, 0.7);
    }
  }

  const cell = { x: Math.floor(player.x), y: Math.floor(player.y) };
  if (cell.x !== player.cell.x || cell.y !== player.cell.y) enterCell(cell);
  player.invuln = Math.max(0, player.invuln - dt);
  player.leverCooldown = Math.max(0, player.leverCooldown - dt);
}

function updateWraiths(dt) {
  const difficulty = DIFFICULTIES[state.run.difficulty];
  for (const wraith of state.world.wraiths) {
    wraith.phase += dt;
    if (wraith.stun > 0) {
      wraith.stun -= dt;
      continue;
    }
    const distanceToPlayer = Math.hypot(wraith.x - state.player.x, wraith.y - state.player.y);
    const sensesPlayer = distanceToPlayer < 7.5 || state.world.explored.has(keyOf(Math.floor(wraith.x), Math.floor(wraith.y)));
    wraith.alert = clamp(wraith.alert + dt * (sensesPlayer ? 0.75 : -0.22), 0, 1);
    wraith.pathTimer -= dt;

    if (wraith.pathTimer <= 0 || !wraith.path.length) {
      wraith.pathTimer = 0.55 + Math.random() * 0.35;
      const from = { x: Math.floor(wraith.x), y: Math.floor(wraith.y) };
      let target = state.player.cell;
      if (wraith.alert < 0.35) {
        const options = state.world.pickups.filter((pickup) => !pickup.taken);
        target = options.length ? options[Math.floor(Math.random() * options.length)] : state.world.exit;
      }
      wraith.path = findPath(state.world.maze, from, target, blockedSet(state.world, { forPlayer: false })).slice(1);
      if (wraith.alert > 0.72 && distanceToPlayer < 5 && Math.random() < 0.08) state.audio.wraith();
    }

    const target = wraith.path[0];
    if (target) {
      const dx = target.x + 0.5 - wraith.x;
      const dy = target.y + 0.5 - wraith.y;
      const distance = Math.hypot(dx, dy);
      const speed = wraith.speed * difficulty.wraithScale * (0.72 + wraith.alert * 0.55) * (1 + state.world.tideLevel * 0.08);
      if (distance < 0.06) {
        wraith.path.shift();
        wraith.cell = { ...target };
      } else {
        wraith.x += (dx / distance) * speed * dt;
        wraith.y += (dy / distance) * speed * dt;
      }
    }

    if (distanceToPlayer < 0.58 && state.player.invuln <= 0) {
      state.player.health--;
      state.player.invuln = 1.7;
      state.player.oil = clamp(state.player.oil - 9, 0, 100);
      const dx = state.player.x - wraith.x;
      const dy = state.player.y - wraith.y;
      const length = Math.hypot(dx, dy) || 1;
      const knockX = state.player.x + (dx / length) * 0.72;
      const knockY = state.player.y + (dy / length) * 0.72;
      if (!collides(knockX, state.player.y)) state.player.x = knockX;
      if (!collides(state.player.x, knockY)) state.player.y = knockY;
      burst(state.player.x, state.player.y, '#ff8a7a', 24, 2.2);
      floater(state.player.x, state.player.y - 0.5, '-1 HEART', '#ffb3ab');
      state.audio.hurt();
      say('A tide wraith drinks the lantern light!', 2.8);
      if (state.player.health <= 0) gameOver('The wraiths folded your map into the water.');
    }
  }
}

function spreadFlood() {
  const world = state.world;
  const additions = [];
  for (const key of world.flooded) {
    const [x, y] = key.split(',').map(Number);
    for (const dir of [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }]) {
      const nx = x + dir.x;
      const ny = y + dir.y;
      if (!world.maze.walls[ny]?.[nx] && !world.flooded.has(keyOf(nx, ny)) && Math.random() < 0.34) {
        additions.push(keyOf(nx, ny));
      }
    }
  }
  additions.slice(0, 14 + world.tideLevel * 5).forEach((key) => world.flooded.add(key));
}

function updateTideAndOil(dt) {
  const difficulty = DIFFICULTIES[state.run.difficulty];
  state.tideRemaining -= dt;
  if (state.tideRemaining <= 0) {
    state.world.tideLevel++;
    state.tideRemaining = state.world.spec.tideSeconds * difficulty.tideScale * Math.max(0.48, 0.82 - state.world.tideLevel * 0.07);
    spreadFlood();
    state.audio.bell();
    say(`Tide bell! Floodwater spreads (rise ${state.world.tideLevel}).`, 3.6);
    burst(state.player.x, state.player.y, '#7bd3ea', 26, 2.4);
  }

  const inFlood = state.world.flooded.has(keyOf(state.player.cell.x, state.player.cell.y));
  state.player.oil = clamp(state.player.oil - dt * difficulty.oilScale * (inFlood ? 1.15 : 0.52), 0, 100);
  if (state.player.oil < 25 && !state.oilWarningShown) {
    state.oilWarningShown = true;
    say('Lantern oil is low. Find a blue flask.', 3);
  }
  if (state.player.oil <= 0) {
    state.player.oilDeathTimer += dt;
    if (state.player.oilDeathTimer > 7) gameOver('The lantern went out, and the atlas closed itself.');
  } else {
    state.player.oilDeathTimer = 0;
  }
}

function updateFx(dt) {
  for (const particle of state.particles) {
    particle.life -= dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += dt * 1.15;
  }
  state.particles = state.particles.filter((particle) => particle.life > 0);
  for (const floaterItem of state.floaters) floaterItem.life -= dt;
  state.floaters = state.floaters.filter((floaterItem) => floaterItem.life > 0);
  if (state.flareFx && !state.shotMode) {
    state.flareFx.life -= dt;
    if (state.flareFx.life <= 0) state.flareFx = null;
  }
  if (state.message.timer > 0 && !state.shotMode) state.message.timer -= dt;
  state.messageCooldown = Math.max(0, state.messageCooldown - dt);
}

function update(dt) {
  state.time += dt;
  updateFx(dt);
  state.audio.update(dt);
  if (state.shotMode) return;
  if (state.screen !== 'playing' || state.showMap) return;
  state.run.floorTime += dt;
  state.run.totalTime += dt;
  updatePlayer(dt);
  if (state.screen !== 'playing') return;
  updateWraiths(dt);
  updateTideAndOil(dt);
}

function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - frame.last) / 1000 || 0));
  frame.last = now;
  update(dt);
  drawGame(ctx, state);
  requestAnimationFrame(frame);
}
frame.last = performance.now();

loadFloor(0, { freshInventory: true, quiet: true });
state.screen = 'title';
if (params.has('shot')) applyShot(state, params.get('shot') || 'cover');
window.__LANTERNBOUND__ = { state, mazeGeometry, startRun, loadFloor };
requestAnimationFrame(frame);
