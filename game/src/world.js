// The world: one state holding the map, the ship, the ledger, the discoveries and
// the hazards, advanced in fixed steps. It owns the clock (Sols), the end conditions
// (all nine lanterns charted, hull gone, stranded, or Sol 12 over) and the event log
// the renderer shows as the discovery log.
import { LAST_SOL, SOL_SECONDS, STEP } from './config.js';
import { createStarMap, nextLantern } from './starMap.js';
import { createShip, dockedStation, isStranded, stepShip } from './ship.js';
import { createLedger } from './economy.js';
import { addLog, chartSite, createDiscoveries, expeditionScore, stepScan } from './discoveries.js';
import { createHazards, stepHazards } from './hazards.js';

/** A fresh expedition for a seed: the ship at Halcyon Gate, Sol 1, nothing charted. */
export function createWorld(random) {
  return {
    random,
    map: createStarMap(random),
    ship: createShip(),
    ledger: createLedger(),
    discoveries: createDiscoveries(),
    hazards: createHazards(random),
    elapsed: 0,
    sol: 1,
    over: false,
    won: false,
    endReason: '',
    events: [],
  };
}

/** Reset the world in place, for a new game on the same seed. */
export function resetWorld(world) {
  const fresh = createWorld(world.random);
  Object.assign(world, fresh);
}

/** What the header shows for the next lantern the chain wants. */
export function nextLanternName(world) {
  const next = nextLantern(world.map);
  return next ? `NEXT LANTERN ${next.lantern} — ${next.name}` : 'ALL LANTERNS CHARTED';
}

/** The world's score, for the HUD and the end screen. */
export function worldScore(world) {
  return expeditionScore(world.ledger, world.discoveries);
}

/**
 * Advance the world one fixed step. `drive` is the ship's input for the step (see
 * ship.js); `actions` carries the one-shot keys (scan held, sell, refuel, buy).
 * Returns event strings the caller may announce.
 */
export function stepWorld(world, drive, actions, dt = STEP) {
  if (world.over) return [];
  const events = [];
  world.elapsed += dt;
  world.sol = Math.min(LAST_SOL, Math.floor(world.elapsed / SOL_SECONDS) + 1);
  stepShip(world.ship, drive, dt);
  world.ship.dockedAt = dockedStation(world.ship, world.map.sites);
  // Docking charts the station's lantern, the same as scanning charts the others:
  // the expedition starts docked at Halcyon Gate, so Lantern 1 is charted at once.
  if (world.ship.dockedAt && !world.ship.dockedAt.scanned) {
    chartSite(world.discoveries, world.ledger, world.ship, world.ship.dockedAt);
    events.push('charted');
  }
  const scanEvent = stepScan(world.discoveries, world.ship, world.ledger, world.map, actions.scan, dt);
  if (scanEvent === 'charted') events.push('charted');
  if (world.discoveries.found >= 9) {
    world.over = true;
    world.won = true;
    world.endReason = 'ALL NINE LANTERNS CHARTED';
  }
  const hazardEvents = stepHazards(world.hazards, world.ship, world.elapsed, world.random, dt);
  for (const event of hazardEvents) {
    if (event === 'asteroid') {
      addLog(world.discoveries, `Hull strike — asteroid, hull ${Math.round(world.ship.hull)}.`);
      events.push('asteroid');
    } else if (event === 'flare-warn') {
      addLog(world.discoveries, 'SOLAR FLARE INBOUND — clear the zone.');
      events.push('flare-warn');
    } else if (event === 'flare-live') {
      addLog(world.discoveries, 'Flare burning — hull drains in the glow.');
      events.push('flare-live');
    }
  }
  if (world.ship.hull <= 0) {
    world.over = true;
    world.won = false;
    world.endReason = 'HULL LOST — THE SKIFF BROKE APART';
    addLog(world.discoveries, 'Hull lost. The expedition ends here.');
  } else if (isStranded(world.ship, world.map.sites)) {
    world.over = true;
    world.won = false;
    world.endReason = 'STRANDED — OUT OF FUEL, OUT OF REACH';
    addLog(world.discoveries, 'Out of fuel, adrift. No dock in reach.');
  } else if (world.elapsed >= LAST_SOL * SOL_SECONDS) {
    world.over = true;
    world.won = world.discoveries.found >= 9;
    world.endReason = world.won ? 'ALL NINE LANTERNS CHARTED' : `SOL ${LAST_SOL} ENDED — ${world.discoveries.found}/9 LANTERNS`;
    addLog(world.discoveries, `Sol ${LAST_SOL} ended. ${world.discoveries.found} of 9 lanterns charted.`);
  }
  return events;
}
