// state.js — one expedition's mutable state: ship, resources, mission, log.

import { buildGalaxy } from "./galaxy.js";

export const MISSION = { chartGoal: 6, shardGoal: 5 };

export function createExpedition(seed) {
  const galaxy = buildGalaxy(seed);
  const state = {
    seed,
    galaxy,
    phase: "title", // title | flying | won | lost
    time: 0,
    sol: 1,
    ship: {
      x: galaxy.home.x + 150, y: galaxy.home.y,
      vx: 0, vy: 0, angle: 0, thrust: 0,
      fuel: 100, hull: 100, energy: 100,
    },
    cargo: { alloy: 6, shards: 0 },
    charted: 0,
    waypoint: null,
    autopilot: false,
    scanPulse: null,
    channel: null,
    particles: [],
    floaters: [],
    log: [],
    message: "",
    messageUntil: 0,
    score: 0,
    endReason: "",
  };
  addLog(state, "Lantern Station", "Expedition chart opened. The drift awaits.");
  addLog(state, "Mission", `Chart ${MISSION.chartGoal} worlds, gather ${MISSION.shardGoal} starshards, come home.`);
  return state;
}

export function addLog(state, tag, text) {
  state.log.unshift({ sol: state.sol, tag, text });
  if (state.log.length > 30) state.log.length = 30;
}

export function announce(state, text, seconds = 3.2) {
  state.message = text;
  state.messageUntil = state.time + seconds;
}

export function missionProgress(state) {
  return {
    charted: state.charted,
    chartGoal: MISSION.chartGoal,
    shards: state.cargo.shards,
    shardGoal: MISSION.shardGoal,
    readyToReturn: state.charted >= MISSION.chartGoal && state.cargo.shards >= MISSION.shardGoal,
  };
}

export function computeScore(state) {
  const ship = state.ship;
  return Math.round(
    state.charted * 400 +
    state.cargo.shards * 350 +
    state.cargo.alloy * 25 +
    ship.fuel * 4 +
    ship.hull * 6 -
    (state.sol - 1) * 120
  );
}

export function endExpedition(state, won, reason) {
  state.phase = won ? "won" : "lost";
  state.endReason = reason;
  state.score = Math.max(0, computeScore(state)) + (won ? 2000 : 0);
  addLog(state, won ? "Home" : "Signal lost", reason);
}
