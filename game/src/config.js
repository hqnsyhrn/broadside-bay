// BROADSIDE BAY — the numbers that tune the game.
// One place for every name, palette swatch, wave and hunting ground.

export const GAME = {
  title: 'BROADSIDE BAY',
  subtitle: 'A real-time broadside battle on the Turquoise Reach',
  ship: 'THE RED JACKDAW',
  captain: 'Capt. Anselm Vane',
  sea: 'THE TURQUOISE REACH',
  boss: 'THE IRON MAW',
  bossCaptain: 'Capt. Morrow Kett',
  enemyBrig: 'THE PALE WIDOW',
  width: 1280,
  height: 800,
  holdMax: 40,
  bestKey: 'broadside-bay-best',
};

export const COLOURS = {
  ink: '#2e2118',
  inkSoft: '#6b543a',
  parchment: '#f2e3bb',
  parchmentDark: '#e3cf9e',
  panel: '#f6ead0',
  panelEdge: '#4a3421',
  gold: '#d9a441',
  red: '#a33327',
  teal: '#1a6f6b',
  seaDeep: '#0e5a6b',
  seaLight: '#2fa8a0',
  skyTop: '#7ec8ee',
  skyBottom: '#cfeefb',
  arc: '#ffd76a',
  arcDim: '#8a7a4a',
};

// The three lanes the ships sail in (y of the waterline).
export const LANES = [368, 478, 588];

// Ammo kinds: key, name, balls per broadside, damage per hit, spread.
export const AMMO = [
  { id: 'round', key: '1', name: 'ROUND', balls: 12, damage: 9, spread: 0.10, note: 'Full hull damage' },
  { id: 'chain', key: '2', name: 'CHAIN', balls: 8, damage: 6, spread: 0.14, note: 'Tears sails · slows her' },
  { id: 'grape', key: '3', name: 'GRAPE', balls: 16, damage: 5, spread: 0.30, note: 'Sweeps every deck in reach' },
];

// Enemy kinds: hull, guns, damage per gun, speed, score, sprite, width on screen.
export const FOES = {
  sloop: { name: 'Sloop', hull: 42, guns: 4, gunDamage: 4, speed: 95, score: 120, sprite: 'brig', width: 230, loot: 2, weak: 'Thin hull — any shot sinks her' },
  brig: { name: 'Brigantine', hull: 95, guns: 8, gunDamage: 5, speed: 62, score: 260, sprite: 'brig', width: 330, loot: 3, weak: 'Round shot cracks her hull' },
  boss: { name: 'Galleon', hull: 340, guns: 16, gunDamage: 6, speed: 38, score: 1500, sprite: 'boss', width: 520, loot: 6, weak: 'Grape sweeps her decks' },
};

// Wave compositions (wave 6 is always the boss).
export const WAVES = [
  { foes: ['sloop', 'sloop', 'sloop'], note: 'Three sloops on the horizon' },
  { foes: ['sloop', 'brig', 'sloop'], note: 'A brigantine among the sloops' },
  { foes: ['brig', 'sloop', 'brig', 'sloop'], note: 'Two brigantines, guns run out' },
  { foes: ['brig', 'brig', 'sloop', 'sloop', 'sloop'], note: 'The Widow sends her pack' },
  { foes: ['brig', 'sloop', 'brig', 'brig', 'sloop'], note: 'Her whole squadron' },
  { foes: ['boss', 'sloop', 'sloop'], note: 'Sink the Iron Maw — win the Reach' },
];

// The four hunting grounds on the chart. Picking one shapes the next wave.
// Each ground carries its own two-line note for its card — never a shared line.
export const GROUNDS = [
  { id: 'shoals', name: 'CORAL SHOALS', x: 0.24, y: 0.30, foes: 'sloops', wind: 'light', loot: '+loot', blurb: 'Shallow water, quick sloops, rich wrecks.', note: ['Wrecks lie thick on the coral —', 'sail slow, and take the gold home.'] },
  { id: 'teeth', name: "WIDOW'S TEETH", x: 0.62, y: 0.24, foes: 'brigantines', wind: 'strong', loot: 'normal', blurb: 'Sharp rocks, hard wind, the Widow hunts here.', note: ['The rocks bite hulls that hurry —', 'hard wind, hard fighting, hard prizes.'] },
  { id: 'rest', name: "GULL'S REST", x: 0.30, y: 0.66, foes: 'mixed', wind: 'calm', loot: '+repair', blurb: 'Calm water, mixed sails, driftwood repairs.', note: ['Gulls nest where the guns fall silent —', 'driftwood and calm water mend a hull.'] },
  { id: 'lair', name: "MAW'S LAIR", x: 0.68, y: 0.68, foes: 'the boss', wind: 'wild', loot: 'rich', blurb: 'Deep black water. The Iron Maw waits.', note: ["Black water hides the Maw's wake —", 'only the bold sail in; few sail out.'] },
];

// Wind points: name (the direction it comes FROM), angle (radians, the
// direction it blows TO: 0 = east, +y = down on the canvas), label.
export const WINDS = [
  { name: 'E', label: 'E', angle: 0, text: 'from the west' },
  { name: 'NE', label: 'NE', angle: Math.PI * 0.75, text: 'from the north-east' },
  { name: 'SE', label: 'SE', angle: -Math.PI * 0.75, text: 'from the south-east' },
  { name: 'W', label: 'W', angle: Math.PI, text: 'from the east' },
  { name: 'NW', label: 'NW', angle: Math.PI * 0.25, text: 'from the north-west' },
  { name: 'SW', label: 'SW', angle: -Math.PI * 0.25, text: 'from the south-west' },
];
