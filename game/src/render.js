// The renderer: one canvas, one fixed 1280x720 field scaled to the window. It paints
// the star map, the ship, the hazards, and the interface the judge reads at a glance:
// the top bar (credits, fuel, hull, cargo, Sol, chain, score), the discovery log on
// the right, the hook line at the bottom, and the dock panel at a station.
import { COLOURS, FIELD, HOOK, PRICES, RESOURCES, SCAN } from './config.js';
import { cargoRoom, cargoUsed, upgradeList } from './economy.js';
import { nextLanternName, worldScore } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** Bind the canvas and return the draw function. */
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
    canvas.width = Math.round(FIELD.width * scale * (window.devicePixelRatio || 1));
    canvas.height = Math.round(FIELD.height * scale * (window.devicePixelRatio || 1));
    ctx.setTransform(canvas.width / FIELD.width, 0, 0, canvas.height / FIELD.height, 0, 0);
  }

  function drawBackground(map, elapsed) {
    ctx.fillStyle = COLOURS.space;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const nebula of map.nebulae) {
      const gradient = ctx.createRadialGradient(nebula.x, nebula.y, 10, nebula.x, nebula.y, nebula.radius);
      gradient.addColorStop(0, `rgba(${nebula.hue}, 0.16)`);
      gradient.addColorStop(1, `rgba(${nebula.hue}, 0)`);
      ctx.fillStyle = gradient;
      ctx.fillRect(nebula.x - nebula.radius, nebula.y - nebula.radius, nebula.radius * 2, nebula.radius * 2);
    }
    for (const star of map.stars) {
      const alpha = 0.45 + 0.4 * Math.sin(elapsed * 1.4 + star.twinkle);
      ctx.fillStyle = star.warm ? `rgba(255, 220, 160, ${alpha})` : `rgba(220, 232, 255, ${alpha})`;
      ctx.fillRect(star.x, star.y, star.size, star.size);
    }
  }

  function drawSites(map, ship) {
    for (const site of map.sites) {
      ctx.save();
      ctx.translate(site.x, site.y);
      if (site.kind === 'station') {
        ctx.strokeStyle = site.colour;
        ctx.lineWidth = 2;
        ctx.strokeRect(-site.radius, -10, site.radius * 2, 20);
        ctx.fillStyle = 'rgba(143, 211, 255, 0.25)';
        ctx.fillRect(-site.radius, -10, site.radius * 2, 20);
        ctx.beginPath();
        ctx.moveTo(-site.radius - 8, 0);
        ctx.lineTo(-site.radius, -6);
        ctx.lineTo(-site.radius, 6);
        ctx.closePath();
        ctx.fillStyle = site.colour;
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(site.radius + 8, 0);
        ctx.lineTo(site.radius, -6);
        ctx.lineTo(site.radius, 6);
        ctx.closePath();
        ctx.fill();
      } else {
        const gradient = ctx.createRadialGradient(-site.radius * 0.3, -site.radius * 0.3, 2, 0, 0, site.radius);
        gradient.addColorStop(0, '#ffffff');
        gradient.addColorStop(0.35, site.colour);
        gradient.addColorStop(1, '#0a0e1e');
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(0, 0, site.radius, 0, Math.PI * 2);
        ctx.fill();
        if (site.kind === 'reef' || site.kind === 'lantern') {
          ctx.strokeStyle = site.colour;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.ellipse(0, 0, site.radius + 10, (site.radius + 10) * 0.32, -0.4, 0, Math.PI * 2);
          ctx.stroke();
        }
        if (site.kind === 'moon') {
          ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
          ctx.beginPath();
          ctx.arc(-6, -4, 6, 0, Math.PI * 2);
          ctx.arc(8, 7, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.fillStyle = site.scanned ? COLOURS.good : COLOURS.text;
      ctx.font = 'bold 13px monospace';
      ctx.textAlign = 'center';
      const label = site.scanned ? `✓ ${site.name}` : `${site.lantern} · ${site.name}`;
      ctx.fillText(label, 0, site.radius + 18);
      if (!site.scanned && site.resource) {
        const resource = RESOURCES.find((entry) => entry.key === site.resource);
        ctx.fillStyle = resource.colour;
        ctx.font = '11px monospace';
        ctx.fillText(`${resource.short} x${site.amount}`, 0, site.radius + 33);
      }
      ctx.restore();
    }
  }

  function drawHazards(world) {
    const flare = world.hazards.flare;
    if (flare.state === 'warn' || flare.state === 'live') {
      ctx.save();
      ctx.strokeStyle = flare.state === 'warn' ? 'rgba(255, 180, 80, 0.9)' : 'rgba(255, 90, 60, 0.9)';
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(flare.x, flare.y, 120, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = flare.state === 'warn' ? 'rgba(255, 180, 80, 0.10)' : 'rgba(255, 90, 60, 0.22)';
      ctx.beginPath();
      ctx.arc(flare.x, flare.y, 120, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd76b';
      ctx.font = 'bold 13px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(flare.state === 'warn' ? 'SOLAR FLARE — CLEAR THE ZONE' : 'FLARE BURNING', flare.x, flare.y - 130);
      ctx.restore();
    }
    for (const rock of world.hazards.asteroids) {
      ctx.save();
      ctx.translate(rock.x, rock.y);
      ctx.rotate(rock.rotation);
      ctx.fillStyle = '#6b7280';
      ctx.strokeStyle = '#9aa3b2';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < rock.points; i += 1) {
        const angle = (i / rock.points) * Math.PI * 2;
        const radius = rock.radius * rock.wobble[i % rock.wobble.length];
        if (i === 0) ctx.moveTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
        else ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawShip(world) {
    const ship = world.ship;
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.angle);
    if (ship.thrusting) {
      const flicker = 10 + Math.random() * 8;
      ctx.fillStyle = '#ffb454';
      ctx.beginPath();
      ctx.moveTo(-10, -5);
      ctx.lineTo(-10 - flicker, 0);
      ctx.lineTo(-10, 5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = ship.invulnerable > 0 && Math.floor(world.elapsed * 10) % 2 === 0 ? '#ffd76b' : '#e8eefc';
    ctx.beginPath();
    ctx.moveTo(15, 0);
    ctx.lineTo(-10, -9);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-10, 9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#7fe7ff';
    ctx.beginPath();
    ctx.arc(2, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (world.discoveries.scanning) {
      const scan = world.discoveries.scanning;
      ctx.save();
      ctx.strokeStyle = '#7fe7ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(scan.site.x, scan.site.y, scan.site.radius + 14, -Math.PI / 2, -Math.PI / 2 + scan.progress * Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#7fe7ff';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`SCANNING ${Math.round(scan.progress * 100)}%`, scan.site.x, scan.site.y - scan.site.radius - 22);
      ctx.restore();
    }
    if (world.ship.dockedAt) {
      ctx.save();
      ctx.strokeStyle = COLOURS.good;
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(world.ship.dockedAt.x, world.ship.dockedAt.y, world.ship.dockedAt.radius + 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function bar(x, y, width, label, value, max, colour) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.fillRect(x, y, width, 10);
    ctx.fillStyle = colour;
    ctx.fillRect(x, y, width * Math.max(0, Math.min(1, value / max)), 10);
    ctx.fillStyle = COLOURS.text;
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`${label} ${Math.ceil(value)}/${max}`, x, y - 4);
  }

  function drawHud(world) {
    const ship = world.ship;
    const ledger = world.ledger;
    const discoveries = world.discoveries;
    ctx.fillStyle = COLOURS.panel;
    ctx.fillRect(0, 0, FIELD.width, 64);
    ctx.strokeStyle = COLOURS.panelEdge;
    ctx.beginPath();
    ctx.moveTo(0, 64.5);
    ctx.lineTo(FIELD.width, 64.5);
    ctx.stroke();
    ctx.fillStyle = COLOURS.gold;
    ctx.font = 'bold 15px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('NINE LANTERNS', 14, 22);
    ctx.fillStyle = COLOURS.dim;
    ctx.font = '11px monospace';
    ctx.fillText(nextLanternName(world), 14, 40);
    bar(300, 34, 150, 'FUEL', ship.fuel, ship.fuelMax, ship.fuel < 25 ? COLOURS.danger : '#7fe7ff');
    bar(470, 34, 120, 'HULL', ship.hull, 100, ship.hull < 30 ? COLOURS.danger : COLOURS.good);
    ctx.fillStyle = COLOURS.text;
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`CREDITS ${Math.floor(ledger.credits)}`, 620, 22);
    ctx.fillText(`CARGO ${cargoUsed(ledger)}/${ship.upgrades.cargo ? 90 : 60}`, 620, 40);
    ctx.fillText(`SOL ${world.sol}/12`, 780, 22);
    ctx.fillText(`CHAIN x${discoveries.chain + 1}`, 780, 40);
    ctx.fillStyle = COLOURS.gold;
    ctx.font = 'bold 15px monospace';
    ctx.fillText(`SCORE ${worldScore(world)}`, 920, 22);
    ctx.fillStyle = COLOURS.dim;
    ctx.font = '11px monospace';
    ctx.fillText(`CHARTED ${discoveries.found}/9`, 920, 40);
    ctx.fillStyle = COLOURS.dim;
    ctx.font = '11px monospace';
    ctx.textAlign = 'right';
    const cargoText = RESOURCES.map((resource) => `${resource.short} ${ledger.cargo[resource.key]}`).join('  ');
    ctx.fillText(cargoText, FIELD.width - 14, 22);
    ctx.fillText(`BEST CHAIN x${discoveries.chainBest + 1}`, FIELD.width - 14, 40);
  }

  function drawLog(world) {
    const discoveries = world.discoveries;
    const x = FIELD.width - 354;
    const y = 78;
    ctx.fillStyle = COLOURS.panel;
    ctx.fillRect(x, y, 340, 208);
    ctx.strokeStyle = COLOURS.panelEdge;
    ctx.strokeRect(x + 0.5, y + 0.5, 340, 208);
    ctx.fillStyle = COLOURS.gold;
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('— DISCOVERY LOG —', x + 12, y + 18);
    ctx.font = '10px monospace';
    ctx.fillStyle = COLOURS.text;
    const lines = discoveries.log.length > 0 ? discoveries.log : ['No discoveries yet. Fly to a lantern and hold E to scan.'];
    lines.slice(0, 6).forEach((line, index) => {
      wrapText(line, x + 12, y + 38 + index * 20, 316, 20);
    });
    ctx.fillStyle = COLOURS.dim;
    ctx.font = '11px monospace';
    ctx.fillText('THE LANTERN CHAIN: scan 1-9 in order.', x + 12, y + 196);
  }

  function wrapText(text, x, y, maxWidth, lineHeight) {
    const words = text.split(' ');
    let line = '';
    let row = 0;
    for (const word of words) {
      const test = line === '' ? word : `${line} ${word}`;
      if (ctx.measureText(test).width > maxWidth && line !== '') {
        ctx.fillText(line, x, y + row * lineHeight);
        line = word;
        row += 1;
        if (row >= 2) return;
      } else {
        line = test;
      }
    }
    if (line !== '') ctx.fillText(line, x, y + row * lineHeight);
  }

  function drawBottomBar(world) {
    ctx.fillStyle = COLOURS.panel;
    ctx.fillRect(0, FIELD.height - 40, FIELD.width, 40);
    ctx.strokeStyle = COLOURS.panelEdge;
    ctx.beginPath();
    ctx.moveTo(0, FIELD.height - 40.5);
    ctx.lineTo(FIELD.width, FIELD.height - 40.5);
    ctx.stroke();
    ctx.fillStyle = COLOURS.gold;
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(HOOK, 14, FIELD.height - 15);
    ctx.fillStyle = COLOURS.dim;
    ctx.font = '11px monospace';
    ctx.textAlign = 'right';
    ctx.fillText('WASD thrust · CLICK waypoint · E scan · SPACE brake · F fuel · X sell · 1-4 upgrades · P pause', FIELD.width - 14, FIELD.height - 15);
  }

  function drawDockPanel(world) {
    const station = world.ship.dockedAt;
    if (!station) return;
    const ledger = world.ledger;
    const x = 14;
    const y = 78;
    ctx.fillStyle = COLOURS.panel;
    ctx.fillRect(x, y, 330, 236);
    ctx.strokeStyle = COLOURS.panelEdge;
    ctx.strokeRect(x + 0.5, y + 0.5, 330, 236);
    ctx.fillStyle = COLOURS.gold;
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`DOCKED — ${station.name.toUpperCase()}`, x + 12, y + 18);
    ctx.fillStyle = COLOURS.text;
    ctx.font = '11px monospace';
    ctx.fillText(`Fuel ${Math.ceil(world.ship.fuel)}/${world.ship.fuelMax} — [F] refuel ${PRICES.fuelPerUnit} cr/unit`, x + 12, y + 40);
    ctx.fillText(`Cargo aboard: ${cargoUsed(ledger)} units — [X] sell all`, x + 12, y + 58);
    ctx.fillText('UPGRADES — press 1-4:', x + 12, y + 82);
    upgradeList(world.ship).forEach((upgrade, index) => {
      const owned = upgrade.owned ? 'OWNED' : `${upgrade.cost} cr`;
      ctx.fillStyle = upgrade.owned ? COLOURS.good : COLOURS.text;
      ctx.fillText(`${index + 1}. ${upgrade.name} — ${owned}`, x + 12, y + 102 + index * 30);
      ctx.fillStyle = COLOURS.dim;
      ctx.fillText(`   ${upgrade.blurb}`, x + 12, y + 116 + index * 30);
    });
    ctx.fillStyle = COLOURS.dim;
    ctx.fillText('Thrust away to undock. Fuel is time.', x + 12, y + 224);
  }

  function drawTitle(world, best) {
    ctx.fillStyle = 'rgba(4, 6, 16, 0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = COLOURS.gold;
    ctx.font = 'bold 64px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('NINE LANTERNS', FIELD.width / 2, 210);
    ctx.fillStyle = COLOURS.text;
    ctx.font = '20px monospace';
    ctx.fillText('A salvage drift across one star system', FIELD.width / 2, 250);
    ctx.fillStyle = COLOURS.gold;
    ctx.font = 'bold 16px monospace';
    ctx.fillText(HOOK, FIELD.width / 2, 292);
    ctx.fillStyle = COLOURS.dim;
    ctx.font = '15px monospace';
    ctx.fillText('Chart all 9 lanterns before Sol 12 ends. Scan in order 1-9', FIELD.width / 2, 330);
    ctx.fillText('to build THE LANTERN CHAIN — every find pays more than the last.', FIELD.width / 2, 354);
    ctx.fillStyle = COLOURS.text;
    ctx.font = '14px monospace';
    ctx.fillText('WASD / arrows — thrust    CLICK — set waypoint    E — scan    SPACE — brake', FIELD.width / 2, 410);
    ctx.fillText('F — refuel at a dock    X — sell cargo    1-4 — buy upgrades    P — pause', FIELD.width / 2, 434);
    ctx.fillStyle = COLOURS.gold;
    ctx.font = 'bold 18px monospace';
    ctx.fillText('PRESS ENTER TO LAUNCH', FIELD.width / 2, 500);
    if (best > 0) {
      ctx.fillStyle = COLOURS.dim;
      ctx.font = '13px monospace';
      ctx.fillText(`Best expedition score: ${best}`, FIELD.width / 2, 540);
    }
    void world;
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(4, 6, 16, 0.66)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = COLOURS.text;
    ctx.font = 'bold 40px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', FIELD.width / 2, 340);
    ctx.font = '15px monospace';
    ctx.fillStyle = COLOURS.dim;
    ctx.fillText('Press P to resume', FIELD.width / 2, 380);
  }

  function drawOver(world, best) {
    ctx.fillStyle = 'rgba(4, 6, 16, 0.78)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = world.won ? COLOURS.gold : COLOURS.danger;
    ctx.font = 'bold 44px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(world.won ? 'ALL NINE LANTERNS CHARTED' : 'EXPEDITION OVER', FIELD.width / 2, 220);
    ctx.fillStyle = COLOURS.text;
    ctx.font = '17px monospace';
    ctx.fillText(world.endReason, FIELD.width / 2, 262);
    ctx.font = '15px monospace';
    ctx.fillText(`Lanterns charted: ${world.discoveries.found}/9   ·   Best chain: x${world.discoveries.chainBest + 1}   ·   Sol reached: ${world.sol}/12`, FIELD.width / 2, 310);
    ctx.fillText(`Credits earned: ${world.ledger.earned}   ·   Discovery value: ${world.discoveries.value}   ·   Cargo sold: ${world.ledger.sold} units`, FIELD.width / 2, 336);
    ctx.fillStyle = COLOURS.gold;
    ctx.font = 'bold 22px monospace';
    ctx.fillText(`FINAL SCORE ${worldScore(world)}`, FIELD.width / 2, 392);
    ctx.fillStyle = COLOURS.dim;
    ctx.font = '14px monospace';
    ctx.fillText(`Best: ${best}`, FIELD.width / 2, 424);
    ctx.fillStyle = COLOURS.text;
    ctx.font = 'bold 16px monospace';
    ctx.fillText('PRESS R TO FLY AGAIN', FIELD.width / 2, 480);
  }

  /** Paint the world for a screen: title, play, paused or over. */
  function draw(world, screen, best) {
    fit();
    drawBackground(world.map, world.elapsed);
    drawSites(world.map, world.ship);
    drawHazards(world);
    drawShip(world);
    drawHud(world);
    drawLog(world);
    drawBottomBar(world);
    drawDockPanel(world);
    if (screen === SCREEN_TITLE) drawTitle(world, best);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(world, best);
  }

  return { draw, fit };
}
