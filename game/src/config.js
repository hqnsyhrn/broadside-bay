// BROADSIDE BAY — the numbers that tune the game.
// One place for every name, palette swatch, wave and hunting ground.
// Every line of text here is written in the captain's voice: flavor and
// stakes around live numbers, never instead of them.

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

// The open sea band the ships sail in (y of the waterline). The ship steers
// continuously up and down inside it — no fixed lanes, the sea is navigable.
export const SEA = { top: 350, bottom: 620 };

// Ammo kinds: key, name, balls per broadside, damage per hit, spread.
export const AMMO = [
  { id: 'round', key: '1', name: 'ROUND', balls: 12, damage: 9, spread: 0.10, note: 'Iron that breaks hulls' },
  { id: 'chain', key: '2', name: 'CHAIN', balls: 8, damage: 6, spread: 0.14, note: 'Tears sails, slows her' },
  { id: 'grape', key: '3', name: 'GRAPE', balls: 16, damage: 5, spread: 0.30, note: 'Sweeps her decks clean' },
];

// Enemy kinds: hull, guns, damage per gun, speed, score, sprite, width,
// hands aboard for boarding, and what the dossier says about her.
// Pennant: the flag she flies from her stern topmast — every kind flies
// a different colour, so a glance tells a sloop from a brigantine from
// the black galleon, even before you read her name.
export const FOES = {
  sloop: { name: 'Sloop', hull: 42, guns: 4, gunDamage: 4, speed: 95, score: 120, sprite: 'brig', width: 230, loot: 2, crew: 22, pennant: '#2fa8a0', weak: ['Thin hull, thinner courage —', 'one broadside and she drinks the sea.'] },
  brig: { name: 'Brigantine', hull: 95, guns: 8, gunDamage: 5, speed: 62, score: 260, sprite: 'brig', width: 330, loot: 3, crew: 38, pennant: '#a33327', weak: ['Eight guns, and a captain who', 'never surrenders. Sink her, then.'] },
  boss: { name: 'Galleon', hull: 340, guns: 16, gunDamage: 6, speed: 38, score: 1500, sprite: 'boss', width: 780, loot: 6, crew: 64, pennant: '#d9a441', weak: ['Sixteen guns and a black heart —', 'grape her decks before she breaks you.'] },
};

// Wave compositions (wave 6 is always the boss).
export const WAVES = [
  { foes: ['sloop', 'sloop', 'sloop'], note: 'Three sloops, and they want your gold.' },
  { foes: ['sloop', 'brig', 'sloop'], note: 'A brigantine sails with the sloops.' },
  { foes: ['brig', 'sloop', 'brig', 'sloop'], note: 'Two brigantines — the Widow is angry.' },
  { foes: ['brig', 'brig', 'sloop', 'sloop', 'sloop'], note: "The Widow's pack — hold the line." },
  { foes: ['brig', 'sloop', 'brig', 'brig', 'sloop'], note: 'Her whole squadron — make it count.' },
  { foes: ['boss', 'sloop', 'sloop'], note: 'Sink the Iron Maw — or feed the sharks.' },
];

// The charted sea: the window the painted chart fills, in canvas px.
// Shared by the chart screen (which draws it) and the game state (which
// sails the Jackdaw's marker across it) — one rect, one truth.
// The sea is 860 wide so a side rail on the right (x 900–1256) holds
// the wind panel and the four ground cards — the painted sea stays
// visible instead of buried under cards.
export const CHART_MAP = { x: 24, y: 128, w: 860, h: 560 };

// Where a ground's island sits on the painted sea, in canvas px.
export function groundPos(id) {
  const g = GROUNDS.find((x) => x.id === id);
  if (!g) return { x: CHART_MAP.x + CHART_MAP.w / 2, y: CHART_MAP.y + CHART_MAP.h / 2 };
  return { x: CHART_MAP.x + g.x * CHART_MAP.w, y: CHART_MAP.y + g.y * CHART_MAP.h };
}

// The four hunting grounds on the chart. Picking one shapes the next wave.
// Each ground carries its own two-line note for its card — never a shared line.
// Each ground also carries its own colour — coral, violet, teal, slate —
// used for her island badge, her ring, her card title and her price note,
// so a glance tells the grounds apart. The Jackdaw's own marker is gold,
// a colour no ground flies.
export const GROUNDS = [
  { id: 'shoals', name: 'CORAL SHOALS', color: '#c8452c', x: 0.24, y: 0.30, foes: 'sloops', wind: 'light', loot: '+loot', blurb: 'Shallow water, quick sloops, wrecks fat with gold.', note: ['Wrecks lie thick on the coral —', 'sail slow, and take the gold home.'] },
  { id: 'teeth', name: "WIDOW'S TEETH", color: '#7a4a9e', x: 0.62, y: 0.24, foes: 'brigantines', wind: 'strong', loot: 'normal', blurb: 'Sharp rocks, hard wind, the Widow hunts here.', note: ['The rocks bite hulls that hurry —', 'hard wind, hard fighting, hard prizes.'] },
  { id: 'rest', name: "GULL'S REST", color: '#0f7a6e', x: 0.30, y: 0.66, foes: 'mixed', wind: 'calm', loot: '+repair', blurb: 'Calm water, mixed sails, driftwood repairs.', note: ['Gulls nest where the guns fall silent —', 'driftwood and calm water mend a hull.'] },
  { id: 'lair', name: "MAW'S LAIR", color: '#1f2a44', x: 0.68, y: 0.68, foes: 'the boss', wind: 'wild', loot: 'rich', blurb: 'Deep black water. The Iron Maw waits.', note: ["Black water hides the Maw's wake —", 'only the bold sail in; few sail out.'] },
];

// The small named isles that make the Reach a sea, not four dots:
// rocks and cays too small for a harbour, each named on the chart so
// the water reads as charted and sailed. They are chart marks only —
// no card, no docking, no prices; the four grounds above are the ports.
export const MINOR_ISLES = [
  { id: 'gull-rock', name: 'GULL ROCK', x: 0.08, y: 0.10 },
  { id: 'salt-cay', name: 'SALT CAY', x: 0.45, y: 0.07 },
  { id: 'heron-isle', name: 'HERON ISLE', x: 0.80, y: 0.10 },
  { id: 'turtle-rock', name: 'TURTLE ROCK', x: 0.10, y: 0.52 },
  { id: 'rum-cay', name: 'RUM CAY', x: 0.90, y: 0.42 },
  { id: 'wreck-rock', name: 'WRECK ROCK', x: 0.45, y: 0.82 },
  { id: 'cormorant-rock', name: 'CORMORANT ROCK', x: 0.10, y: 0.82 },
  { id: 'black-sand-cay', name: 'BLACK SAND CAY', x: 0.88, y: 0.82 },
];

// The uncharted band along the bottom of the charted sea: water no
// captain has charted yet. Sail into it and the dark water gives up a
// new isle. One height, one truth — the chart draws it and the state
// sails it.
export const CHART_BAND_H = 64;

// The port that serves each hunting ground. The harbour between waves is
// this port: its market, its tavern, its shipyard, its contract board.
export const PORTS = {
  shoals: { name: 'PEARL JETTY', faction: 'The Salt Merchants', blurb: 'A bright little port on the coral — rich markets, fat convoys, sharp captains.' },
  teeth: { name: 'BLACKROCK QUAY', faction: 'The Free Captains', blurb: 'A hard port for hard men — cheap hands, dear rum, and no questions asked.' },
  rest: { name: 'GULLHAVEN', faction: 'The Tidewardens', blurb: 'A quiet harbour under white cliffs — safe roads, stiff tolls, honest scales.' },
  lair: { name: 'THE LAST LIGHT', faction: 'The Coral Charter', blurb: 'The last lit windows before the black water. The Maw waits beyond them.' },
};

// Market goods: base price per tonne. A port's real price is a stable hash
// of port + good, so every port trades differently and the numbers are
// always the same when you come back.
export const GOODS = [
  { id: 'rum', name: 'Rum', base: 20 },
  { id: 'coffee', name: 'Coffee', base: 26 },
  { id: 'silk', name: 'Silk', base: 68 },
  { id: 'iron', name: 'Iron', base: 38 },
  { id: 'timber', name: 'Timber', base: 16 },
  { id: 'tea', name: 'Tea', base: 32 },
];

// Shipyard refits: each level is bought once, with a real effect on the ship.
export const REFITS = [
  { id: 'guns', name: 'Long Guns', desc: '+2 balls in every broadside', price: 220, max: 3 },
  { id: 'plating', name: 'Oak Plating', desc: '+60 hull, and she takes a beating', price: 200, max: 3 },
  { id: 'canvas', name: 'Fine Canvas', desc: '+8% speed under any wind', price: 180, max: 3 },
  { id: 'hold', name: 'Deep Hold', desc: '+10 tonnes of cargo room', price: 150, max: 3 },
];

// Contracts on the harbour board. Sign up to two; they pay the moment their
// condition is met, wherever you are.
export const CONTRACTS = [
  { id: 'sloops', name: 'THREE SLOOPS BY DAWN', kind: 'sink-sloop', need: 3, reward: 300, desc: 'Put three sloops on the bottom.' },
  { id: 'widow', name: "THE WIDOW'S HEAD", kind: 'sink-brig', need: 1, reward: 450, desc: 'Sink a brigantine — any brigantine.' },
  { id: 'hold', name: 'A FULL HOLD', kind: 'hold', need: 15, reward: 350, desc: 'Sail with 15 tonnes in the hold.' },
  { id: 'five', name: 'NO QUARTER GIVEN', kind: 'sink-any', need: 5, reward: 500, desc: 'Sink five foes. No questions asked.' },
];

// Boarding moves: volley beats charge, charge beats hold, hold beats volley.
export const BOARDING_MOVES = [
  { id: 'volley', key: '1', name: 'Musket Volley', beats: 'Beats a Charge' },
  { id: 'charge', key: '2', name: 'Cutlass Charge', beats: 'Beats Hold the Rail' },
  { id: 'hold', key: '3', name: 'Hold the Rail', beats: 'Beats a Volley' },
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
