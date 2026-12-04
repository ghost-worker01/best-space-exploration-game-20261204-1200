// The expedition's ledger: cargo, credits, selling at stations, refuelling, and the
// four upgrades. Money is the score's backbone: every credit is a burn you could
// afford, and every upgrade is a bet that the next lantern pays it back.
import { CARGO_BASE, PRICES, RESOURCES, UPGRADES } from './config.js';
import { cargoMax } from './ship.js';

/** A fresh ledger: an empty hold, 40 starting credits, nothing sold yet. */
export function createLedger() {
  const cargo = {};
  for (const resource of RESOURCES) cargo[resource.key] = 0;
  return { cargo, credits: 40, earned: 0, sold: 0, spent: 0 };
}

/** Units of cargo aboard, against the hold's size. */
export function cargoUsed(ledger) {
  return Object.values(ledger.cargo).reduce((sum, n) => sum + n, 0);
}

/** Room left in the hold for `ship`'s current racks. */
export function cargoRoom(ledger, ship) {
  return cargoMax(ship) - cargoUsed(ledger);
}

/** Stow `amount` units of a resource, up to the room left; returns what actually fit. */
export function stowCargo(ledger, ship, key, amount) {
  const room = cargoRoom(ledger, ship);
  const taken = Math.max(0, Math.min(amount, room));
  ledger.cargo[key] += taken;
  return taken;
}

/** Sell everything aboard at a station. Returns the credits the sale paid. */
export function sellAllCargo(ledger) {
  let paid = 0;
  for (const resource of RESOURCES) {
    paid += ledger.cargo[resource.key] * PRICES[resource.key];
    ledger.sold += ledger.cargo[resource.key];
    ledger.cargo[resource.key] = 0;
  }
  ledger.credits += paid;
  ledger.earned += paid;
  return paid;
}

/**
 * Buy fuel at a station: `wanted` units at the pump price, limited by credits and by
 * the tank's empty space. Returns the units actually pumped.
 */
export function buyFuel(ledger, ship, wanted) {
  const space = ship.fuelMax - ship.fuel;
  const affordable = Math.floor(ledger.credits / PRICES.fuelPerUnit);
  const units = Math.max(0, Math.min(wanted, space, affordable));
  const cost = units * PRICES.fuelPerUnit;
  ledger.credits -= cost;
  ledger.spent += cost;
  ship.fuel += units;
  return units;
}

/** Buy one upgrade by key. Returns the upgrade, or null when it cannot be bought. */
export function buyUpgrade(ledger, ship, key) {
  const upgrade = UPGRADES.find((entry) => entry.key === key);
  if (!upgrade || ship.upgrades[key]) return null;
  if (ledger.credits < upgrade.cost) return null;
  ledger.credits -= upgrade.cost;
  ledger.spent += upgrade.cost;
  ship.upgrades[key] = true;
  if (key === 'tank') {
    ship.fuelMax += 40;
    ship.fuel += 40;
  }
  return upgrade;
}

/** The upgrade list with what each costs and whether the ship already has it. */
export function upgradeList(ship) {
  return UPGRADES.map((upgrade) => ({ ...upgrade, owned: ship.upgrades[upgrade.key] }));
}
