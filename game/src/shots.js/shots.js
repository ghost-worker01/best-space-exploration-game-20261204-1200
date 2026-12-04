// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot (thrust toward the nearest unscanned lantern, scan when in range, brake
// before overshooting, keep clear of rocks it can see), so the frame is what a short
// game really looks like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { nearestUnscanned } from './starMap.js';
import { dockedStation } from './ship.js';
import { buyFuel, sellAllCargo } from './economy.js';
import { resetWorld, stepWorld } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 22;
const END_LIMIT_SECONDS = 600;

/**
 * Steer the ship toward `target` while dodging the nearest rock: returns thrust in
 * -1..1 on each axis. When the ship is close and slow, it holds still to scan.
 */
export function autopilotDrive(world, careful) {
  const ship = world.ship;
  const target = nearestUnscanned(world.map, ship.x, ship.y);
  const drive = { thrustX: 0, thrustY: 0, brake: false, waypoint: null };
  if (!target) return drive;
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const distance = Math.hypot(dx, dy);
  const speed = Math.hypot(ship.vx, ship.vy);
  if (distance < 95 && speed < 60) {
    drive.brake = true;
    return drive;
  }
  let nx = dx / (distance || 1);
  let ny = dy / (distance || 1);
  if (careful) {
    // A rock straight ahead: slide sideways around it instead of into it.
    for (const rock of world.hazards.asteroids) {
      const rx = rock.x - ship.x;
      const ry = rock.y - ship.y;
      const along = rx * nx + ry * ny;
      const across = Math.abs(rx * -ny + ry * nx);
      if (along > 0 && along < 90 && across < rock.radius + 26) {
        const side = rx * -ny + ry * nx >= 0 ? 1 : -1;
        // Steer perpendicular to the line to the target, on the clearer side.
        nx = (-dy / (distance || 1)) * side;
        ny = (dx / (distance || 1)) * side;
        break;
      }
    }
  }
  // Do not outrun the brakes: ease off when the stopping distance covers the gap.
  // The reckless pilot never eases off: it overshoots, turns around, and burns fuel
  // doing it, as a hurried player does.
  const stopDistance = (speed * speed) / (2 * 420);
  if (careful && distance < stopDistance + 30 && speed > 40) {
    drive.brake = true;
    return drive;
  }
  drive.thrustX = nx;
  drive.thrustY = ny;
  return drive;
}

/**
 * Play the world forward for one scene. Returns the screen to draw over it and the
 * best score to show. The play pilot refuels and sells when docked; the end pilot
 * never docks, so it runs dry or breaks apart, as a hurried player does.
 */
export function stageShot(name, world) {
  resetWorld(world);
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      stepWorld(world, { thrustX: 0, thrustY: 0, brake: false, waypoint: null }, { scan: false });
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const careful = name === 'play';
  for (let index = 0; index < limit / STEP; index += 1) {
    if (world.over) break;
    const drive = autopilotDrive(world, careful);
    const station = dockedStation(world.ship, world.map.sites);
    const actions = { scan: true };
    stepWorld(world, drive, actions);
    if (careful && station) {
      if (world.ship.fuel < 70) buyFuel(world.ledger, world.ship, 100);
      sellAllCargo(world.ledger);
    }
  }
  const over = world.over;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: 0 };
}
