// Discoveries and the Lantern Chain: scanning a site charts it, logs the find, and
// pays a discovery value that grows when the scan follows the lantern order. The
// chain is the game's named twist: scan 1..9 in order and every find pays double,
// triple, and onward — break the order and the chain falls back to one.
import { RESOURCES, SCAN } from './config.js';
import { stowCargo } from './economy.js';
import { scanRange } from './ship.js';

/** A fresh discovery record: an empty log, no chain, nothing charted. */
export function createDiscoveries() {
  return {
    log: [],
    chain: 0,
    chainBest: 0,
    found: 0,
    value: 0,
    scanning: null,
  };
}

/** Credits per unit, by resource key — the same prices the stations pay. */
const UNIT_VALUE = { helium3: 6, ferrite: 4, xenocrystal: 14 };

/** The value of charting `site` with the current chain multiplier. */
export function discoveryValue(site, chain) {
  const haul = site.resource ? site.amount * UNIT_VALUE[site.resource] : 0;
  return (40 + haul) * (1 + chain);
}

/**
 * Chart a site: mark it, pay the chain, stow what the hold can carry, and write one
 * compact line to the log (value and chain first, so a truncated line keeps them).
 * Docking at a station charts it the same way; scanning charts the other lanterns.
 * Returns the discovery value paid.
 */
export function chartSite(discoveries, ledger, ship, site) {
  site.scanned = true;
  const wasChain = site.lantern === discoveries.chain + 1;
  if (wasChain) discoveries.chain += 1;
  else discoveries.chain = site.lantern === 1 ? 1 : 0;
  if (discoveries.chain > discoveries.chainBest) discoveries.chainBest = discoveries.chain;
  discoveries.found += 1;
  const value = discoveryValue(site, discoveries.chain);
  discoveries.value += value;
  let stowed = 0;
  if (site.resource) stowed = stowCargo(ledger, ship, site.resource, site.amount);
  const resource = RESOURCES.find((entry) => entry.key === site.resource);
  const chainText = discoveries.chain > 1 ? ` · CHAIN x${discoveries.chain + 1}` : '';
  const cargoText = stowed > 0 ? ` · ${resource.short} x${stowed}` : '';
  addLog(discoveries, `L${site.lantern} ${site.name} +${value}cr${chainText}${cargoText} · ${site.note}`);
  return value;
}

/**
 * One step of the scan: when the ship is in range of an unscanned site and the scan
 * key is held, charge the scan; when it completes, chart the site. Returns an event
 * string ('scanning', 'charted', null) for the world to log and announce.
 */
export function stepScan(discoveries, ship, ledger, map, scanHeld, dt) {
  const range = scanRange(ship);
  let target = null;
  let bestDistance = Infinity;
  for (const site of map.sites) {
    if (site.scanned || site.kind === 'station') continue;
    const distance = Math.hypot(site.x - ship.x, site.y - ship.y);
    if (distance <= range + site.radius && distance < bestDistance) {
      bestDistance = distance;
      target = site;
    }
  }
  if (!target || !scanHeld) {
    discoveries.scanning = null;
    return null;
  }
  if (discoveries.scanning?.site !== target) {
    discoveries.scanning = { site: target, progress: 0 };
  }
  const scan = discoveries.scanning;
  scan.progress += dt / SCAN.seconds;
  ship.fuel = Math.max(0, ship.fuel - 2 * dt);
  if (scan.progress < 1) return 'scanning';
  chartSite(discoveries, ledger, ship, target);
  discoveries.scanning = null;
  return 'charted';
}

/**
 * Append a line to the discovery log, newest first, capped at eight lines. Lines are
 * cut to one panel row so the log never spills over its footer.
 */
export function addLog(discoveries, text) {
  const line = text.length > 52 ? `${text.slice(0, 51)}…` : text;
  discoveries.log.unshift(line);
  if (discoveries.log.length > 8) discoveries.log.length = 8;
}

/** The expedition's score: credits earned plus discovery value plus the best chain. */
export function expeditionScore(ledger, discoveries) {
  return ledger.earned + discoveries.value + discoveries.chainBest * 25;
}
