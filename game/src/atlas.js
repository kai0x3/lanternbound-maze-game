// atlas.js — the parchment map that inks itself as the lantern explores.

import { drawAstrolabe, label, panel, roundedRect } from './draw.js';
import { keyOf } from './maze.js';
import { exploredRatio } from './world.js';

function parchmentBase(ctx, rect, palette, time) {
  const gradient = ctx.createLinearGradient(rect.x, rect.y, rect.x + rect.w, rect.y + rect.h);
  gradient.addColorStop(0, '#f4e3b2');
  gradient.addColorStop(0.55, palette.parchment);
  gradient.addColorStop(1, '#d9bd83');
  panel(ctx, rect.x, rect.y, rect.w, rect.h, gradient, 'rgba(112,76,36,0.72)', 16);

  ctx.save();
  ctx.beginPath();
  roundedRect(ctx, rect.x + 5, rect.y + 5, rect.w - 10, rect.h - 10, 12);
  ctx.clip();
  ctx.strokeStyle = 'rgba(112,76,36,0.13)';
  ctx.lineWidth = 1;
  for (let x = rect.x + 18; x < rect.x + rect.w; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, rect.y + 8);
    ctx.lineTo(x + Math.sin(time * 0.2 + x) * 2, rect.y + rect.h - 8);
    ctx.stroke();
  }
  for (let y = rect.y + 18; y < rect.y + rect.h; y += 24) {
    ctx.beginPath();
    ctx.moveTo(rect.x + 8, y);
    ctx.lineTo(rect.x + rect.w - 8, y + Math.cos(time * 0.17 + y) * 2);
    ctx.stroke();
  }
  // Coffee-darkened corners, drawn rather than textured.
  for (const [x, y] of [[rect.x, rect.y], [rect.x + rect.w, rect.y], [rect.x, rect.y + rect.h], [rect.x + rect.w, rect.y + rect.h]]) {
    const stain = ctx.createRadialGradient(x, y, 4, x, y, 92);
    stain.addColorStop(0, 'rgba(112,76,36,0.24)');
    stain.addColorStop(1, 'rgba(112,76,36,0)');
    ctx.fillStyle = stain;
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  }
  ctx.restore();
}

function drawCompass(ctx, x, y, size, ink) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, size, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.lineTo(size * 0.24, 0);
  ctx.lineTo(0, size);
  ctx.lineTo(-size * 0.24, 0);
  ctx.closePath();
  ctx.fill();
  label(ctx, 'N', 0, -size - 10, { size: 13, weight: 900, color: ink, align: 'center', font: 'Georgia, serif' });
  ctx.restore();
}

export function drawAtlas(ctx, state, rect, options = {}) {
  const { world, player, time } = state;
  const palette = world.spec.palette;
  const large = Boolean(options.large);
  parchmentBase(ctx, rect, palette, time);

  const titleY = rect.y + (large ? 34 : 25);
  label(ctx, large ? 'THE SUNKEN ATLAS' : 'ATLAS — INKED AS YOU GO', large ? rect.x + rect.w / 2 : rect.x + 20, titleY, {
    size: large ? 25 : 15,
    weight: 900,
    color: '#5b3b1d',
    align: large ? 'center' : 'left',
    spacing: 0.5,
  });
  label(ctx, `${Math.round(exploredRatio(world) * 100)}% charted`, rect.x + rect.w - 18, titleY, {
    size: large ? 17 : 14,
    weight: 800,
    color: '#7a5327',
    align: 'right',
  });

  const mapRect = {
    x: rect.x + (large ? 42 : 24),
    y: rect.y + (large ? 58 : 46),
    w: rect.w - (large ? 84 : 48),
    h: rect.h - (large ? 104 : 76),
  };
  const tile = Math.min(mapRect.w / world.maze.width, mapRect.h / world.maze.height);
  const originX = mapRect.x + (mapRect.w - tile * world.maze.width) / 2;
  const originY = mapRect.y + (mapRect.h - tile * world.maze.height) / 2;
  const ink = '#4a2f1b';

  ctx.save();
  // Uncharted paper stays blank; explored corridors become confident ink.
  for (let y = 0; y < world.maze.height; y++) {
    for (let x = 0; x < world.maze.width; x++) {
      const key = keyOf(x, y);
      const explored = world.explored.has(key);
      const revealed = world.revealed.has(key);
      if (!explored && !revealed) continue;
      const px = originX + x * tile;
      const py = originY + y * tile;
      if (world.maze.walls[y][x]) {
        ctx.fillStyle = explored ? 'rgba(74,47,27,0.82)' : 'rgba(74,47,27,0.34)';
        ctx.fillRect(px, py, Math.ceil(tile), Math.ceil(tile));
      } else {
        ctx.fillStyle = explored ? 'rgba(255,248,220,0.78)' : 'rgba(255,248,220,0.38)';
        ctx.fillRect(px, py, Math.ceil(tile), Math.ceil(tile));
        if (world.flooded.has(key)) {
          ctx.fillStyle = 'rgba(36,105,132,0.48)';
          ctx.fillRect(px, py + tile * 0.48, Math.ceil(tile), Math.ceil(tile * 0.52));
        }
      }
    }
  }

  // The cartographer's trail: a dotted memory of every wrong turn.
  ctx.strokeStyle = 'rgba(146,64,45,0.72)';
  ctx.lineWidth = Math.max(1.4, tile * 0.16);
  ctx.setLineDash([2, 3]);
  ctx.beginPath();
  world.trail.forEach((cell, index) => {
    const px = originX + (cell.x + 0.5) * tile;
    const py = originY + (cell.y + 0.5) * tile;
    if (index === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.stroke();
  ctx.setLineDash([]);

  for (const key of world.chalk) {
    const [x, y] = key.split(',').map(Number);
    const px = originX + (x + 0.5) * tile;
    const py = originY + (y + 0.5) * tile;
    ctx.strokeStyle = '#9c3d2e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px - tile * 0.28, py - tile * 0.28);
    ctx.lineTo(px + tile * 0.28, py + tile * 0.28);
    ctx.moveTo(px + tile * 0.28, py - tile * 0.28);
    ctx.lineTo(px - tile * 0.28, py + tile * 0.28);
    ctx.stroke();
  }

  for (const pickup of world.pickups) {
    if (pickup.taken || pickup.type !== 'astrolabe') continue;
    const key = keyOf(pickup.x, pickup.y);
    if (!world.explored.has(key) && !world.revealed.has(key)) continue;
    drawAstrolabe(
      ctx,
      originX + (pickup.x + 0.5) * tile,
      originY + (pickup.y + 0.5) * tile,
      Math.max(13, tile * 1.25),
      time,
    );
  }

  const exitKey = keyOf(world.exit.x, world.exit.y);
  const exitKnown = world.explored.has(exitKey) || world.revealed.has(exitKey) || world.foundAstrolabes >= world.requiredAstrolabes;
  const exitX = originX + (world.exit.x + 0.5) * tile;
  const exitY = originY + (world.exit.y + 0.5) * tile;
  if (exitKnown) {
    ctx.save();
    ctx.shadowColor = 'rgba(255,190,80,0.9)';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.arc(exitX, exitY, Math.max(6, tile * 0.48), 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = palette.parchment;
    ctx.beginPath();
    ctx.arc(exitX + tile * 0.22, exitY - tile * 0.12, Math.max(5, tile * 0.4), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    label(ctx, 'MOON GATE', Math.max(rect.x + 42, Math.min(rect.x + rect.w - 42, exitX)), exitY - Math.max(15, tile), {
      size: large ? 14 : 11,
      weight: 900,
      color: '#6b421d',
      align: 'center',
      halo: 'rgba(244,227,178,0.92)',
    });
  } else {
    // A compass tug, not a spoiler: the atlas knows the gate is somewhere.
    const angle = Math.atan2(world.exit.y + 0.5 - player.y, world.exit.x + 0.5 - player.x);
    const px = originX + player.x * tile;
    const py = originY + player.y * tile;
    ctx.save();
    ctx.translate(px + Math.cos(angle) * 24, py + Math.sin(angle) * 24);
    ctx.rotate(angle);
    ctx.fillStyle = 'rgba(107,66,29,0.78)';
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(-5, -5);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  const playerX = originX + player.x * tile;
  const playerY = originY + player.y * tile;
  ctx.save();
  ctx.shadowColor = 'rgba(255,180,84,0.95)';
  ctx.shadowBlur = 12;
  ctx.fillStyle = '#ff9f43';
  ctx.beginPath();
  ctx.arc(playerX, playerY, Math.max(5, tile * 0.42), 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#5b3b1d';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#fff7d6';
  ctx.beginPath();
  ctx.arc(playerX - 1.5, playerY - 1.5, Math.max(1.8, tile * 0.14), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  drawCompass(ctx, rect.x + rect.w - (large ? 38 : 30), rect.y + rect.h - (large ? 38 : 30), large ? 17 : 13, ink);
  label(ctx, world.spec.name, rect.x + 20, rect.y + rect.h - (large ? 28 : 20), {
    size: large ? 17 : 13,
    weight: 800,
    color: '#6b421d',
  });
  ctx.restore();
}
