// galaxy.js — the seeded star system: planets, derelict sites, asteroid belts,
// the home station, and the parallax starfield. Pure data, no drawing.

export const WORLD = { width: 5600, height: 3800 };

export function makeRng(seed) {
  let s = seed >>> 0;
  return function next() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const PLANET_TYPES = [
  { kind: "Verdant world", colors: ["#7fe3a8", "#2e9e6b", "#14532d"], yieldKind: "fuel", note: "Photosynthetic seas skimmed for drive fuel." },
  { kind: "Ember world", colors: ["#ffb36b", "#e2603a", "#6e2113"], yieldKind: "alloy", note: "Volcanic crust rich in hull-grade alloy." },
  { kind: "Frozen world", colors: ["#cfeaff", "#6fb7e8", "#1d4e7a"], yieldKind: "fuel", note: "Methane ice that refines cleanly into fuel." },
  { kind: "Dune world", colors: ["#ffe3a3", "#d9a44a", "#7a5216"], yieldKind: "shard", note: "Glass dunes hide singing starshards." },
  { kind: "Ocean world", colors: ["#8fd8ff", "#2f7fd0", "#123a6e"], yieldKind: "fuel", note: "One endless ocean; algae blooms feed the tanks." },
  { kind: "Crystal world", colors: ["#f3c6ff", "#a55eea", "#47186e"], yieldKind: "shard", note: "Crystal spires hum at a frequency the hull feels." },
  { kind: "Rust world", colors: ["#ffb08a", "#c65a35", "#5e2413"], yieldKind: "alloy", note: "Oxidised plains over buried machine cities." },
  { kind: "Jade world", colors: ["#a8ffd8", "#35b58a", "#0f4d3a"], yieldKind: "shard", note: "Jade reefs grow starshards like coral." },
];

const NAME_A = ["Vel", "Ora", "Thess", "Mir", "Kao", "Lun", "Aster", "Nym", "Sol", "Ith", "Bra", "Cyr"];
const NAME_B = ["ara", "une", "is", "ora", "eth", "ia", "on", "ara Prime", " Minor", "is Deep"];

export function buildGalaxy(seed) {
  const rng = makeRng(seed);
  const home = { x: 700, y: 1900, name: "Lantern Station", r: 54 };
  const planets = [];
  let guard = 0;
  while (planets.length < 12 && guard++ < 4000) {
    const x = 350 + rng() * (WORLD.width - 700);
    const y = 320 + rng() * (WORLD.height - 640);
    const r = 62 + rng() * 78;
    if (Math.hypot(x - home.x, y - home.y) < 620) continue;
    if (planets.some((p) => Math.hypot(p.x - x, p.y - y) < p.r + r + 430)) continue;
    const type = PLANET_TYPES[planets.length % PLANET_TYPES.length];
    const far = Math.hypot(x - home.x, y - home.y) / WORLD.width;
    planets.push({
      id: planets.length,
      name: NAME_A[Math.floor(rng() * NAME_A.length)] + NAME_B[Math.floor(rng() * NAME_B.length)],
      kind: type.kind,
      colors: type.colors,
      note: type.note,
      yieldKind: type.yieldKind,
      x, y, r,
      ring: rng() < 0.34,
      bandSeed: rng() * 100,
      richness: 1 + Math.round(far * 3 + rng()),
      charted: false,
      harvested: 0,
      scanned: false,
    });
  }
  const sites = [];
  const siteNames = ["Derelict freighter 'Pale Moth'", "Silent relay buoy", "Abandoned survey camp", "Frozen comet vault", "Broken generation ark"];
  for (let i = 0; i < siteNames.length; i++) {
    sites.push({
      id: i,
      name: siteNames[i],
      x: 500 + rng() * (WORLD.width - 1000),
      y: 400 + rng() * (WORLD.height - 800),
      r: 30,
      looted: false,
      scanned: false,
    });
  }
  const asteroids = [];
  for (let belt = 0; belt < 3; belt++) {
    const cx = 1500 + belt * 1550 + rng() * 400;
    const cy = 700 + rng() * 2400;
    for (let i = 0; i < 46; i++) {
      const a = rng() * Math.PI * 2;
      const d = 120 + rng() * 520;
      asteroids.push({
        x: cx + Math.cos(a) * d * 1.5,
        y: cy + Math.sin(a) * d * 0.62,
        r: 12 + rng() * 30,
        spin: rng() * Math.PI * 2,
        spinRate: (rng() - 0.5) * 0.7,
        driftX: (rng() - 0.5) * 9,
        driftY: (rng() - 0.5) * 9,
        seed: rng() * 100,
      });
    }
  }
  const stars = [];
  for (let i = 0; i < 900; i++) {
    stars.push({ x: rng() * WORLD.width, y: rng() * WORLD.height, z: 0.25 + rng() * 0.75, tw: rng() * Math.PI * 2 });
  }
  const nebulae = [];
  const nebColors = ["rgba(88,60,180,0.16)", "rgba(20,120,160,0.14)", "rgba(190,60,120,0.11)", "rgba(40,160,120,0.10)"];
  for (let i = 0; i < 9; i++) {
    nebulae.push({
      x: rng() * WORLD.width, y: rng() * WORLD.height,
      r: 420 + rng() * 640, color: nebColors[i % nebColors.length],
    });
  }
  return { home, planets, sites, asteroids, stars, nebulae };
}

export function nearestPlanet(galaxy, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const p of galaxy.planets) {
    const d = Math.hypot(p.x - x, p.y - y) - p.r;
    if (d < bestD) { bestD = d; best = p; }
  }
  return { planet: best, surfaceDist: bestD };
}
