// draw.js — shared canvas ink: panels, labels and hand-drawn item icons.

export function roundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export function panel(ctx, x, y, w, h, fill, stroke, radius = 18) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.42)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  roundedRect(ctx, x, y, w, h, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

export function label(ctx, text, x, y, options = {}) {
  const {
    size = 16,
    weight = 700,
    color = '#fff4d6',
    align = 'left',
    font = 'Georgia, "Times New Roman", serif',
    alpha = 1,
    spacing = 0,
    halo = null,
  } = options;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if (spacing && 'letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`;
  if (halo) {
    ctx.strokeStyle = halo;
    ctx.lineWidth = Math.max(3, size * 0.32);
    ctx.lineJoin = 'round';
    ctx.strokeText(text, x, y);
  }
  ctx.fillText(text, x, y);
  ctx.restore();
}

export function wrappedText(ctx, text, x, y, maxWidth, lineHeight, options = {}) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  ctx.save();
  ctx.font = `${options.weight || 600} ${options.size || 16}px ${options.font || 'Georgia, serif'}`;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  ctx.restore();
  lines.forEach((item, index) => label(ctx, item, x, y + index * lineHeight, options));
  return lines.length * lineHeight;
}

export function drawButton(ctx, state, button, palette, active = false) {
  state.buttons.push(button);
  const hovered = state.pointer.inside
    && state.pointer.x >= button.x && state.pointer.x <= button.x + button.w
    && state.pointer.y >= button.y && state.pointer.y <= button.y + button.h;
  ctx.save();
  roundedRect(ctx, button.x, button.y, button.w, button.h, 12);
  ctx.fillStyle = active ? palette.accent : hovered ? 'rgba(255,244,214,0.24)' : 'rgba(7,25,35,0.72)';
  ctx.fill();
  ctx.strokeStyle = active ? '#fff0bd' : 'rgba(255,224,163,0.72)';
  ctx.lineWidth = hovered ? 3 : 2;
  ctx.stroke();
  label(ctx, button.label, button.x + button.w / 2, button.y + button.h / 2 + 1, {
    size: button.size || 17,
    weight: 800,
    color: active ? '#2b1c0d' : '#fff4d6',
    align: 'center',
  });
  ctx.restore();
}

export function drawHeart(ctx, x, y, size, filled = true) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 24, size / 24);
  ctx.beginPath();
  ctx.moveTo(0, 8);
  ctx.bezierCurveTo(-13, -3, -8, -14, 0, -7);
  ctx.bezierCurveTo(8, -14, 13, -3, 0, 8);
  ctx.closePath();
  ctx.fillStyle = filled ? '#ff6b6b' : 'rgba(255,255,255,0.16)';
  ctx.fill();
  ctx.strokeStyle = filled ? '#ffd0c2' : 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();
}

export function drawAstrolabe(ctx, x, y, size, time = 0, dim = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = dim ? 0.32 : 1;
  ctx.shadowColor = 'rgba(255,180,84,0.85)';
  ctx.shadowBlur = dim ? 0 : 12;
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = Math.max(2, size * 0.09);
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.42, 0, Math.PI * 2);
  ctx.stroke();
  ctx.rotate(time * 0.7);
  ctx.beginPath();
  ctx.ellipse(0, 0, size * 0.42, size * 0.17, 0.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.rotate(-time * 1.15);
  ctx.beginPath();
  ctx.ellipse(0, 0, size * 0.34, size * 0.13, -0.65, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.11, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawKey(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.65);
  ctx.strokeStyle = '#ffd166';
  ctx.fillStyle = '#ffd166';
  ctx.lineWidth = Math.max(2, size * 0.1);
  ctx.beginPath();
  ctx.arc(-size * 0.24, 0, size * 0.2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-size * 0.05, 0);
  ctx.lineTo(size * 0.42, 0);
  ctx.moveTo(size * 0.24, 0);
  ctx.lineTo(size * 0.24, size * 0.2);
  ctx.moveTo(size * 0.4, 0);
  ctx.lineTo(size * 0.4, size * 0.26);
  ctx.stroke();
  ctx.restore();
}

export function drawFlare(ctx, x, y, size, time = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(time * 3) * 0.08);
  ctx.fillStyle = '#ff8c42';
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.46);
  ctx.quadraticCurveTo(size * 0.34, -size * 0.05, size * 0.18, size * 0.28);
  ctx.quadraticCurveTo(size * 0.08, size * 0.46, 0, size * 0.46);
  ctx.quadraticCurveTo(-size * 0.08, size * 0.46, -size * 0.18, size * 0.28);
  ctx.quadraticCurveTo(-size * 0.34, -size * 0.05, 0, -size * 0.46);
  ctx.fill();
  ctx.fillStyle = '#ffe66d';
  ctx.beginPath();
  ctx.ellipse(0, size * 0.12, size * 0.12, size * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawOilFlask(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#7bd3ea';
  ctx.strokeStyle = '#dff7ff';
  ctx.lineWidth = 2;
  roundedRect(ctx, -size * 0.24, -size * 0.08, size * 0.48, size * 0.52, size * 0.16);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffb454';
  ctx.fillRect(-size * 0.13, -size * 0.34, size * 0.26, size * 0.28);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.arc(-size * 0.08, size * 0.12, size * 0.06, 0, Math.PI * 2);
  ctx.arc(size * 0.1, size * 0.28, size * 0.045, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawRelic(ctx, x, y, size, time = 0) {
  ctx.save();
  ctx.translate(x, y + Math.sin(time * 2.4 + x) * 1.5);
  ctx.rotate(Math.PI / 4);
  const gradient = ctx.createLinearGradient(-size / 2, -size / 2, size / 2, size / 2);
  gradient.addColorStop(0, '#b8f7ff');
  gradient.addColorStop(0.48, '#38b6c9');
  gradient.addColorStop(1, '#176b87');
  ctx.fillStyle = gradient;
  ctx.strokeStyle = '#e8fbff';
  ctx.lineWidth = 2;
  roundedRect(ctx, -size * 0.3, -size * 0.3, size * 0.6, size * 0.6, 4);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawChalk(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.5);
  ctx.fillStyle = '#fff8dc';
  roundedRect(ctx, -size * 0.12, -size * 0.42, size * 0.24, size * 0.84, 5);
  ctx.fill();
  ctx.fillStyle = '#d9c9a3';
  ctx.fillRect(-size * 0.12, size * 0.28, size * 0.24, size * 0.14);
  ctx.restore();
}

export function drawPickupIcon(ctx, pickup, x, y, size, time) {
  if (pickup.type === 'astrolabe') drawAstrolabe(ctx, x, y, size, time);
  else if (pickup.type === 'key') drawKey(ctx, x, y, size);
  else if (pickup.type === 'flare') drawFlare(ctx, x, y, size, time);
  else if (pickup.type === 'oil') drawOilFlask(ctx, x, y, size);
  else if (pickup.type === 'heart') drawHeart(ctx, x, y, size, true);
  else if (pickup.type === 'chalk') drawChalk(ctx, x, y, size);
  else drawRelic(ctx, x, y, size, time);
}

export function bar(ctx, x, y, w, h, ratio, fill, back = 'rgba(255,255,255,0.14)') {
  const safe = Math.max(0, Math.min(1, ratio));
  roundedRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = back;
  ctx.fill();
  if (safe > 0) {
    roundedRect(ctx, x, y, Math.max(h, w * safe), h, h / 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,244,214,0.42)';
  ctx.lineWidth = 1;
  roundedRect(ctx, x, y, w, h, h / 2);
  ctx.stroke();
}
