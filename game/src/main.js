// main.js — Starchart Drift expedition loop: thrust-and-drift flight, scanning,
// harvesting, salvage, docking, and the win/lose judgement of the mission.

import { WORLD, nearestPlanet } from "./galaxy.js";
import { createExpedition, addLog, announce, missionProgress, endExpedition } from "./state.js";
import { createInput } from "./input.js";
import { drawGame, cameraFor } from "./render.js";
import { unlockAudio, sfx } from "./audio.js";

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");
const input = createInput(canvas);
const params = new URLSearchParams(location.search);
let seed = Number(params.get("seed")) || 20261207;
let state = createExpedition(seed);

const THRUST = 265;
const BOOST = 1.9;
const MAX_SPEED = 430;

function burst(x, y, color, count = 22, speed = 130) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.7);
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: 0.7 + Math.random() * 0.7, size: 2 + Math.random() * 3.5, color,
    });
  }
}

function floater(x, y, text, color = "#ffd166") {
  state.floaters.push({ x, y, text, color, life: 1.6 });
}

function scanWorlds() {
  const ship = state.ship;
  if (ship.energy < 25) { announce(state, "Scan array recharging…"); return; }
  ship.energy -= 25;
  state.scanPulse = { x: ship.x, y: ship.y, r: 10, max: 980 };
  sfx.scan();
  let found = 0;
  for (const p of state.galaxy.planets) {
    if (!p.scanned && Math.hypot(p.x - ship.x, p.y - ship.y) < 980) {
      p.scanned = true;
      found++;
      addLog(state, `Scan · ${p.name}`, `${p.kind}. ${p.note} Yield: ${p.yieldKind} ×${p.richness}.`);
    }
  }
  for (const s of state.galaxy.sites) {
    if (!s.scanned && Math.hypot(s.x - ship.x, s.y - ship.y) < 980) {
      s.scanned = true;
      found++;
      addLog(state, "Scan · contact", `${s.name} — salvageable. Marked on the starchart.`);
    }
  }
  announce(state, found ? `✦ Scan complete: ${found} contact${found > 1 ? "s" : ""} charted on the map` : "✦ Scan complete: empty dark");
}

function harvestPlanet(p) {
  const ship = state.ship;
  const first = !p.charted;
  if (first) {
    p.charted = true;
    p.scanned = true;
    state.charted++;
  }
  p.harvested++;
  const amount = p.richness + (first ? 1 : 0);
  let gained = "";
  if (p.yieldKind === "fuel") {
    ship.fuel = Math.min(100, ship.fuel + amount * 11);
    gained = `+${amount * 11} fuel`;
  } else if (p.yieldKind === "alloy") {
    state.cargo.alloy += amount * 2;
    gained = `+${amount * 2} alloy`;
  } else {
    const shards = Math.max(1, Math.round(amount / 3));
    state.cargo.shards += shards;
    gained = `+${shards} starshard${shards > 1 ? "s" : ""} ◆`;
  }
  burst(p.x, p.y - p.r, "#ffd166", 30, 170);
  floater(ship.x, ship.y - 52, gained, p.yieldKind === "shard" ? "#f3c6ff" : "#ffd166");
  if (first) {
    sfx.discovery();
    announce(state, `★ ${p.name} charted! (${state.charted} worlds)  ${gained}`);
    addLog(state, `Discovery · ${p.name}`, `${p.note} Harvested ${gained}.`);
  } else {
    sfx.harvest();
    announce(state, `${p.name} harvest: ${gained}`);
    addLog(state, `Harvest · ${p.name}`, `Orbit scoops gathered ${gained}.`);
  }
  if (missionProgress(state).readyToReturn) {
    announce(state, "★ Chart complete — return to Lantern Station!", 5);
    addLog(state, "Mission", "Goals met. The lantern is lit for your return.");
  }
}

function salvageSite(site) {
  site.looted = true;
  const alloy = 5 + site.id * 2;
  state.cargo.alloy += alloy;
  state.ship.fuel = Math.min(100, state.ship.fuel + 18);
  burst(site.x, site.y, "#8fd8ff", 26, 150);
  floater(state.ship.x, state.ship.y - 52, `+${alloy} alloy · +18 fuel`, "#8fd8ff");
  sfx.harvest();
  announce(state, `Salvaged ${site.name}: +${alloy} alloy, +18 fuel`);
  addLog(state, `Salvage · ${site.name}`, "Cut free alloy plating and a sealed fuel cell. Someone lived here once.");
}

function dockService() {
  const ship = state.ship;
  const home = state.galaxy.home;
  if (Math.hypot(ship.x - home.x, ship.y - home.y) > 150) return false;
  if (missionProgress(state).readyToReturn) {
    burst(home.x, home.y, "#ffd166", 60, 240);
    sfx.dock();
    endExpedition(state, true, "The Mothlight slides into Lantern Station's ring, hold full of singing shards and a chart of new worlds. The drift has names now — yours.");
    return true;
  }
  if (state.cargo.alloy >= 4 && (ship.fuel < 96 || ship.hull < 96)) {
    state.cargo.alloy -= 4;
    ship.fuel = 100;
    ship.hull = 100;
    sfx.dock();
    announce(state, "Docked: refuelled & repaired for 4 alloy");
    addLog(state, "Lantern Station", "Tanks full, hull patched. The chart still calls.");
  } else {
    announce(state, "Dock ring: need 4 alloy to refuel & repair");
  }
  return true;
}

function tryInteract() {
  if (state.channel) return;
  const ship = state.ship;
  const { planet, surfaceDist } = nearestPlanet(state.galaxy, ship.x, ship.y);
  const site = state.galaxy.sites.find((s) => !s.looted && Math.hypot(s.x - ship.x, s.y - ship.y) < 130);
  if (planet && surfaceDist < 150) {
    state.channel = {
      progress: 0, duration: 1.6,
      label: planet.charted ? `Harvesting ${planet.name}…` : `Charting & harvesting ${planet.name}…`,
      done: () => harvestPlanet(planet),
    };
  } else if (site) {
    state.channel = {
      progress: 0, duration: 1.4,
      label: `Salvaging ${site.name}…`,
      done: () => salvageSite(site),
    };
  } else if (!dockService()) {
    announce(state, "Nothing in reach — enter a planet's dashed orbit ring, then press F");
  }
}

function updateShip(dt) {
  const ship = state.ship;
  let ax = 0;
  let ay = 0;
  if (input.held("KeyA", "ArrowLeft")) ax -= 1;
  if (input.held("KeyD", "ArrowRight")) ax += 1;
  if (input.held("KeyW", "ArrowUp")) ay -= 1;
  if (input.held("KeyS", "ArrowDown")) ay += 1;

  if (state.autopilot && state.waypoint && ax === 0 && ay === 0) {
    const dx = state.waypoint.x - ship.x;
    const dy = state.waypoint.y - ship.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 70) {
      state.autopilot = false;
      announce(state, "Waypoint reached — autopilot off");
    } else {
      const wantVx = (dx / dist) * Math.min(300, dist * 0.8);
      const wantVy = (dy / dist) * Math.min(300, dist * 0.8);
      ax = (wantVx - ship.vx) / 160;
      ay = (wantVy - ship.vy) / 160;
      const m = Math.hypot(ax, ay);
      if (m > 1) { ax /= m; ay /= m; }
    }
  }

  const boosting = input.held("ShiftLeft", "ShiftRight");
  const thrusting = (ax !== 0 || ay !== 0) && ship.fuel > 0;
  ship.thrust = thrusting ? (boosting ? 1 : 0.55) : Math.max(0, ship.thrust - dt * 4);
  if (thrusting) {
    const power = THRUST * (boosting ? BOOST : 1);
    const m = Math.hypot(ax, ay) || 1;
    ship.vx += (ax / m) * power * dt;
    ship.vy += (ay / m) * power * dt;
    ship.fuel = Math.max(0, ship.fuel - dt * (boosting ? 3.4 : 1.55));
    ship.angle = Math.atan2(ay, ax);
    if (Math.random() < 0.75) {
      state.particles.push({
        x: ship.x - Math.cos(ship.angle) * 24, y: ship.y - Math.sin(ship.angle) * 24,
        vx: -ship.vx * 0.25 + (Math.random() - 0.5) * 40,
        vy: -ship.vy * 0.25 + (Math.random() - 0.5) * 40,
        life: 0.45, size: 2.5, color: boosting ? "#8fd8ff" : "#ffb36b",
      });
    }
  }
  if (input.held("Space")) {
    ship.vx *= Math.pow(0.12, dt);
    ship.vy *= Math.pow(0.12, dt);
    ship.fuel = Math.max(0, ship.fuel - dt * 0.7);
  }
  // gentle gravity wells make close orbits a real decision
  for (const p of state.galaxy.planets) {
    const dx = p.x - ship.x;
    const dy = p.y - ship.y;
    const d = Math.hypot(dx, dy);
    if (d > p.r && d < p.r + 260) {
      const pull = 5200 / Math.max(60, d);
      ship.vx += (dx / d) * pull * dt;
      ship.vy += (dy / d) * pull * dt;
    }
    if (d < p.r + 16) {
      const nx = (ship.x - p.x) / (d || 1);
      const ny = (ship.y - p.y) / (d || 1);
      ship.x = p.x + nx * (p.r + 16);
      ship.y = p.y + ny * (p.r + 16);
      ship.vx = nx * 90;
      ship.vy = ny * 90;
    }
  }
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > MAX_SPEED) {
    ship.vx = (ship.vx / speed) * MAX_SPEED;
    ship.vy = (ship.vy / speed) * MAX_SPEED;
  }
  if (!thrusting && speed > 30) ship.angle = Math.atan2(ship.vy, ship.vx);
  ship.x = Math.max(30, Math.min(WORLD.width - 30, ship.x + ship.vx * dt));
  ship.y = Math.max(30, Math.min(WORLD.height - 30, ship.y + ship.vy * dt));
  ship.energy = Math.min(100, ship.energy + dt * 7);
}

function updateHazards(dt) {
  const ship = state.ship;
  for (const a of state.galaxy.asteroids) {
    a.spin += a.spinRate * dt;
    a.x += a.driftX * dt;
    a.y += a.driftY * dt;
    const d = Math.hypot(a.x - ship.x, a.y - ship.y);
    if (d < a.r + 20 && state.time > (a.hitAt || 0)) {
      a.hitAt = state.time + 1.2;
      const impact = Math.hypot(ship.vx, ship.vy);
      const damage = Math.round(4 + impact / 22);
      ship.hull = Math.max(0, ship.hull - damage);
      const nx = (ship.x - a.x) / (d || 1);
      const ny = (ship.y - a.y) / (d || 1);
      ship.vx = nx * 190;
      ship.vy = ny * 190;
      burst(ship.x, ship.y, "#ff8a8a", 18, 160);
      floater(ship.x, ship.y - 46, `HULL −${damage}`, "#ff8a8a");
      sfx.thud();
      addLog(state, "Impact", `Asteroid strike. Hull at ${Math.round(ship.hull)}%.`);
    }
  }
}

function checkEnd() {
  const ship = state.ship;
  if (ship.hull <= 0) {
    burst(ship.x, ship.y, "#ff8a8a", 70, 260);
    endExpedition(state, false, "The Mothlight breaks up in the belt. Lantern Station keeps her light on for a ship that will not answer.");
  } else if (ship.fuel <= 0 && Math.hypot(ship.vx, ship.vy) < 14) {
    const home = state.galaxy.home;
    if (Math.hypot(ship.x - home.x, ship.y - home.y) > 170) {
      endExpedition(state, false, "Tanks dry, drift spent. The Mothlight becomes one more derelict for the next chart-maker to salvage.");
    }
  }
}

function update(dt) {
  state.time += dt;
  state.sol = 1 + Math.floor(state.time / 75);
  for (const particle of state.particles) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const floaterItem of state.floaters) {
    floaterItem.y -= dt * 34;
    floaterItem.life -= dt * 0.75;
  }
  state.floaters = state.floaters.filter((f) => f.life > 0);
  if (state.scanPulse) {
    state.scanPulse.r += dt * 720;
    if (state.scanPulse.r >= state.scanPulse.max) state.scanPulse = null;
  }

  if (state.phase === "title") {
    if (input.consumePress("Enter") || input.mouse.clicked) {
      unlockAudio();
      state.phase = "flying";
      announce(state, "✦ Expedition launched — scan with E, harvest with F", 4);
    }
    return;
  }
  if (state.phase === "won" || state.phase === "lost") {
    if (input.consumePress("Enter") || input.mouse.clicked) {
      seed += 1;
      state = createExpedition(seed);
      state.phase = "flying";
    }
    return;
  }

  if (input.mouse.clicked) {
    unlockAudio();
    const cam = cameraFor(state);
    state.waypoint = { x: input.mouse.x + cam.x, y: input.mouse.y + cam.y };
    announce(state, "Waypoint set — press T for autopilot", 2);
  }
  if (input.consumePress("KeyT")) {
    state.autopilot = !state.autopilot && Boolean(state.waypoint);
    announce(state, state.autopilot ? "Autopilot engaged" : "Autopilot off", 2);
  }
  if (input.consumePress("KeyE")) scanWorlds();
  if (input.consumePress("KeyF")) tryInteract();
  if (input.consumePress("KeyR")) dockService();

  if (state.channel) {
    state.channel.progress += dt;
    if (Math.random() < 0.5) {
      burst(state.ship.x + (Math.random() - 0.5) * 60, state.ship.y + 30, "#4be3c3", 2, 60);
    }
    if (state.channel.progress >= state.channel.duration) {
      const done = state.channel.done;
      state.channel = null;
      done();
    }
  }
  updateShip(dt);
  updateHazards(dt);
  // Low-fuel warning: route planning is the game, so make the stakes audible.
  if (state.ship.fuel < 22 && state.time > (state.fuelWarnedAt || 0) + 14) {
    state.fuelWarnedAt = state.time;
    sfx.alarm();
    announce(state, "⚠ Fuel low — harvest a fuel world or head for Lantern Station", 3.6);
    addLog(state, "Warning", `Fuel at ${Math.round(state.ship.fuel)}. Plan the route home.`);
  }
  checkEnd();
}

// Screenshot staging: ?shot=cover|scan|harvest|home places the ship mid-expedition
// using the game's own actions, so captures are real renders of real play states.
function stageShot(name) {
  state.phase = "flying";
  const planets = [...state.galaxy.planets].sort(
    (a, b) => Math.hypot(a.x - state.galaxy.home.x, a.y - state.galaxy.home.y) -
              Math.hypot(b.x - state.galaxy.home.x, b.y - state.galaxy.home.y)
  );
  const ship = state.ship;
  if (name === "cover") {
    const p = planets[2];
    ship.x = p.x - p.r - 190; ship.y = p.y + 60;
    ship.vx = 150; ship.vy = -38; ship.angle = -0.24; ship.thrust = 0.8;
    state.sol = 2;
    harvestPlanet(planets[0]);
    harvestPlanet(planets[1]);
    ship.fuel = 74; ship.hull = 88; ship.energy = 65;
    state.cargo.alloy = 14; state.cargo.shards = 2;
    state.floaters = [];
    floater(ship.x, ship.y - 56, "+2 starshards ◆", "#f3c6ff");
    p.scanned = true;
    state.waypoint = { x: p.x, y: p.y };
    state.time = 96; state.sol = 2;
    announce(state, `Approaching ${p.name} — enter the orbit ring and press F`, 999);
  } else if (name === "scan") {
    const p = planets[4];
    ship.x = p.x + 430; ship.y = p.y + 170;
    ship.vx = -90; ship.vy = -50; ship.angle = -2.64; ship.thrust = 0.6;
    state.sol = 3;
    harvestPlanet(planets[0]);
    harvestPlanet(planets[1]);
    harvestPlanet(planets[2]);
    ship.fuel = 58; ship.hull = 92; ship.energy = 65;
    state.cargo.alloy = 19; state.cargo.shards = 3;
    state.floaters = [];
    scanWorlds();
    ship.energy = 40;
    state.scanPulse.r = 560;
    state.time = 210; state.sol = 3;
    announce(state, "✦ Scan complete: new worlds marked on the starchart", 999);
  } else if (name === "harvest") {
    const p = planets.find((pl) => pl.yieldKind === "shard") || planets[3];
    ship.x = p.x - p.r - 96; ship.y = p.y - 30;
    ship.vx = 40; ship.vy = 26; ship.angle = 0.4; ship.thrust = 0.3;
    state.sol = 3;
    harvestPlanet(planets[0]);
    harvestPlanet(planets[1]);
    harvestPlanet(p);
    ship.fuel = 63; ship.hull = 81; ship.energy = 82;
    state.cargo.alloy = 11; state.cargo.shards = 4;
    state.floaters = [];
    floater(ship.x, ship.y - 56, "+1 starshard ◆", "#f3c6ff");
    state.channel = { progress: 1.1, duration: 1.6, label: `Harvesting ${p.name}…`, done: () => {} };
    state.time = 160; state.sol = 3;
  } else if (name === "home") {
    const home = state.galaxy.home;
    ship.x = home.x + 210; ship.y = home.y - 90;
    ship.vx = -120; ship.vy = 55; ship.angle = 2.72; ship.thrust = 0.7;
    state.sol = 6;
    for (let i = 0; i < 6; i++) harvestPlanet(planets[i]);
    ship.fuel = 31; ship.hull = 67; ship.energy = 90;
    state.cargo.alloy = 23; state.cargo.shards = 6;
    state.floaters = [];
    state.waypoint = { x: home.x, y: home.y };
    state.time = 430; state.sol = 6;
    announce(state, "★ Chart complete — return to Lantern Station!", 999);
  }
}

const shot = params.get("shot");
if (shot) stageShot(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) update(dt);
  else state.time += dt * 0.25;
  drawGame(ctx, state);
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
