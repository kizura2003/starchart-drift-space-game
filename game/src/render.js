// render.js — draws the drift: nebulae, planets, ship, HUD, minimap, log.
// Everything is canvas vector art; the interface is the ship's own console.

import { WORLD } from "./galaxy.js";
import { missionProgress } from "./state.js";

const W = 1280;
const H = 720;
const INK = "#e8f1ff";
const DIM = "#9fb6dd";
const ACCENT = "#ffd166";
const TEAL = "#4be3c3";

export function cameraFor(state) {
  const ship = state.ship;
  return {
    x: clamp(ship.x - W / 2, 0, WORLD.width - W),
    y: clamp(ship.y - H / 2, 0, WORLD.height - H),
  };
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

function panel(ctx, x, y, w, h, title) {
  ctx.save();
  ctx.fillStyle = "rgba(8, 14, 34, 0.82)";
  ctx.strokeStyle = "rgba(120, 170, 255, 0.45)";
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.stroke();
  if (title) {
    ctx.fillStyle = ACCENT;
    ctx.font = "bold 13px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(title, x + 14, y + 22);
  }
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, frac, color, label, value) {
  ctx.save();
  ctx.font = "bold 14px 'Segoe UI', system-ui, sans-serif";
  ctx.fillStyle = DIM;
  ctx.fillText(label, x, y + 4);
  ctx.fillStyle = "rgba(255,255,255,0.13)";
  roundRect(ctx, x + 74, y - 9, w, 13, 6);
  ctx.fill();
  ctx.fillStyle = frac < 0.25 ? "#ff6b6b" : color;
  if (frac > 0.01) {
    roundRect(ctx, x + 74, y - 9, Math.max(10, w * clamp(frac, 0, 1)), 13, 6);
    ctx.fill();
  }
  ctx.fillStyle = INK;
  ctx.fillText(value, x + 84 + w, y + 4);
  ctx.restore();
}

function drawBackdrop(ctx, state, cam) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, "#070d24");
  grad.addColorStop(0.55, "#05081a");
  grad.addColorStop(1, "#0a0f2e");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  for (const neb of state.galaxy.nebulae) {
    const x = neb.x - cam.x * 0.55;
    const y = neb.y - cam.y * 0.55;
    if (x < -neb.r || x > W + neb.r || y < -neb.r || y > H + neb.r) continue;
    const g = ctx.createRadialGradient(x, y, 0, x, y, neb.r);
    g.addColorStop(0, neb.color);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, neb.r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const star of state.galaxy.stars) {
    const x = star.x - cam.x * star.z;
    const y = star.y - cam.y * star.z;
    const sx = ((x % W) + W) % W;
    const sy = ((y % H) + H) % H;
    const tw = 0.55 + 0.45 * Math.sin(state.time * 2 + star.tw);
    ctx.fillStyle = `rgba(220,235,255,${0.25 + 0.65 * star.z * tw})`;
    const s = star.z > 0.85 ? 2.4 : 1.4;
    ctx.fillRect(sx, sy, s, s);
  }
}

function drawPlanet(ctx, state, cam, p) {
  const x = p.x - cam.x;
  const y = p.y - cam.y;
  if (x < -p.r * 2.4 || x > W + p.r * 2.4 || y < -p.r * 2.4 || y > H + p.r * 2.4) return;
  ctx.save();
  // atmosphere glow + harvest orbit ring
  const glow = ctx.createRadialGradient(x, y, p.r * 0.8, x, y, p.r * 1.55);
  glow.addColorStop(0, hexA(p.colors[1], 0.35));
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y, p.r * 1.55, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = p.charted ? "rgba(75,227,195,0.5)" : "rgba(160,190,255,0.28)";
  ctx.setLineDash([6, 8]);
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(x, y, p.r + 74, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  if (p.ring) {
    ctx.strokeStyle = hexA(p.colors[0], 0.55);
    ctx.lineWidth = p.r * 0.16;
    ctx.beginPath();
    ctx.ellipse(x, y, p.r * 1.55, p.r * 0.42, -0.32, Math.PI * 0.08, Math.PI * 0.92);
    ctx.stroke();
  }
  // body with terminator shading
  const body = ctx.createRadialGradient(x - p.r * 0.45, y - p.r * 0.45, p.r * 0.1, x, y, p.r * 1.05);
  body.addColorStop(0, p.colors[0]);
  body.addColorStop(0.55, p.colors[1]);
  body.addColorStop(1, p.colors[2]);
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(x, y, p.r, 0, Math.PI * 2); ctx.fill();
  ctx.clip();
  ctx.globalAlpha = 0.2;
  ctx.fillStyle = "#ffffff";
  for (let i = 0; i < 5; i++) {
    const by = y - p.r + ((i * 37 + p.bandSeed * 13) % (p.r * 2));
    ctx.beginPath();
    ctx.ellipse(x, by, p.r * 1.05, p.r * 0.13, 0.06 * Math.sin(p.bandSeed + i), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = "#000000";
  for (let i = 0; i < 7; i++) {
    const a = p.bandSeed + i * 2.39;
    const d = p.r * (0.25 + ((i * 29) % 60) / 100);
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, p.r * (0.07 + (i % 3) * 0.035), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const shade = ctx.createLinearGradient(x - p.r, y, x + p.r, y);
  shade.addColorStop(0.55, "rgba(0,0,0,0)");
  shade.addColorStop(1, "rgba(2,4,16,0.55)");
  ctx.fillStyle = shade;
  ctx.fillRect(x - p.r, y - p.r, p.r * 2, p.r * 2);
  ctx.restore();
  if (p.ring) {
    ctx.save();
    ctx.strokeStyle = hexA(p.colors[0], 0.8);
    ctx.lineWidth = p.r * 0.16;
    ctx.beginPath();
    ctx.ellipse(x, y, p.r * 1.55, p.r * 0.42, -0.32, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();
    ctx.restore();
  }
  // nameplate
  ctx.save();
  ctx.textAlign = "center";
  ctx.font = "bold 17px 'Segoe UI', system-ui, sans-serif";
  ctx.fillStyle = INK;
  ctx.shadowColor = "rgba(0,0,0,0.9)";
  ctx.shadowBlur = 6;
  ctx.fillText(`${p.charted ? "✓ " : ""}${p.name}`, x, y + p.r + 30);
  ctx.font = "13px 'Segoe UI', system-ui, sans-serif";
  ctx.fillStyle = p.scanned || p.charted ? TEAL : DIM;
  const sub = p.scanned || p.charted
    ? `${p.kind} · yields ${yieldLabel(p.yieldKind)} ×${p.richness}`
    : `${p.kind} · unscanned — press E nearby`;
  ctx.fillText(sub, x, y + p.r + 50);
  ctx.restore();
}

function yieldLabel(kind) {
  return kind === "shard" ? "starshards" : kind === "alloy" ? "alloy" : "fuel";
}

function hexA(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

function drawStation(ctx, state, cam) {
  const home = state.galaxy.home;
  const x = home.x - cam.x;
  const y = home.y - cam.y;
  if (x < -220 || x > W + 220 || y < -220 || y > H + 220) return;
  const ready = missionProgress(state).readyToReturn;
  ctx.save();
  ctx.strokeStyle = ready ? "rgba(255,209,102,0.9)" : "rgba(120,200,255,0.4)";
  ctx.setLineDash([10, 8]);
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(x, y, 128, state.time * 0.25, state.time * 0.25 + Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.translate(x, y);
  ctx.rotate(state.time * 0.12);
  ctx.strokeStyle = "#bcd6ff";
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.arc(0, 0, 46, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = "#5f83c4";
  ctx.lineWidth = 4;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 14, Math.sin(a) * 14);
    ctx.lineTo(Math.cos(a) * 46, Math.sin(a) * 46);
    ctx.stroke();
    ctx.fillStyle = i % 2 ? ACCENT : TEAL;
    ctx.beginPath(); ctx.arc(Math.cos(a) * 46, Math.sin(a) * 46, 7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = "#e8f1ff";
  ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#2f7fd0";
  ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.textAlign = "center";
  ctx.font = "bold 18px 'Segoe UI', system-ui, sans-serif";
  ctx.fillStyle = ACCENT;
  ctx.shadowColor = "rgba(0,0,0,0.9)"; ctx.shadowBlur = 6;
  ctx.fillText("⌂ Lantern Station", x, y + 92);
  ctx.font = "13px 'Segoe UI', system-ui, sans-serif";
  ctx.fillStyle = DIM;
  ctx.fillText(ready ? "MISSION COMPLETE — dock to come home!" : "dock ring · R refuel & repair for alloy", x, y + 112);
  ctx.restore();
}

function drawSite(ctx, state, cam, site) {
  const x = site.x - cam.x;
  const y = site.y - cam.y;
  if (x < -120 || x > W + 120 || y < -120 || y > H + 120) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(0.7 + Math.sin(state.time * 0.3 + site.id) * 0.08);
  ctx.fillStyle = site.looted ? "#4a5468" : "#8fa3c4";
  ctx.fillRect(-34, -9, 68, 18);
  ctx.fillStyle = "#5f83c4";
  ctx.fillRect(-52, -22, 26, 9);
  ctx.fillRect(26, 13, 26, 9);
  ctx.fillStyle = site.looted ? "#333c4e" : ACCENT;
  ctx.beginPath(); ctx.arc(18, 0, 6, 0, Math.PI * 2); ctx.fill();
  if (!site.looted && Math.sin(state.time * 3 + site.id * 2) > 0.4) {
    ctx.fillStyle = "#ff6b6b";
    ctx.beginPath(); ctx.arc(-30, -14, 4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  ctx.save();
  ctx.textAlign = "center";
  ctx.font = "bold 14px 'Segoe UI', system-ui, sans-serif";
  ctx.fillStyle = site.looted ? DIM : INK;
  ctx.shadowColor = "rgba(0,0,0,0.9)"; ctx.shadowBlur = 5;
  ctx.fillText(site.looted ? `${site.name} (salvaged)` : site.name, x, y + 48);
  ctx.restore();
}

function drawAsteroid(ctx, cam, a) {
  const x = a.x - cam.x;
  const y = a.y - cam.y;
  if (x < -80 || x > W + 80 || y < -80 || y > H + 80) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a.spin);
  ctx.fillStyle = "#6b5a4e";
  ctx.strokeStyle = "#97826e";
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const rr = a.r * (0.72 + 0.28 * Math.abs(Math.sin(a.seed + i * 1.7)));
    const px = Math.cos(ang) * rr;
    const py = Math.sin(ang) * rr;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.beginPath(); ctx.arc(-a.r * 0.25, a.r * 0.15, a.r * 0.22, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawShip(ctx, state, cam) {
  const ship = state.ship;
  const x = ship.x - cam.x;
  const y = ship.y - cam.y;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle);
  if (ship.thrust > 0.05) {
    const flame = 26 + ship.thrust * 34 + Math.sin(state.time * 40) * 6;
    const g = ctx.createLinearGradient(-16, 0, -16 - flame, 0);
    g.addColorStop(0, "rgba(255,240,190,0.95)");
    g.addColorStop(0.4, "rgba(255,150,60,0.8)");
    g.addColorStop(1, "rgba(255,80,40,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-14, -7);
    ctx.lineTo(-16 - flame, 0);
    ctx.lineTo(-14, 7);
    ctx.closePath();
    ctx.fill();
  }
  // hull: a lantern-prowed survey skiff
  ctx.fillStyle = "#e8f1ff";
  ctx.strokeStyle = "#7ea6e0";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(30, 0);
  ctx.lineTo(8, -11);
  ctx.lineTo(-16, -15);
  ctx.lineTo(-22, -6);
  ctx.lineTo(-22, 6);
  ctx.lineTo(-16, 15);
  ctx.lineTo(8, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#2f7fd0";
  ctx.beginPath();
  ctx.moveTo(4, -10); ctx.lineTo(-14, -20); ctx.lineTo(-18, -8); ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(4, 10); ctx.lineTo(-14, 20); ctx.lineTo(-18, 8); ctx.closePath(); ctx.fill();
  ctx.fillStyle = ACCENT;
  ctx.beginPath(); ctx.arc(30, 0, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#123a6e";
  ctx.beginPath(); ctx.ellipse(12, 0, 9, 5.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = TEAL;
  ctx.beginPath(); ctx.arc(-6, 0, 4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // velocity vector
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > 24) {
    ctx.save();
    ctx.strokeStyle = "rgba(75,227,195,0.55)";
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + ship.vx * 0.55, y + ship.vy * 0.55);
    ctx.stroke();
    ctx.restore();
  }
}

function drawHud(ctx, state) {
  const ship = state.ship;
  const prog = missionProgress(state);
  panel(ctx, 16, 16, 330, 172, "✦ STARCHART DRIFT · SURVEY SKIFF 'MOTHLIGHT'");
  bar(ctx, 30, 62, 150, ship.fuel / 100, "#ffb36b", "FUEL", `${Math.round(ship.fuel)}`);
  bar(ctx, 30, 92, 150, ship.hull / 100, "#4be3c3", "HULL", `${Math.round(ship.hull)}`);
  bar(ctx, 30, 122, 150, ship.energy / 100, "#8fd8ff", "SCAN", `${Math.round(ship.energy)}`);
  ctx.save();
  ctx.font = "bold 16px 'Segoe UI', system-ui, sans-serif";
  ctx.fillStyle = INK;
  ctx.fillText(`⬢ Alloy ${state.cargo.alloy}`, 30, 158);
  ctx.fillStyle = "#f3c6ff";
  ctx.fillText(`◆ Starshards ${state.cargo.shards}/${prog.shardGoal}`, 150, 158);
  ctx.fillStyle = DIM;
  ctx.font = "14px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(`Sol ${state.sol}`, 292, 158);
  ctx.restore();

  // objective ribbon
  panel(ctx, 372, 16, 536, 62);
  ctx.save();
  ctx.textAlign = "center";
  ctx.font = "bold 18px 'Segoe UI', system-ui, sans-serif";
  ctx.fillStyle = prog.readyToReturn ? ACCENT : INK;
  ctx.fillText(
    prog.readyToReturn
      ? "★ Chart complete — return to Lantern Station!"
      : `Mission: chart ${prog.charted}/${prog.chartGoal} worlds · gather ${prog.shards}/${prog.shardGoal} starshards · come home`,
    640, 44
  );
  ctx.font = "13px 'Segoe UI', system-ui, sans-serif";
  ctx.fillStyle = DIM;
  const speed = Math.round(Math.hypot(ship.vx, ship.vy));
  ctx.fillText(`drift ${speed} m/s${state.autopilot ? " · AUTOPILOT ON (T)" : ""} · farther worlds are richer`, 640, 66);
  ctx.restore();

  drawLog(ctx, state);
  drawMinimap(ctx, state);

  // controls footer
  ctx.save();
  ctx.font = "14px 'Segoe UI', system-ui, sans-serif";
  ctx.fillStyle = "rgba(8,14,34,0.75)";
  roundRect(ctx, 16, H - 44, 760, 30, 8);
  ctx.fill();
  ctx.fillStyle = DIM;
  ctx.fillText("WASD/arrows thrust · Shift boost · Space brake · E scan · F harvest/salvage · Click waypoint · T autopilot · R dock service", 28, H - 24);
  ctx.restore();

  if (state.message && state.time < state.messageUntil) {
    ctx.save();
    ctx.textAlign = "center";
    ctx.font = "bold 24px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = ACCENT;
    ctx.shadowColor = "rgba(0,0,0,0.95)";
    ctx.shadowBlur = 10;
    ctx.fillText(state.message, 640, 128);
    ctx.restore();
  }
  if (state.channel) {
    const frac = state.channel.progress / state.channel.duration;
    ctx.save();
    ctx.fillStyle = "rgba(8,14,34,0.85)";
    roundRect(ctx, 490, 600, 300, 44, 10);
    ctx.fill();
    ctx.fillStyle = TEAL;
    roundRect(ctx, 502, 626, 276 * clamp(frac, 0, 1), 8, 4);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.font = "bold 15px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(state.channel.label, 640, 620);
    ctx.restore();
  }
}

function drawLog(ctx, state) {
  panel(ctx, 934, 16, 330, 300, "📜 EXPEDITION LOG");
  ctx.save();
  let y = 62;
  for (const entry of state.log.slice(0, 8)) {
    ctx.font = "bold 13px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = TEAL;
    ctx.fillText(`Sol ${entry.sol} · ${entry.tag}`, 948, y);
    y += 17;
    ctx.font = "13px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = INK;
    for (const line of wrapText(ctx, entry.text, 302).slice(0, 2)) {
      ctx.fillText(line, 948, y);
      y += 16;
    }
    y += 7;
    if (y > 300) break;
  }
  ctx.restore();
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(" ");
  const lines = [];
  let line = "";
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = trial;
  }
  if (line) lines.push(line);
  return lines;
}

function drawMinimap(ctx, state) {
  const x = 934, y = 470, w = 330, h = 196;
  panel(ctx, x, y, w, h, "🗺 STARCHART");
  const sx = (wx) => x + 12 + (wx / WORLD.width) * (w - 24);
  const sy = (wy) => y + 34 + (wy / WORLD.height) * (h - 46);
  ctx.save();
  for (const p of state.galaxy.planets) {
    ctx.fillStyle = p.charted ? TEAL : p.scanned ? p.colors[0] : "rgba(180,200,235,0.55)";
    ctx.beginPath();
    ctx.arc(sx(p.x), sy(p.y), p.charted ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    if (p.charted) {
      ctx.fillStyle = INK;
      ctx.font = "bold 9px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("✓", sx(p.x), sy(p.y) + 3);
    }
  }
  for (const s of state.galaxy.sites) {
    if (!s.scanned && !s.looted) continue;
    ctx.fillStyle = s.looted ? "#5a6a86" : ACCENT;
    ctx.fillRect(sx(s.x) - 3.5, sy(s.y) - 3.5, 7, 7);
  }
  const home = state.galaxy.home;
  ctx.fillStyle = ACCENT;
  ctx.font = "bold 15px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("⌂", sx(home.x), sy(home.y) + 5);
  if (state.waypoint) {
    ctx.strokeStyle = ACCENT;
    ctx.lineWidth = 2;
    const wx = sx(state.waypoint.x), wy = sy(state.waypoint.y);
    ctx.beginPath();
    ctx.moveTo(wx - 7, wy - 7); ctx.lineTo(wx + 7, wy + 7);
    ctx.moveTo(wx + 7, wy - 7); ctx.lineTo(wx - 7, wy + 7);
    ctx.stroke();
  }
  const ship = state.ship;
  ctx.translate(sx(ship.x), sy(ship.y));
  ctx.rotate(ship.angle);
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(9, 0); ctx.lineTo(-6, -5); ctx.lineTo(-6, 5);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawOverlays(ctx, state) {
  if (state.phase === "title") {
    ctx.save();
    ctx.fillStyle = "rgba(3,6,18,0.55)";
    ctx.fillRect(0, 0, W, H);
    panel(ctx, 330, 150, 620, 400);
    ctx.textAlign = "center";
    ctx.fillStyle = ACCENT;
    ctx.font = "bold 58px Georgia, serif";
    ctx.fillText("STARCHART DRIFT", 640, 248);
    ctx.fillStyle = TEAL;
    ctx.font = "italic 20px Georgia, serif";
    ctx.fillText("chart the dark, gather the singing shards, come home", 640, 286);
    ctx.fillStyle = INK;
    ctx.font = "18px 'Segoe UI', system-ui, sans-serif";
    const lines = [
      "You pilot the survey skiff Mothlight from Lantern Station.",
      "Thrust and drift between 12 uncharted worlds. Scan (E) to reveal",
      "what a planet yields, harvest in its orbit ring (F), salvage",
      "derelicts, and mind your fuel — farther worlds pay richer.",
      "",
      "Chart 6 worlds · gather 5 starshards · return home.",
    ];
    lines.forEach((line, i) => ctx.fillText(line, 640, 336 + i * 28));
    ctx.fillStyle = ACCENT;
    ctx.font = "bold 24px 'Segoe UI', system-ui, sans-serif";
    if (Math.sin(state.time * 3) > -0.4) ctx.fillText("Press ENTER or click to launch", 640, 530);
    ctx.restore();
  }
  if (state.phase === "won" || state.phase === "lost") {
    ctx.save();
    ctx.fillStyle = state.phase === "won" ? "rgba(6,20,16,0.62)" : "rgba(20,6,10,0.66)";
    ctx.fillRect(0, 0, W, H);
    panel(ctx, 340, 170, 600, 360);
    ctx.textAlign = "center";
    ctx.fillStyle = state.phase === "won" ? TEAL : "#ff8a8a";
    ctx.font = "bold 48px Georgia, serif";
    ctx.fillText(state.phase === "won" ? "★ HOME AGAIN ★" : "SIGNAL LOST", 640, 262);
    ctx.fillStyle = INK;
    ctx.font = "19px 'Segoe UI', system-ui, sans-serif";
    wrapText(ctx, state.endReason, 520).forEach((line, i) => ctx.fillText(line, 640, 312 + i * 27));
    ctx.font = "bold 22px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = ACCENT;
    ctx.fillText(
      `Score ${state.score} · ${state.charted} worlds charted · ${state.cargo.shards} starshards · Sol ${state.sol}`,
      640, 420
    );
    ctx.fillStyle = DIM;
    ctx.font = "17px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText("Press ENTER for a new expedition (new star system)", 640, 472);
    ctx.restore();
  }
}

export function drawGame(ctx, state) {
  const cam = cameraFor(state);
  drawBackdrop(ctx, state, cam);
  // waypoint guide line
  if (state.waypoint && state.phase === "flying") {
    ctx.save();
    ctx.strokeStyle = "rgba(255,209,102,0.5)";
    ctx.setLineDash([8, 10]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(state.ship.x - cam.x, state.ship.y - cam.y);
    ctx.lineTo(state.waypoint.x - cam.x, state.waypoint.y - cam.y);
    ctx.stroke();
    ctx.setLineDash([]);
    const wx = state.waypoint.x - cam.x;
    const wy = state.waypoint.y - cam.y;
    ctx.strokeStyle = ACCENT;
    ctx.beginPath(); ctx.arc(wx, wy, 16 + Math.sin(state.time * 4) * 3, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = ACCENT;
    ctx.font = "bold 14px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("WAYPOINT", wx, wy - 26);
    ctx.restore();
  }
  for (const p of state.galaxy.planets) drawPlanet(ctx, state, cam, p);
  for (const s of state.galaxy.sites) drawSite(ctx, state, cam, s);
  for (const a of state.galaxy.asteroids) drawAsteroid(ctx, cam, a);
  drawStation(ctx, state, cam);
  if (state.scanPulse) {
    const pulse = state.scanPulse;
    ctx.save();
    ctx.strokeStyle = `rgba(75,227,195,${0.75 * (1 - pulse.r / pulse.max)})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(pulse.x - cam.x, pulse.y - cam.y, pulse.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(143,216,255,${0.4 * (1 - pulse.r / pulse.max)})`;
    ctx.beginPath();
    ctx.arc(pulse.x - cam.x, pulse.y - cam.y, pulse.r * 0.72, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  for (const particle of state.particles) {
    ctx.save();
    ctx.globalAlpha = clamp(particle.life, 0, 1);
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(particle.x - cam.x, particle.y - cam.y, particle.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  drawShip(ctx, state, cam);
  for (const floater of state.floaters) {
    ctx.save();
    ctx.globalAlpha = clamp(floater.life, 0, 1);
    ctx.font = "bold 20px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = floater.color;
    ctx.shadowColor = "rgba(0,0,0,0.9)";
    ctx.shadowBlur = 6;
    ctx.fillText(floater.text, floater.x - cam.x, floater.y - cam.y);
    ctx.restore();
  }
  drawHud(ctx, state);
  drawOverlays(ctx, state);
}
