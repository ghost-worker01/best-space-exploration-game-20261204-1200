// Hazards: drifting asteroids that bruise the hull on impact, and solar flares that
// warn, then burn a circle of space for a few seconds. Both are seeded, so the same
// seed gives the same field and the same flare schedule.
import { ASTEROIDS, FIELD, FLARE } from './config.js';

/** A fresh hazard field: asteroids scattered away from the home dock, flares on schedule. */
export function createHazards(random) {
  const asteroids = [];
  for (let i = 0; i < ASTEROIDS.count; i += 1) {
    let x = 0;
    let y = 0;
    let tries = 0;
    do {
      x = 60 + random() * (FIELD.width - 120);
      y = 60 + random() * (FIELD.height - 120);
      tries += 1;
    } while (tries < 20 && Math.hypot(x - 150, y - 560) < 120);
    const angle = random() * Math.PI * 2;
    const speed = 6 + random() * ASTEROIDS.maxSpeed;
    asteroids.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: ASTEROIDS.minRadius + random() * (ASTEROIDS.maxRadius - ASTEROIDS.minRadius),
      spin: (random() - 0.5) * 1.6,
      rotation: random() * Math.PI * 2,
      points: 7 + Math.floor(random() * 3),
      wobble: Array.from({ length: 10 }, () => 0.75 + random() * 0.45),
    });
  }
  return {
    asteroids,
    flare: { nextAt: FLARE.firstAt, state: 'quiet', timer: 0, x: FIELD.width / 2, y: FIELD.height / 2 },
    flareCount: 0,
  };
}

/**
 * Advance hazards one step and resolve their damage. Returns event strings for the
 * world to log: 'asteroid' when a rock hits the ship, 'flare-warn' and 'flare-live'
 * when a flare starts warning and burning, 'flare-over' when it fades.
 */
export function stepHazards(hazards, ship, elapsed, random, dt) {
  const events = [];
  for (const rock of hazards.asteroids) {
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.rotation += rock.spin * dt;
    if (rock.x < -30) rock.x = FIELD.width + 30;
    if (rock.x > FIELD.width + 30) rock.x = -30;
    if (rock.y < -30) rock.y = FIELD.height + 30;
    if (rock.y > FIELD.height + 30) rock.y = -30;
    const distance = Math.hypot(rock.x - ship.x, rock.y - ship.y);
    if (distance < rock.radius + 11 && ship.invulnerable <= 0) {
      ship.hull = Math.max(0, ship.hull - ASTEROIDS.damage);
      ship.invulnerable = 1.2;
      ship.vx += ((ship.x - rock.x) / (distance || 1)) * 120;
      ship.vy += ((ship.y - rock.y) / (distance || 1)) * 120;
      events.push('asteroid');
    }
  }
  const flare = hazards.flare;
  if (flare.state === 'quiet' && elapsed >= flare.nextAt) {
    flare.state = 'warn';
    flare.timer = FLARE.warnSeconds;
    flare.x = 120 + random() * (FIELD.width - 240);
    flare.y = 120 + random() * (FIELD.height - 240);
    events.push('flare-warn');
  } else if (flare.state === 'warn') {
    flare.timer -= dt;
    if (flare.timer <= 0) {
      flare.state = 'live';
      flare.timer = FLARE.liveSeconds;
      hazards.flareCount += 1;
      events.push('flare-live');
    }
  } else if (flare.state === 'live') {
    flare.timer -= dt;
    const distance = Math.hypot(flare.x - ship.x, flare.y - ship.y);
    if (distance < FLARE.radius) {
      ship.hull = Math.max(0, ship.hull - FLARE.drain * dt);
    }
    if (flare.timer <= 0) {
      flare.state = 'quiet';
      flare.nextAt = elapsed + FLARE.every;
      events.push('flare-over');
    }
  }
  return events;
}
