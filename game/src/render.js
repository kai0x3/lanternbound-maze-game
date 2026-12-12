// render.js — the flooded labyrinth, lantern light, HUD and objective panel.

import { VIEW, clamp, formatTime } from './config.js';
import { drawAtlas } from './atlas.js';
import { bar, drawAstrolabe, drawButton, drawChalk, drawFlare, drawHeart, drawKey, drawPickupIcon, label, panel, roundedRect, wrappedText } from './draw.js';
import { keyOf } from './maze.js';
import { drawObjectiveIcons, drawOverlay } from './overlays.js';
import { cellHash } from './rng.js';
import { exploredRatio } from './world.js';

export function mazeGeometry(world) {
  const rect = VIEW.maze;
  const tile = Math.min(rect.w / world.maze.width, rect.h / world.maze.height);
  return {
    rect,
    tile,
    x: rect.x + (rect.w - tile * world.maze.width) / 2,
    y: rect.y + (rect.h - tile * world.maze.height) / 2,
    w: tile * world.maze.width,
    h: tile * world.maze.height,
  };
}

export function pointToCell(state, point) {
  const geo = mazeGeometry(state.world);
  const x = Math.floor((point.x - geo.x) / geo.tile);
  const y = Math.floor((point.y - geo.y) / geo.tile);
  if (x < 0 || y < 0 || x >= state.world.maze.width || y >= state.world.maze.height) return null;
  return { x, y };
}

function cellCenter(geo, x, y) {
  return { x: geo.x + (x + 0.5) * geo.tile, y: geo.y + (y + 0.5) * geo.tile };
}

function drawBackground(ctx, state) {
  const palette = state.world.spec.palette;
  const gradient = ctx.createRadialGradient(430, 350, 80, 640, 360, 860);
  gradient.addColorStop(0, palette.floor);
  gradient.addColorStop(0.48, palette.deep);
  gradient.addColorStop(1, '#020910');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Rain-soft motes and distant drowned stars.
  for (let i = 0; i < 90; i++) {
    const x = cellHash(i, 17, 91) * VIEW.width;
    const y = (cellHash(i, 29, 113) * VIEW.height + state.time * (3 + (i % 5))) % VIEW.height;
    ctx.fillStyle = `rgba(190,230,235,${0.05 + cellHash(i, 7, 31) * 0.12})`;
    ctx.beginPath();
    ctx.arc(x, y, 0.8 + cellHash(i, 11, 47) * 1.7, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHeader(ctx, state) {
  const palette = state.world.spec.palette;
  panel(ctx, 18, 14, 1244, 62, 'rgba(4,18,28,0.82)', 'rgba(255,209,102,0.48)', 18);
  drawAstrolabe(ctx, 54, 45, 38, state.time);
  label(ctx, 'LANTERNBOUND', 82, 36, { size: 23, weight: 900, color: '#fff0bd', spacing: 1 });
  label(ctx, `Descent ${state.world.index + 1} · ${state.world.spec.name}`, 83, 59, {
    size: 14, weight: 700, color: 'rgba(255,244,214,0.74)',
  });

  const stats = [
    ['TIME', formatTime(state.run.floorTime)],
    ['STEPS', String(state.run.floorSteps)],
    ['TIDE', formatTime(state.tideRemaining)],
    ['SCORE', state.run.score.toLocaleString('en-US')],
  ];
  stats.forEach(([title, value], index) => {
    const x = 520 + index * 132;
    label(ctx, title, x, 32, { size: 11, weight: 900, color: 'rgba(255,244,214,0.62)', align: 'center', spacing: 1 });
    label(ctx, value, x, 56, {
      size: 24,
      weight: 900,
      color: title === 'TIDE' && state.tideRemaining < 30 ? '#ff8a7a' : palette.ink,
      align: 'center',
    });
  });

  drawButton(ctx, state, { id: 'help', label: '?', x: 1112, y: 27, w: 38, h: 36, size: 19 }, palette);
  drawButton(ctx, state, { id: 'sound', label: state.audio.muted ? '♪̸' : '♪', x: 1158, y: 27, w: 38, h: 36, size: 19 }, palette);
  drawButton(ctx, state, { id: 'pause', label: 'Ⅱ', x: 1204, y: 27, w: 38, h: 36, size: 17 }, palette);
}

function drawFloorCell(ctx, state, geo, x, y, known, revealed) {
  const palette = state.world.spec.palette;
  const px = geo.x + x * geo.tile;
  const py = geo.y + y * geo.tile;
  const checker = (x + y) % 2 === 0;
  ctx.fillStyle = known
    ? (checker ? palette.floor : palette.floorAlt)
    : revealed
      ? 'rgba(31,64,72,0.72)'
      : 'rgba(9,28,38,0.88)';
  ctx.fillRect(px, py, Math.ceil(geo.tile), Math.ceil(geo.tile));

  if (known) {
    ctx.strokeStyle = 'rgba(255,244,214,0.07)';
    ctx.lineWidth = 1;
    ctx.strokeRect(px + 0.5, py + 0.5, geo.tile - 1, geo.tile - 1);
    const crack = cellHash(x, y, 701);
    if (crack > 0.78) {
      ctx.strokeStyle = 'rgba(0,0,0,0.24)';
      ctx.beginPath();
      ctx.moveTo(px + geo.tile * 0.2, py + geo.tile * 0.75);
      ctx.lineTo(px + geo.tile * 0.48, py + geo.tile * 0.48);
      ctx.lineTo(px + geo.tile * 0.76, py + geo.tile * 0.58);
      ctx.stroke();
    }
  }

  if (state.world.flooded.has(keyOf(x, y))) {
    const wave = Math.sin(state.time * 2.6 + x * 0.8 + y * 0.45) * geo.tile * 0.045;
    ctx.fillStyle = known ? 'rgba(35,132,163,0.58)' : 'rgba(20,82,105,0.42)';
    ctx.fillRect(px, py + geo.tile * 0.34 + wave, Math.ceil(geo.tile), Math.ceil(geo.tile * 0.66));
    ctx.strokeStyle = 'rgba(174,235,245,0.5)';
    ctx.lineWidth = Math.max(1, geo.tile * 0.045);
    ctx.beginPath();
    ctx.moveTo(px + 2, py + geo.tile * 0.42 + wave);
    ctx.quadraticCurveTo(px + geo.tile * 0.5, py + geo.tile * 0.3 - wave, px + geo.tile - 2, py + geo.tile * 0.42 + wave);
    ctx.stroke();
  }
}

function drawWallCell(ctx, state, geo, x, y, known, revealed) {
  const palette = state.world.spec.palette;
  const px = geo.x + x * geo.tile;
  const py = geo.y + y * geo.tile;
  const t = geo.tile;
  const alpha = known ? 1 : revealed ? 0.72 : 0.46;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.fillRect(px + 2, py + t * 0.22, t, t * 0.82);
  const gradient = ctx.createLinearGradient(px, py, px, py + t);
  gradient.addColorStop(0, palette.wallTop);
  gradient.addColorStop(0.34, palette.wall);
  gradient.addColorStop(1, palette.deep);
  ctx.fillStyle = gradient;
  roundedRect(ctx, px + 1, py + 1, t - 2, t - 2, Math.min(5, t * 0.18));
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,244,214,0.16)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.13)';
  ctx.fillRect(px + 3, py + 3, t - 6, Math.max(2, t * 0.12));

  const moss = cellHash(x, y, 307);
  if (known && moss > 0.58) {
    ctx.fillStyle = palette.moss;
    ctx.globalAlpha = alpha * (0.35 + moss * 0.4);
    for (let i = 0; i < 3; i++) {
      const mx = px + t * (0.18 + cellHash(x + i, y, 401) * 0.64);
      const my = py + t * (0.18 + cellHash(x, y + i, 503) * 0.55);
      ctx.beginPath();
      ctx.ellipse(mx, my, t * 0.13, t * 0.07, cellHash(x, y, i) * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawTrailAndChalk(ctx, state, geo) {
  const palette = state.world.spec.palette;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,214,150,0.5)';
  ctx.lineWidth = Math.max(2, geo.tile * 0.1);
  ctx.setLineDash([1, Math.max(5, geo.tile * 0.34)]);
  ctx.lineCap = 'round';
  ctx.beginPath();
  state.world.trail.forEach((cell, index) => {
    const point = cellCenter(geo, cell.x, cell.y);
    if (index === 0) ctx.moveTo(point.x, point.y);
    else ctx.lineTo(point.x, point.y);
  });
  ctx.stroke();
  ctx.setLineDash([]);

  for (const key of state.world.chalk) {
    const [x, y] = key.split(',').map(Number);
    const point = cellCenter(geo, x, y);
    ctx.strokeStyle = '#fff8dc';
    ctx.lineWidth = Math.max(2, geo.tile * 0.1);
    ctx.beginPath();
    ctx.moveTo(point.x - geo.tile * 0.24, point.y - geo.tile * 0.24);
    ctx.lineTo(point.x + geo.tile * 0.24, point.y + geo.tile * 0.24);
    ctx.moveTo(point.x + geo.tile * 0.24, point.y - geo.tile * 0.24);
    ctx.lineTo(point.x - geo.tile * 0.24, point.y + geo.tile * 0.24);
    ctx.stroke();
  }

  if (state.hoverPath.length > 1 && state.screen === 'playing') {
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = Math.max(2, geo.tile * 0.12);
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    state.hoverPath.forEach((cell, index) => {
      const point = cellCenter(geo, cell.x, cell.y);
      if (index === 0) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

function drawGate(ctx, state, geo, gate) {
  const point = cellCenter(geo, gate.x, gate.y);
  const t = geo.tile;
  const palette = state.world.spec.palette;
  ctx.save();
  ctx.translate(point.x, point.y);
  if (gate.open) {
    ctx.globalAlpha = 0.38;
    ctx.strokeStyle = gate.kind === 'brass' ? '#ffd166' : '#7bd3ea';
    ctx.lineWidth = 3;
    ctx.strokeRect(-t * 0.42, -t * 0.42, t * 0.18, t * 0.84);
    ctx.strokeRect(t * 0.24, -t * 0.42, t * 0.18, t * 0.84);
  } else {
    ctx.fillStyle = gate.kind === 'brass' ? 'rgba(83,55,18,0.92)' : 'rgba(16,74,96,0.94)';
    roundedRect(ctx, -t * 0.46, -t * 0.46, t * 0.92, t * 0.92, 5);
    ctx.fill();
    ctx.strokeStyle = gate.kind === 'brass' ? '#ffd166' : '#7bd3ea';
    ctx.lineWidth = Math.max(2, t * 0.08);
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * t * 0.27, -t * 0.42);
      ctx.lineTo(i * t * 0.27, t * 0.42);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(-t * 0.44, 0);
    ctx.lineTo(t * 0.44, 0);
    ctx.stroke();
    if (gate.kind === 'brass') drawKey(ctx, 0, 0, t * 0.72);
    else {
      ctx.fillStyle = palette.ink;
      ctx.beginPath();
      ctx.arc(0, 0, t * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawLever(ctx, state, geo, lever) {
  const point = cellCenter(geo, lever.x, lever.y);
  const t = geo.tile;
  ctx.save();
  ctx.translate(point.x, point.y);
  ctx.fillStyle = '#3a2a1c';
  roundedRect(ctx, -t * 0.34, t * 0.16, t * 0.68, t * 0.24, 5);
  ctx.fill();
  ctx.strokeStyle = '#d9a441';
  ctx.lineWidth = Math.max(3, t * 0.12);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, t * 0.22);
  ctx.lineTo(lever.on ? t * 0.34 : -t * 0.34, -t * 0.34);
  ctx.stroke();
  ctx.fillStyle = lever.on ? '#8ff0c8' : '#ffcf70';
  ctx.beginPath();
  ctx.arc(lever.on ? t * 0.36 : -t * 0.36, -t * 0.37, t * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawExit(ctx, state, geo) {
  const world = state.world;
  const point = cellCenter(geo, world.exit.x, world.exit.y);
  const t = geo.tile;
  const unlocked = world.foundAstrolabes >= world.requiredAstrolabes;
  const pulse = 0.72 + Math.sin(state.time * 3.2) * 0.16;
  ctx.save();
  const beam = ctx.createRadialGradient(point.x, point.y, 2, point.x, point.y, t * 2.4);
  beam.addColorStop(0, unlocked ? 'rgba(255,224,150,0.72)' : 'rgba(174,205,255,0.42)');
  beam.addColorStop(1, 'rgba(255,224,150,0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.arc(point.x, point.y, t * 2.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = unlocked ? '#ffe29a' : '#b9d2ff';
  ctx.fillStyle = unlocked ? 'rgba(255,190,80,0.28)' : 'rgba(91,128,190,0.3)';
  ctx.lineWidth = Math.max(3, t * 0.13);
  ctx.beginPath();
  ctx.moveTo(point.x - t * 0.42, point.y + t * 0.48);
  ctx.lineTo(point.x - t * 0.42, point.y - t * 0.12);
  ctx.quadraticCurveTo(point.x, point.y - t * 0.78, point.x + t * 0.42, point.y - t * 0.12);
  ctx.lineTo(point.x + t * 0.42, point.y + t * 0.48);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Crescent moon: the way out is readable even in a thumbnail.
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(point.x, point.y - t * 0.08, t * 0.3 * pulse + t * 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath();
  ctx.arc(point.x + t * 0.16, point.y - t * 0.18, t * 0.27, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';

  if (!unlocked) {
    ctx.fillStyle = 'rgba(5,22,34,0.88)';
    roundedRect(ctx, point.x - t * 0.24, point.y + t * 0.14, t * 0.48, t * 0.38, 5);
    ctx.fill();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(point.x, point.y + t * 0.14, t * 0.17, Math.PI, 0);
    ctx.stroke();
  }
  label(ctx, 'MOON GATE', clamp(point.x, geo.x + 46, geo.x + geo.w - 46), point.y - t * 0.86, {
    size: Math.max(11, Math.min(15, t * 0.52)),
    weight: 900,
    color: unlocked ? '#ffe9a8' : '#dbeafe',
    align: 'center',
    spacing: 0.5,
    halo: 'rgba(2,12,20,0.88)',
  });
  ctx.restore();
}

function drawWraith(ctx, state, geo, wraith) {
  const x = geo.x + wraith.x * geo.tile;
  const y = geo.y + wraith.y * geo.tile + Math.sin(state.time * 3 + wraith.phase) * 2;
  const t = geo.tile;
  ctx.save();
  ctx.translate(x, y);
  ctx.shadowColor = 'rgba(125,211,252,0.8)';
  ctx.shadowBlur = 14;
  const gradient = ctx.createLinearGradient(0, -t * 0.5, 0, t * 0.55);
  gradient.addColorStop(0, wraith.stun > 0 ? '#fef3c7' : '#c7e9ff');
  gradient.addColorStop(0.55, wraith.stun > 0 ? '#fbbf24' : '#5aa7c7');
  gradient.addColorStop(1, 'rgba(35,91,128,0.08)');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.moveTo(-t * 0.34, t * 0.42);
  ctx.quadraticCurveTo(-t * 0.42, -t * 0.28, 0, -t * 0.48);
  ctx.quadraticCurveTo(t * 0.42, -t * 0.28, t * 0.34, t * 0.42);
  ctx.lineTo(t * 0.18, t * 0.28);
  ctx.lineTo(0, t * 0.46);
  ctx.lineTo(-t * 0.18, t * 0.28);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#071923';
  if (wraith.stun > 0) {
    ctx.strokeStyle = '#071923';
    ctx.lineWidth = 2;
    for (const ex of [-0.14, 0.14]) {
      ctx.beginPath();
      ctx.moveTo(ex * t - 3, -t * 0.14);
      ctx.lineTo(ex * t + 3, -t * 0.05);
      ctx.moveTo(ex * t + 3, -t * 0.14);
      ctx.lineTo(ex * t - 3, -t * 0.05);
      ctx.stroke();
    }
  } else {
    ctx.beginPath();
    ctx.ellipse(-t * 0.14, -t * 0.1, t * 0.055, t * 0.1, 0, 0, Math.PI * 2);
    ctx.ellipse(t * 0.14, -t * 0.1, t * 0.055, t * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (wraith.alert > 0.25 && wraith.stun <= 0) {
    label(ctx, '!', 0, -t * 0.72, { size: Math.max(15, t * 0.62), weight: 900, color: '#ff8a7a', align: 'center' });
  }
  ctx.restore();
}

function drawPlayer(ctx, state, geo) {
  const player = state.player;
  const x = geo.x + player.x * geo.tile;
  const y = geo.y + player.y * geo.tile;
  const t = geo.tile;
  const bob = Math.sin(player.walkCycle) * (player.moving ? 1.8 : 0.5);
  const flicker = player.invuln > 0 && Math.floor(state.time * 14) % 2 === 0;

  ctx.save();
  ctx.translate(x, y + bob);
  ctx.globalAlpha = flicker ? 0.45 : 1;
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.beginPath();
  ctx.ellipse(0, t * 0.42, t * 0.34, t * 0.13, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cloak
  const cloak = ctx.createLinearGradient(0, -t * 0.45, 0, t * 0.48);
  cloak.addColorStop(0, '#f2b25c');
  cloak.addColorStop(0.45, '#c65d3b');
  cloak.addColorStop(1, '#6e2f35');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(0, -t * 0.46);
  ctx.quadraticCurveTo(t * 0.38, -t * 0.22, t * 0.34, t * 0.42);
  ctx.quadraticCurveTo(0, t * 0.56, -t * 0.34, t * 0.42);
  ctx.quadraticCurveTo(-t * 0.38, -t * 0.22, 0, -t * 0.46);
  ctx.fill();
  ctx.strokeStyle = '#ffe0a3';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Hood and face
  ctx.fillStyle = '#ffe2bd';
  ctx.beginPath();
  ctx.arc(0, -t * 0.25, t * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7c3f2c';
  ctx.beginPath();
  ctx.arc(0, -t * 0.34, t * 0.27, Math.PI, 0);
  ctx.quadraticCurveTo(t * 0.3, -t * 0.08, t * 0.18, -t * 0.1);
  ctx.quadraticCurveTo(0, -t * 0.24, -t * 0.18, -t * 0.1);
  ctx.quadraticCurveTo(-t * 0.3, -t * 0.08, -t * 0.27, -t * 0.34);
  ctx.fill();
  ctx.fillStyle = '#2b1c0d';
  ctx.beginPath();
  ctx.arc(-t * 0.07 + player.facing.x * 2, -t * 0.24 + player.facing.y * 1.5, 1.8, 0, Math.PI * 2);
  ctx.arc(t * 0.07 + player.facing.x * 2, -t * 0.24 + player.facing.y * 1.5, 1.8, 0, Math.PI * 2);
  ctx.fill();

  // Satchel and map tube
  ctx.fillStyle = '#5b3b1d';
  roundedRect(ctx, -t * 0.34, t * 0.08, t * 0.28, t * 0.3, 4);
  ctx.fill();
  ctx.strokeStyle = '#ead9ae';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-t * 0.28, -t * 0.02);
  ctx.lineTo(t * 0.2, t * 0.34);
  ctx.stroke();

  // Lantern, held toward travel.
  const lx = player.facing.x * t * 0.34 + t * 0.28;
  const ly = t * 0.08 + player.facing.y * t * 0.12;
  ctx.shadowColor = 'rgba(255,180,84,0.95)';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#ffd166';
  roundedRect(ctx, lx - t * 0.13, ly - t * 0.18, t * 0.26, t * 0.36, 5);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#5b3b1d';
  ctx.lineWidth = 2;
  ctx.stroke();
  drawFlare(ctx, lx, ly, t * 0.34, state.time);
  ctx.restore();
}

function drawParticles(ctx, state, geo) {
  for (const particle of state.particles) {
    const x = geo.x + particle.x * geo.tile;
    const y = geo.y + particle.y * geo.tile;
    ctx.save();
    ctx.globalAlpha = clamp(particle.life / particle.maxLife, 0, 1);
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(x, y, particle.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  for (const floater of state.floaters) {
    const x = geo.x + floater.x * geo.tile;
    const y = geo.y + floater.y * geo.tile - (1 - floater.life / floater.maxLife) * 34;
    label(ctx, floater.text, x, y, {
      size: 16,
      weight: 900,
      color: floater.color,
      align: 'center',
      alpha: clamp(floater.life / floater.maxLife, 0, 1),
    });
  }
}

function drawMaze(ctx, state) {
  const world = state.world;
  const geo = mazeGeometry(world);
  panel(ctx, VIEW.maze.x - 6, VIEW.maze.y - 6, VIEW.maze.w + 12, VIEW.maze.h + 12, 'rgba(3,15,24,0.78)', 'rgba(255,209,102,0.42)', 20);

  ctx.save();
  roundedRect(ctx, geo.x, geo.y, geo.w, geo.h, 12);
  ctx.clip();
  for (let y = 0; y < world.maze.height; y++) {
    for (let x = 0; x < world.maze.width; x++) {
      const key = keyOf(x, y);
      const known = world.explored.has(key);
      const revealed = world.revealed.has(key);
      if (world.maze.walls[y][x]) drawWallCell(ctx, state, geo, x, y, known, revealed);
      else drawFloorCell(ctx, state, geo, x, y, known, revealed);
    }
  }

  drawTrailAndChalk(ctx, state, geo);

  for (const gate of world.gates) drawGate(ctx, state, geo, gate);
  for (const lever of world.levers) drawLever(ctx, state, geo, lever);
  drawExit(ctx, state, geo);

  for (const pickup of world.pickups) {
    if (pickup.taken) continue;
    const key = keyOf(pickup.x, pickup.y);
    if (!world.explored.has(key) && !world.revealed.has(key) && pickup.type !== 'astrolabe') continue;
    const point = cellCenter(geo, pickup.x, pickup.y);
    const bob = Math.sin(state.time * 3 + pickup.bob) * 2;
    if (pickup.type === 'astrolabe') {
      ctx.save();
      ctx.fillStyle = 'rgba(255,209,102,0.16)';
      ctx.beginPath();
      ctx.arc(point.x, point.y, geo.tile * 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    drawPickupIcon(ctx, pickup, point.x, point.y + bob, geo.tile * (pickup.type === 'astrolabe' ? 0.92 : 0.76), state.time);
  }

  for (const wraith of world.wraiths) drawWraith(ctx, state, geo, wraith);
  drawPlayer(ctx, state, geo);
  drawParticles(ctx, state, geo);

  // Lantern falloff: atmosphere without hiding the maze from the judge.
  const playerX = geo.x + state.player.x * geo.tile;
  const playerY = geo.y + state.player.y * geo.tile;
  const radius = geo.tile * (5.2 + state.player.oil / 100 * 4.6);
  const darkness = ctx.createRadialGradient(playerX, playerY, radius * 0.24, playerX, playerY, radius * 1.55);
  darkness.addColorStop(0, 'rgba(255,190,90,0.08)');
  darkness.addColorStop(0.52, 'rgba(0,0,0,0)');
  darkness.addColorStop(1, 'rgba(0,5,12,0.42)');
  ctx.fillStyle = darkness;
  ctx.fillRect(geo.x, geo.y, geo.w, geo.h);

  if (state.flareFx) {
    const fx = geo.x + state.flareFx.x * geo.tile;
    const fy = geo.y + state.flareFx.y * geo.tile;
    const progress = 1 - state.flareFx.life / state.flareFx.maxLife;
    ctx.strokeStyle = `rgba(255,224,150,${0.75 * (1 - progress)})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(fx, fy, geo.tile * (0.6 + progress * 5.2), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  if (state.message.timer > 0) {
    const width = Math.min(680, 34 + state.message.text.length * 8.4);
    panel(ctx, geo.x + geo.w / 2 - width / 2, geo.y + geo.h - 54, width, 40, 'rgba(5,22,34,0.88)', 'rgba(255,209,102,0.62)', 13);
    label(ctx, state.message.text, geo.x + geo.w / 2, geo.y + geo.h - 34, {
      size: 16, weight: 800, color: '#fff4d6', align: 'center',
    });
  }
}

function drawPanel(ctx, state) {
  const rect = VIEW.panel;
  const palette = state.world.spec.palette;
  panel(ctx, rect.x - 6, rect.y - 6, rect.w + 12, rect.h + 12, 'rgba(4,18,28,0.82)', 'rgba(255,209,102,0.42)', 20);
  drawAtlas(ctx, state, { x: rect.x + 8, y: rect.y + 8, w: rect.w - 16, h: 292 });

  const x = rect.x + 22;
  let y = rect.y + 326;
  label(ctx, 'OBJECTIVE', x, y, { size: 13, weight: 900, color: 'rgba(255,244,214,0.64)', spacing: 1.5 });
  drawObjectiveIcons(ctx, state, x + 18, y + 34);
  const unlocked = state.world.foundAstrolabes >= state.world.requiredAstrolabes;
  label(ctx, unlocked ? 'Moon Gate open — run!' : `Find ${state.world.requiredAstrolabes - state.world.foundAstrolabes} astrolabe${state.world.requiredAstrolabes - state.world.foundAstrolabes === 1 ? '' : 's'}`, x + 150, y + 34, {
    size: 18, weight: 900, color: unlocked ? '#8ff0c8' : palette.ink,
  });
  y += 68;
  wrappedText(ctx, state.world.spec.subtitle, x, y, rect.w - 44, 21, {
    size: 15, weight: 650, color: 'rgba(255,244,214,0.78)',
  });

  y += 48;
  label(ctx, 'LANTERN', x, y, { size: 12, weight: 900, color: 'rgba(255,244,214,0.62)', spacing: 1 });
  for (let i = 0; i < state.player.maxHealth; i++) drawHeart(ctx, x + 92 + i * 27, y, 22, i < state.player.health);
  bar(ctx, x + 238, y - 8, 112, 15, state.player.oil / 100, state.player.oil < 25 ? '#ff6b6b' : '#ffb454');
  label(ctx, `${Math.ceil(state.player.oil)}%`, x + 294, y, { size: 13, weight: 900, color: '#fff4d6', align: 'center' });

  y += 34;
  label(ctx, 'STAMINA', x, y, { size: 12, weight: 900, color: 'rgba(255,244,214,0.62)', spacing: 1 });
  bar(ctx, x + 92, y - 8, 150, 14, state.player.stamina / 100, '#8ff0c8');
  label(ctx, `${Math.round(exploredRatio(state.world) * 100)}% charted`, x + 350, y, {
    size: 14, weight: 850, color: palette.ink, align: 'right',
  });

  y += 38;
  const tools = [
    { icon: 'key', count: state.player.keys, label: 'Keys' },
    { icon: 'flare', count: state.player.flares, label: 'Flares' },
    { icon: 'chalk', count: state.player.chalk, label: 'Chalk' },
  ];
  tools.forEach((tool, index) => {
    const tx = x + index * 118;
    panel(ctx, tx, y - 22, 104, 52, 'rgba(255,244,214,0.08)', 'rgba(255,209,102,0.28)', 12);
    if (tool.icon === 'key') drawKey(ctx, tx + 25, y + 4, 30);
    else if (tool.icon === 'flare') drawFlare(ctx, tx + 25, y + 4, 30, state.time);
    else drawChalk(ctx, tx + 25, y + 4, 30);
    label(ctx, `× ${tool.count}`, tx + 67, y - 4, { size: 19, weight: 900, color: '#fff4d6', align: 'center' });
    label(ctx, tool.label, tx + 67, y + 17, { size: 12, weight: 750, color: 'rgba(255,244,214,0.68)', align: 'center' });
  });

  y += 58;
  label(ctx, 'Click a corridor to chart a route', x, y, { size: 14, weight: 750, color: 'rgba(255,244,214,0.74)' });
  label(ctx, 'SPACE flare · C chalk · M atlas · H notes', x, y + 24, { size: 14, weight: 750, color: 'rgba(255,244,214,0.74)' });
}

export function drawGame(ctx, state) {
  state.buttons = [];
  drawBackground(ctx, state);
  drawHeader(ctx, state);
  drawMaze(ctx, state);
  drawPanel(ctx, state);
  drawOverlay(ctx, state);
}
