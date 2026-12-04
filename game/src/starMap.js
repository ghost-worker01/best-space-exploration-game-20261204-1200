// The star map: the nine lantern sites from config, plus the fixed stars and nebula
// blobs the renderer paints behind them. Nothing here moves; hazards live in
// hazards.js and the ship in ship.js.
import { FIELD, SITES } from './config.js';

/** Build the map for a seed: sites copied fresh (so scanning can mark them), stars and nebulae placed. */
export function createStarMap(random) {
  const sites = SITES.map((site, index) => ({
    ...site,
    index,
    lantern: index + 1,
    scanned: false,
    remaining: site.amount,
  }));
  const stars = [];
  for (let i = 0; i < 210; i += 1) {
    stars.push({
      x: random() * FIELD.width,
      y: random() * FIELD.height,
      size: 0.6 + random() * 1.7,
      twinkle: random() * Math.PI * 2,
      warm: random() < 0.22,
    });
  }
  const nebulae = [];
  const hues = ['58, 90, 180', '120, 70, 160', '30, 120, 110', '160, 80, 60'];
  for (let i = 0; i < 5; i += 1) {
    nebulae.push({
      x: random() * FIELD.width,
      y: random() * FIELD.height,
      radius: 150 + random() * 190,
      hue: hues[i % hues.length],
    });
  }
  return { sites, stars, nebulae };
}

/** The nearest unscanned site to a point, or null when every lantern is charted. */
export function nearestUnscanned(map, x, y) {
  let best = null;
  let bestDistance = Infinity;
  for (const site of map.sites) {
    if (site.scanned) continue;
    const distance = Math.hypot(site.x - x, site.y - y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = site;
    }
  }
  return best;
}

/** The next lantern the chain wants: the lowest unscanned lantern number. */
export function nextLantern(map) {
  for (const site of map.sites) {
    if (!site.scanned) return site;
  }
  return null;
}
