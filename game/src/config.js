// config.js — campaign floors, palettes, difficulty and layout constants.

export const VIEW = {
  width: 1280,
  height: 720,
  maze: { x: 24, y: 88, w: 820, h: 596 },
  panel: { x: 864, y: 88, w: 392, h: 596 },
};

export const FLOORS = [
  {
    name: 'The Drowned Stair',
    subtitle: 'Ink the first corridors before the tide learns your name.',
    width: 25,
    height: 17,
    astrolabes: 1,
    wraiths: 1,
    keys: 1,
    gates: 1,
    levers: 1,
    relics: 5,
    tideSeconds: 150,
    loops: 5,
    palette: {
      deep: '#071923', water: '#0d4b5c', floor: '#173f46', floorAlt: '#1d4c4c',
      wall: '#315d63', wallTop: '#5d8b83', moss: '#79a86b', ink: '#f2d492',
      accent: '#ffb454', danger: '#ff6b6b', parchment: '#ead9ae',
    },
  },
  {
    name: 'Gallery of Bells',
    subtitle: 'Every bell you pass rings somewhere under the water.',
    width: 29,
    height: 19,
    astrolabes: 2,
    wraiths: 2,
    keys: 1,
    gates: 2,
    levers: 1,
    relics: 7,
    tideSeconds: 165,
    loops: 8,
    palette: {
      deep: '#0b1728', water: '#17456e', floor: '#203b55', floorAlt: '#274763',
      wall: '#3d5d78', wallTop: '#7190a5', moss: '#7fae7a', ink: '#ffe0a3',
      accent: '#ffc15e', danger: '#ff7070', parchment: '#f0dcb2',
    },
  },
  {
    name: 'The Sluice Gardens',
    subtitle: 'Open the old gates, or let the gardens drink the path.',
    width: 31,
    height: 21,
    astrolabes: 2,
    wraiths: 3,
    keys: 2,
    gates: 2,
    levers: 2,
    relics: 8,
    tideSeconds: 180,
    loops: 10,
    palette: {
      deep: '#0a201b', water: '#11635c', floor: '#1d4a3d', floorAlt: '#245847',
      wall: '#3c6b55', wallTop: '#76a47c', moss: '#a4c46a', ink: '#f7e3a1',
      accent: '#ffbd59', danger: '#ff6f61', parchment: '#ecdcb0',
    },
  },
  {
    name: 'Vault of Low Stars',
    subtitle: 'The ceiling is a chart. The floor is trying to erase it.',
    width: 33,
    height: 21,
    astrolabes: 3,
    wraiths: 3,
    keys: 2,
    gates: 3,
    levers: 2,
    relics: 10,
    tideSeconds: 195,
    loops: 12,
    palette: {
      deep: '#17142c', water: '#2b3f78', floor: '#2d3158', floorAlt: '#373b68',
      wall: '#514d7d', wallTop: '#8a84b8', moss: '#7dbb9a', ink: '#ffe6a8',
      accent: '#ffb454', danger: '#ff6b8a', parchment: '#f2dfb4',
    },
  },
  {
    name: 'Heart of the Atlas',
    subtitle: 'Draw the last page. Then walk out of the book.',
    width: 35,
    height: 23,
    astrolabes: 3,
    wraiths: 4,
    keys: 2,
    gates: 3,
    levers: 3,
    relics: 12,
    tideSeconds: 210,
    loops: 14,
    palette: {
      deep: '#21131d', water: '#5b2b4d', floor: '#472b3d', floorAlt: '#54344a',
      wall: '#6b4358', wallTop: '#a9788b', moss: '#8fbf7f', ink: '#ffe7ad',
      accent: '#ffc15e', danger: '#ff5f6d', parchment: '#f4e2b8',
    },
  },
];

export const DIFFICULTIES = {
  story: { label: 'Story', tideScale: 1.35, wraithScale: 0.72, oilScale: 0.55, scoreScale: 0.8 },
  standard: { label: 'Standard', tideScale: 1, wraithScale: 1, oilScale: 1, scoreScale: 1 },
  deluge: { label: 'Deluge', tideScale: 0.78, wraithScale: 1.28, oilScale: 1.45, scoreScale: 1.5 },
};

export const TOOLS = [
  { id: 'flare', key: 'SPACE', label: 'Sun flare', hint: 'Reveal + stun wraiths' },
  { id: 'chalk', key: 'C', label: 'Chalk mark', hint: 'Leave a map note' },
  { id: 'sprint', key: 'SHIFT', label: 'Sprint', hint: 'Burn stamina' },
  { id: 'map', key: 'M', label: 'Atlas', hint: 'Full-screen map' },
];

export function formatTime(seconds) {
  const safe = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(safe / 60);
  const rest = safe % 60;
  return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}
