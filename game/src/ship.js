// The salvage skiff: thrust with inertia and drift, fuel that burns on every burn,
// a hull that asteroids and flares wear down, and docking at stations. The ship
// never teleports: position integrates velocity, velocity integrates thrust, and a
// light drag keeps a drifting ship from flying forever.
import { FIELD, SHIP, STATION } from './config.js';

/** A fresh ship, parked at Halcyon Gate with a full tank and a whole hull. */
export function createShip() {
  return {
    x: 150,
    y: 500,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    fuel: SHIP.fuelMax,
    fuelMax: SHIP.fuelMax,
    hull: SHIP.hullMax,
    thrusting: false,
    invulnerable: 0,
    dockedAt: null,
    upgrades: { engine: false, tank: false, scanner: false, cargo: false },
  };
}

/** Thrust multiplier from the engine upgrade; burn multiplier the same upgrade gives. */
export function thrustPower(ship) {
  return ship.upgrades.engine ? 1.3 : 1;
}
export function burnRate(ship) {
  return ship.upgrades.engine ? 0.8 : 1;
}
export function scanRange(ship) {
  return ship.upgrades.scanner ? 170 : 110;
}
export function cargoMax(ship) {
  return ship.upgrades.cargo ? 90 : 60;
}

/**
 * Advance the ship one fixed step. `drive` carries thrustX/thrustY in -1..1, brake,
 * and a waypoint the ship steers toward when no keys are held. Returns true while
 * the engines are actually burning.
 */
export function stepShip(ship, drive, dt) {
  let tx = drive.thrustX;
  let ty = drive.thrustY;
  if (tx === 0 && ty === 0 && drive.waypoint) {
    const dx = drive.waypoint.x - ship.x;
    const dy = drive.waypoint.y - ship.y;
    const distance = Math.hypot(dx, dy);
    if (distance > 24) {
      tx = dx / distance;
      ty = dy / distance;
    }
  }
  const magnitude = Math.hypot(tx, ty);
  ship.thrusting = false;
  if (magnitude > 0.01 && ship.fuel > 0) {
    const nx = tx / (magnitude || 1);
    const ny = ty / (magnitude || 1);
    const accel = SHIP.accel * thrustPower(ship);
    ship.vx += nx * accel * dt;
    ship.vy += ny * accel * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.thrustBurn * burnRate(ship) * dt);
    ship.angle = Math.atan2(ny, nx);
    ship.thrusting = true;
  }
  if (drive.brake) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 1) {
      const nx = ship.vx / speed;
      const ny = ship.vy / speed;
      const cut = Math.min(speed, SHIP.brake * dt);
      ship.vx -= nx * cut;
      ship.vy -= ny * cut;
    }
  }
  const drag = Math.exp(-SHIP.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed * thrustPower(ship)) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed * thrustPower(ship);
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed * thrustPower(ship);
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // The map has edges: bounce softly off them instead of leaving the system.
  if (ship.x < 16) { ship.x = 16; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > FIELD.width - 16) { ship.x = FIELD.width - 16; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 16) { ship.y = 16; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > FIELD.height - 16) { ship.y = FIELD.height - 16; ship.vy = -Math.abs(ship.vy) * 0.5; }
  if (ship.invulnerable > 0) ship.invulnerable -= dt;
  return ship.thrusting;
}

/** Which station the ship is docked at, if it is slow and close enough to one. */
export function dockedStation(ship, sites) {
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > STATION.dockSpeed) return null;
  for (const site of sites) {
    if (site.kind !== 'station') continue;
    if (Math.hypot(site.x - ship.x, site.y - ship.y) <= STATION.dockRange) return site;
  }
  return null;
}

/** True when the ship has no fuel, is barely moving and is nowhere near a dock: stranded. */
export function isStranded(ship, sites) {
  if (ship.fuel > 0) return false;
  if (Math.hypot(ship.vx, ship.vy) > 6) return false;
  return dockedStation(ship, sites) === null;
}
