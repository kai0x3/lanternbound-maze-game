// overlays.js — title, help, pause, descent summaries and the full atlas.

import { DIFFICULTIES, VIEW, formatTime } from './config.js';
import { drawAtlas } from './atlas.js';
import { drawAstrolabe, drawButton, drawFlare, drawKey, label, panel, wrappedText } from './draw.js';
import { exploredRatio } from './world.js';

function shade(ctx, alpha = 0.58) {
  ctx.fillStyle = `rgba(3,12,20,${alpha})`;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function statBlock(ctx, x, y, title, value, palette) {
  label(ctx, title, x, y, { size: 13, weight: 800, color: 'rgba(255,244,214,0.68)', align: 'center', spacing: 1 });
  label(ctx, value, x, y + 30, { size: 27, weight: 900, color: palette.ink, align: 'center' });
}

function drawTitle(ctx, state) {
  const palette = state.world.spec.palette;
  shade(ctx, 0.34);
  panel(ctx, 238, 58, 804, 604, 'rgba(5,22,34,0.88)', 'rgba(255,209,102,0.72)', 28);

  drawAstrolabe(ctx, 640, 132, 74, state.time);
  label(ctx, 'LANTERNBOUND', 640, 205, { size: 64, weight: 900, color: '#fff0bd', align: 'center', spacing: 3 });
  label(ctx, 'THE SUNKEN ATLAS', 640, 248, { size: 25, weight: 800, color: palette.accent, align: 'center', spacing: 5 });
  wrappedText(
    ctx,
    'Map a flooded labyrinth by lantern light. Recover the brass astrolabes, outwit the tide wraiths, and ink every corridor before the water takes the page.',
    640,
    292,
    650,
    27,
    { size: 19, weight: 600, color: '#f7ead0', align: 'center' },
  );

  const features = [
    ['5', 'descents'],
    ['3', 'tools that reroute you'],
    ['1', 'map drawn by walking'],
  ];
  features.forEach(([big, small], index) => {
    const x = 405 + index * 235;
    label(ctx, big, x, 374, { size: 38, weight: 900, color: palette.accent, align: 'center' });
    label(ctx, small, x, 405, { size: 14, weight: 700, color: 'rgba(255,244,214,0.78)', align: 'center' });
  });

  label(ctx, 'CHOOSE THE TIDE', 640, 452, { size: 14, weight: 900, color: 'rgba(255,244,214,0.7)', align: 'center', spacing: 2 });
  Object.entries(DIFFICULTIES).forEach(([id, difficulty], index) => {
    drawButton(ctx, state, {
      id: `difficulty-${id}`,
      label: difficulty.label,
      x: 405 + index * 160,
      y: 474,
      w: 140,
      h: 44,
      size: 17,
    }, palette, state.run.difficulty === id);
  });

  drawButton(ctx, state, {
    id: 'start',
    label: 'BEGIN THE DESCENT  →',
    x: 470,
    y: 540,
    w: 340,
    h: 58,
    size: 21,
  }, palette, true);
  label(ctx, 'WASD / arrows or click a corridor  •  SPACE flare  •  C chalk  •  M atlas', 640, 630, {
    size: 15,
    weight: 700,
    color: 'rgba(255,244,214,0.78)',
    align: 'center',
  });
}

function drawHelp(ctx, state) {
  const palette = state.world.spec.palette;
  shade(ctx, 0.66);
  panel(ctx, 250, 74, 780, 572, 'rgba(5,22,34,0.94)', 'rgba(255,209,102,0.72)', 26);
  label(ctx, 'CARTOGRAPHER’S FIELD NOTES', 640, 122, { size: 31, weight: 900, color: '#fff0bd', align: 'center', spacing: 1 });
  const rows = [
    ['Move', 'WASD, arrow keys, or click any corridor to chart a route there.'],
    ['Moon Gate', 'The glowing exit stays sealed until every brass astrolabe on the floor is found.'],
    ['Atlas', 'Explored corridors ink themselves onto the parchment. Flares reveal more.'],
    ['Sun flare', 'SPACE: stuns wraiths and charts a wide circle around you.'],
    ['Chalk', 'C: mark a junction. Your dotted trail already remembers wrong turns.'],
    ['Gates', 'Brass keys open barred shortcuts. Levers work the sluice gates.'],
    ['Tide', 'When the tide bell empties, floodwater spreads and wraiths quicken.'],
    ['Lantern', 'Oil is light and life. Flooded cells slow you and drink it faster.'],
  ];
  rows.forEach(([title, body], index) => {
    const y = 176 + index * 48;
    label(ctx, title, 330, y, { size: 18, weight: 900, color: palette.accent });
    wrappedText(ctx, body, 470, y, 470, 21, { size: 16, weight: 600, color: '#f7ead0' });
  });
  drawButton(ctx, state, { id: 'close-help', label: 'BACK TO THE MAZE', x: 490, y: 578, w: 300, h: 48, size: 18 }, palette, true);
}

function drawPause(ctx, state) {
  const palette = state.world.spec.palette;
  shade(ctx, 0.62);
  panel(ctx, 410, 190, 460, 340, 'rgba(5,22,34,0.94)', 'rgba(255,209,102,0.72)', 26);
  label(ctx, 'THE LANTERN RESTS', 640, 248, { size: 34, weight: 900, color: '#fff0bd', align: 'center' });
  label(ctx, `${state.world.spec.name}  •  ${formatTime(state.run.floorTime)}  •  ${state.run.floorSteps} steps`, 640, 292, {
    size: 17, weight: 700, color: 'rgba(255,244,214,0.82)', align: 'center',
  });
  drawButton(ctx, state, { id: 'resume', label: 'RESUME', x: 490, y: 336, w: 300, h: 52, size: 19 }, palette, true);
  drawButton(ctx, state, { id: 'restart-floor', label: 'RESTART FLOOR', x: 490, y: 402, w: 300, h: 48, size: 17 }, palette);
  drawButton(ctx, state, { id: 'help', label: 'FIELD NOTES', x: 490, y: 462, w: 300, h: 48, size: 17 }, palette);
}

function drawSummary(ctx, state, victory = false) {
  const palette = state.world.spec.palette;
  const world = state.world;
  shade(ctx, victory ? 0.42 : 0.52);
  panel(ctx, 270, 92, 740, 536, 'rgba(5,22,34,0.92)', 'rgba(255,209,102,0.78)', 28);
  drawAstrolabe(ctx, 640, 158, 62, state.time);
  label(ctx, victory ? 'THE ATLAS IS WHOLE' : 'PAGE COMPLETE', 640, 222, {
    size: 43, weight: 900, color: '#fff0bd', align: 'center', spacing: 1,
  });
  label(ctx, victory ? 'You walked out of the book, and the tide kept the margin.' : `${world.spec.name} is inked. The next stair is already wet.`, 640, 262, {
    size: 18, weight: 650, color: 'rgba(255,244,214,0.86)', align: 'center',
  });

  statBlock(ctx, 420, 322, 'TIME', formatTime(state.run.floorTime), palette);
  statBlock(ctx, 565, 322, 'STEPS', String(state.run.floorSteps), palette);
  statBlock(ctx, 710, 322, 'CHARTED', `${Math.round(exploredRatio(world) * 100)}%`, palette);
  statBlock(ctx, 855, 322, 'SCORE', state.run.score.toLocaleString('en-US'), palette);

  label(ctx, `Relics recovered ${state.run.relics}   •   Wraiths stunned ${state.run.stunned}   •   Flares lit ${state.run.flaresUsed}`, 640, 414, {
    size: 17, weight: 750, color: '#f7ead0', align: 'center',
  });
  label(ctx, victory ? `Campaign time ${formatTime(state.run.totalTime)}  •  ${state.run.totalSteps} steps  •  ${DIFFICULTIES[state.run.difficulty].label}` : `Descent ${world.index + 1} of 5  •  ${DIFFICULTIES[state.run.difficulty].label} tide`, 640, 448, {
    size: 16, weight: 700, color: 'rgba(255,244,214,0.72)', align: 'center',
  });

  drawButton(ctx, state, {
    id: victory ? 'play-again' : 'next-floor',
    label: victory ? 'DRAW A NEW ATLAS' : 'DESCEND TO THE NEXT PAGE  →',
    x: 450,
    y: 500,
    w: 380,
    h: 58,
    size: 20,
  }, palette, true);
}

function drawGameOver(ctx, state) {
  const palette = state.world.spec.palette;
  shade(ctx, 0.68);
  panel(ctx, 330, 150, 620, 420, 'rgba(24,8,18,0.94)', 'rgba(255,107,107,0.78)', 28);
  drawFlare(ctx, 640, 220, 58, state.time);
  label(ctx, 'THE PAGE DROWNED', 640, 282, { size: 42, weight: 900, color: '#ffd9d2', align: 'center' });
  wrappedText(ctx, state.run.deathReason || 'The lantern went out, and the labyrinth kept its secret.', 640, 326, 500, 25, {
    size: 18, weight: 650, color: '#f7ead0', align: 'center',
  });
  label(ctx, `${Math.round(exploredRatio(state.world) * 100)}% charted  •  ${state.run.floorSteps} steps  •  ${formatTime(state.run.floorTime)}`, 640, 386, {
    size: 17, weight: 800, color: palette.ink, align: 'center',
  });
  drawButton(ctx, state, { id: 'retry-floor', label: 'RELIGHT AND RETRY', x: 465, y: 438, w: 350, h: 56, size: 20 }, palette, true);
  drawButton(ctx, state, { id: 'title', label: 'RETURN TO TITLE', x: 505, y: 508, w: 270, h: 44, size: 16 }, palette);
}

function drawFullMap(ctx, state) {
  shade(ctx, 0.58);
  drawAtlas(ctx, state, { x: 190, y: 58, w: 900, h: 604 }, { large: true });
  const palette = state.world.spec.palette;
  drawButton(ctx, state, { id: 'close-map', label: 'CLOSE ATLAS  (M)', x: 520, y: 676, w: 240, h: 36, size: 15 }, palette, true);
}

export function drawOverlay(ctx, state) {
  if (state.showMap) {
    drawFullMap(ctx, state);
    return;
  }
  if (state.screen === 'title') drawTitle(ctx, state);
  else if (state.screen === 'help') drawHelp(ctx, state);
  else if (state.screen === 'paused') drawPause(ctx, state);
  else if (state.screen === 'floor-complete') drawSummary(ctx, state, false);
  else if (state.screen === 'victory') drawSummary(ctx, state, true);
  else if (state.screen === 'game-over') drawGameOver(ctx, state);
}

export function drawObjectiveIcons(ctx, state, x, y) {
  const world = state.world;
  for (let i = 0; i < world.requiredAstrolabes; i++) {
    drawAstrolabe(ctx, x + i * 38, y, 30, state.time, i >= world.foundAstrolabes);
  }
  if (state.player.keys > 0) drawKey(ctx, x + world.requiredAstrolabes * 38 + 24, y, 30);
}
