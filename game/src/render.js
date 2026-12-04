// Every pixel the game paints: the sector backdrop, the worlds, the ship, the asteroids and
// the whole interface (fuel, hull, credits, science, clock, discovery log, banners, screens).
// It only reads world state; it never changes it.

import { FIELD, FONT, PALETTE, SHIP } from './config.js';
import {
  SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, revealedSites, scannedCount,
} from './world.js';

const TOP_BAR = 44;
const LOG_X = 1012;
const LOG_WIDTH = 256;

function formatClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

function formatTime(seconds) {
  const total = Math.floor(seconds);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line === '' ? word : `${line} ${word}`;
    if (ctx.measureText(test).width > maxWidth && line !== '') {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

function circle(ctx, x, y, radius) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
}

function drawBackdrop(ctx, world, now) {
  const gradient = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  gradient.addColorStop(0, '#070b1a');
  gradient.addColorStop(0.55, '#05070f');
  gradient.addColorStop(1, '#0a0f22');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  for (const nebula of world.backdrop.nebulae) {
    const glow = ctx.createRadialGradient(nebula.x, nebula.y, 0, nebula.x, nebula.y, nebula.radius);
    glow.addColorStop(0, `rgba(${nebula.color}, 0.20)`);
    glow.addColorStop(1, `rgba(${nebula.color}, 0)`);
    ctx.fillStyle = glow;
    ctx.fillRect(nebula.x - nebula.radius, nebula.y - nebula.radius, nebula.radius * 2, nebula.radius * 2);
  }
  for (const star of world.backdrop.stars) {
    const twinkle = 0.45 + 0.55 * Math.abs(Math.sin(now * 1.4 + star.phase));
    ctx.globalAlpha = twinkle;
    ctx.fillStyle = star.warm ? '#ffe9c4' : '#dfe9ff';
    ctx.fillRect(star.x, star.y, star.radius, star.radius);
  }
  ctx.globalAlpha = 1;
}

function drawSite(ctx, site, world, now) {
  const { x, y, radius: r } = site;
  // Atmosphere glow.
  const glow = ctx.createRadialGradient(x, y, r * 0.8, x, y, r * 1.35);
  glow.addColorStop(0, 'rgba(120, 170, 255, 0.10)');
  glow.addColorStop(1, 'rgba(120, 170, 255, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - r * 1.4, y - r * 1.4, r * 2.8, r * 2.8);

  ctx.save();
  circle(ctx, x, y, r);
  ctx.clip();
  if (site.kind === 'ocean') {
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
    g.addColorStop(0, '#3f8fd2');
    g.addColorStop(1, '#0b2a52');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.strokeStyle = 'rgba(140, 200, 255, 0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x - r * 0.2, y + r * 0.1, r * 0.55, 0.3, 2.4); ctx.stroke();
    ctx.beginPath(); ctx.arc(x + r * 0.3, y - r * 0.3, r * 0.4, 2.6, 4.9); ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y - r * 0.55, r * 0.5, 3.4, 5.2); ctx.stroke();
  } else if (site.kind === 'volcanic') {
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
    g.addColorStop(0, '#5a2418');
    g.addColorStop(1, '#180b06');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.strokeStyle = '#ff7a2e';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(x - r * 0.6, y - r * 0.2); ctx.lineTo(x - r * 0.1, y + r * 0.1); ctx.lineTo(x + r * 0.3, y - r * 0.2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - r * 0.2, y + r * 0.5); ctx.lineTo(x + r * 0.2, y + r * 0.3); ctx.lineTo(x + r * 0.6, y + r * 0.55); ctx.stroke();
    ctx.fillStyle = '#ff9a3d';
    circle(ctx, x + r * 0.35, y - r * 0.35, 4); ctx.fill();
    circle(ctx, x - r * 0.45, y + r * 0.3, 3); ctx.fill();
  } else if (site.kind === 'gas') {
    const bands = ['#d8b98a', '#b98d5f', '#e8d3a8', '#a87a4e', '#d8b98a', '#8f6a42'];
    for (let index = 0; index < bands.length; index += 1) {
      ctx.fillStyle = bands[index];
      const top = y - r + (index * r * 2) / bands.length;
      ctx.fillRect(x - r, top, r * 2, (r * 2) / bands.length + 1);
    }
    ctx.fillStyle = '#c65a3a';
    ctx.beginPath(); ctx.ellipse(x + r * 0.25, y + r * 0.3, r * 0.28, r * 0.14, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255, 220, 170, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(x, y, r * 0.9, r * 0.28, -0.15, 0, Math.PI * 2); ctx.stroke();
  } else if (site.kind === 'ice') {
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
    g.addColorStop(0, '#e8f4fb');
    g.addColorStop(1, '#6f9cc0');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.beginPath(); ctx.ellipse(x, y - r * 0.72, r * 0.55, r * 0.22, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(90, 140, 180, 0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x - r * 0.7, y + r * 0.1); ctx.lineTo(x - r * 0.1, y + r * 0.35); ctx.lineTo(x + r * 0.5, y + r * 0.1); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - r * 0.4, y + r * 0.6); ctx.lineTo(x + r * 0.2, y + r * 0.45); ctx.stroke();
  } else if (site.kind === 'desert') {
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
    g.addColorStop(0, '#e0a866');
    g.addColorStop(1, '#8a5a28');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.strokeStyle = 'rgba(120, 70, 20, 0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x - r * 0.3, y + r * 0.4, r * 0.6, 3.6, 5.6); ctx.stroke();
    ctx.beginPath(); ctx.arc(x + r * 0.4, y - r * 0.1, r * 0.5, 3.8, 5.8); ctx.stroke();
    ctx.fillStyle = 'rgba(60, 30, 10, 0.5)';
    circle(ctx, x + r * 0.5, y + r * 0.5, 4); ctx.fill();
    circle(ctx, x - r * 0.55, y - r * 0.4, 3); ctx.fill();
  } else if (site.kind === 'ruins') {
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
    g.addColorStop(0, '#7d8a6a');
    g.addColorStop(1, '#2c3324');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.fillStyle = 'rgba(20, 26, 16, 0.75)';
    ctx.fillRect(x - r * 0.55, y - r * 0.3, r * 0.3, r * 0.5);
    ctx.fillRect(x - r * 0.05, y - r * 0.5, r * 0.25, r * 0.7);
    ctx.fillRect(x + r * 0.35, y - r * 0.15, r * 0.3, r * 0.4);
    ctx.fillStyle = '#7df0d4';
    circle(ctx, x - r * 0.4, y - r * 0.35, 2.5); ctx.fill();
    circle(ctx, x + r * 0.1, y + r * 0.45, 2.5); ctx.fill();
  } else if (site.kind === 'station') {
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
    g.addColorStop(0, '#9aa4b5');
    g.addColorStop(1, '#3a4152');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.strokeStyle = '#c8d2e0';
    ctx.lineWidth = 3;
    circle(ctx, x, y, r * 0.55); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x + r, y); ctx.moveTo(x, y - r); ctx.lineTo(x, y + r); ctx.stroke();
    const blink = 0.4 + 0.6 * Math.abs(Math.sin(now * 2));
    ctx.globalAlpha = blink;
    ctx.fillStyle = '#ff5a4e';
    circle(ctx, x + r * 0.55, y - r * 0.55, 3); ctx.fill();
    ctx.globalAlpha = 1;
  } else if (site.kind === 'anomaly') {
    const g = ctx.createRadialGradient(x - r * 0.2, y - r * 0.2, r * 0.1, x, y, r);
    g.addColorStop(0, '#2a1245');
    g.addColorStop(1, '#05030a');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.strokeStyle = 'rgba(178, 120, 255, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(x, y, r * 1.15, r * 0.35, now * 0.4, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#c9a2ff';
    circle(ctx, x, y, 3); ctx.fill();
  }
  ctx.restore();

  // Rim.
  ctx.strokeStyle = site.scanned ? 'rgba(95, 214, 138, 0.85)' : 'rgba(200, 215, 255, 0.35)';
  ctx.lineWidth = 1.5;
  circle(ctx, x, y, r);
  ctx.stroke();

  // Unscanned worlds pulse a dashed ring, inviting a scan.
  if (!site.scanned) {
    ctx.save();
    ctx.setLineDash([6, 6]);
    ctx.globalAlpha = 0.45 + 0.35 * Math.sin(now * 3);
    ctx.strokeStyle = PALETTE.scanRing;
    ctx.lineWidth = 1.5;
    circle(ctx, x, y, r + 9);
    ctx.stroke();
    ctx.restore();
  }

  // Name and kind under the world.
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 13px ${FONT}`;
  ctx.fillText(site.name, x, y + r + 18);
  ctx.fillStyle = site.scanned ? PALETTE.green : PALETTE.muted;
  ctx.font = `10px ${FONT}`;
  ctx.fillText(site.scanned ? 'LOGGED' : site.tag, x, y + r + 32);

  // Scan progress: a gold arc closing in around the world.
  if (world.scanTarget === site && world.scanProgress > 0) {
    ctx.strokeStyle = PALETTE.scanRing;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(x, y, r + 18, -Math.PI / 2, -Math.PI / 2 + world.scanProgress * Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.scanRing;
    ctx.font = `600 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('SCANNING…', x, y - r - 26);
  }
}

function drawAsteroids(ctx, world, now) {
  for (const rock of world.asteroids) {
    ctx.save();
    ctx.translate(rock.x, rock.y);
    ctx.rotate(rock.rot + now * rock.vr * 0.15);
    ctx.fillStyle = '#6b7280';
    ctx.strokeStyle = '#9aa1ad';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let index = 0; index < rock.verts.length; index += 1) {
      const angle = (index / rock.verts.length) * Math.PI * 2;
      const radius = rock.radius * rock.verts[index];
      const px = Math.cos(angle) * radius;
      const py = Math.sin(angle) * radius;
      if (index === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    circle(ctx, -rock.radius * 0.25, -rock.radius * 0.2, rock.radius * 0.3);
    ctx.fill();
    ctx.restore();
  }
}

function drawShip(ctx, world, now) {
  const ship = world.ship;
  if (world.screen === SCREEN_OVER && world.overReason === 'destroyed') return;
  // A hit makes the ship blink while it is invulnerable.
  if (world.elapsed < ship.invulnerableUntil && Math.floor(now * 12) % 2 === 0) return;
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flicker = 12 + 6 * Math.sin(now * 42) + 4 * Math.sin(now * 71);
    const flame = ctx.createLinearGradient(-10, 0, -10 - flicker, 0);
    flame.addColorStop(0, 'rgba(255, 210, 90, 0.95)');
    flame.addColorStop(1, 'rgba(255, 90, 40, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-9, 5);
    ctx.lineTo(-10 - flicker, 0);
    ctx.lineTo(-9, -5);
    ctx.closePath();
    ctx.fill();
  }
  // The Kestrel's silhouette: a dart with swept wings and a lit cockpit.
  ctx.fillStyle = '#dfe7f5';
  ctx.strokeStyle = '#5a6b8c';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(17, 0);
  ctx.lineTo(-8, 10);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-8, -10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#4fc3f7';
  circle(ctx, 6, 0, 3);
  ctx.fill();
  ctx.restore();

  // A faint drift trail, so thrust and drift read at a glance.
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.strokeStyle = '#7fb2ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ship.x - ship.vx * 0.12, ship.y - ship.vy * 0.12);
  ctx.lineTo(ship.x, ship.y);
  ctx.stroke();
  ctx.restore();

  // Hint when parked in scan range but not scanning yet.
  if (world.screen === SCREEN_PLAY && world.scanTarget && world.scanProgress === 0) {
    ctx.fillStyle = PALETTE.scanRing;
    ctx.font = `600 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('HOLD SPACE TO SCAN', ship.x, ship.y - 30);
  }
}

function drawNavLine(ctx, world) {
  const target = world.navTarget;
  if (!target || world.screen !== SCREEN_PLAY) return;
  const site = world.sites.find((entry) => entry.id === target);
  if (!site || !site.revealed) return;
  ctx.save();
  ctx.setLineDash([8, 8]);
  ctx.strokeStyle = PALETTE.navLine;
  ctx.globalAlpha = 0.7;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(world.ship.x, world.ship.y);
  ctx.lineTo(site.x, site.y);
  ctx.stroke();
  ctx.restore();
  const midX = (world.ship.x + site.x) / 2;
  const midY = (world.ship.y + site.y) / 2;
  const distance = Math.round(Math.hypot(site.x - world.ship.x, site.y - world.ship.y) / 10);
  ctx.fillStyle = PALETTE.navLine;
  ctx.font = `600 12px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(`NAV · ${site.name} — ${distance} km`, midX, midY - 10);
}

function drawTopBar(ctx, world) {
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(0, 0, FIELD.width, TOP_BAR);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, TOP_BAR + 0.5);
  ctx.lineTo(FIELD.width, TOP_BAR + 0.5);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `700 15px ${FONT}`;
  ctx.fillText('STARLIGHT SURVEY', 16, TOP_BAR / 2 + 1);

  // Fuel gauge.
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 11px ${FONT}`;
  ctx.fillText('FUEL', 205, TOP_BAR / 2 + 1);
  const fuelWidth = 120;
  const fuelFraction = world.ship.fuel / 100;
  ctx.fillStyle = '#1c2438';
  ctx.fillRect(245, 15, fuelWidth, 14);
  ctx.fillStyle = world.ship.fuel < 25 ? PALETTE.red : PALETTE.fuel;
  ctx.fillRect(245, 15, fuelWidth * fuelFraction, 14);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.strokeRect(245.5, 15.5, fuelWidth, 14);
  if (world.ship.fuel < 25 && world.screen === SCREEN_PLAY) {
    ctx.fillStyle = Math.floor(world.elapsed * 4) % 2 === 0 ? PALETTE.red : PALETTE.text;
    ctx.font = `700 11px ${FONT}`;
    ctx.fillText('LOW', 372, TOP_BAR / 2 + 1);
  }

  // Hull pips.
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 11px ${FONT}`;
  ctx.fillText('HULL', 415, TOP_BAR / 2 + 1);
  for (let index = 0; index < 3; index += 1) {
    ctx.fillStyle = index < world.ship.hull ? PALETTE.hull : '#2a3145';
    const cx = 455 + index * 20;
    ctx.beginPath();
    ctx.moveTo(cx + 7, 14);
    ctx.lineTo(cx + 14, 26);
    ctx.lineTo(cx, 26);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 14px ${FONT}`;
  ctx.fillText(`CR ${world.credits.toLocaleString('en-US')}`, 525, TOP_BAR / 2 + 1);
  ctx.fillText(`SCI ${world.science}`, 640, TOP_BAR / 2 + 1);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 14px ${FONT}`;
  ctx.fillText(`SITES ${scannedCount(world)}/${revealedSites(world).length}`, 745, TOP_BAR / 2 + 1);

  // Mission clock, big on the right.
  const urgent = world.timeLeft <= 30 && world.screen === SCREEN_PLAY;
  ctx.fillStyle = urgent ? PALETTE.red : PALETTE.text;
  ctx.font = `700 22px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText(formatClock(world.timeLeft), FIELD.width - 16, TOP_BAR / 2 + 1);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

function drawLogPanel(ctx, world) {
  const panelHeight = 34 + world.log.length * 34;
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(LOG_X, 56, LOG_WIDTH, panelHeight);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.strokeRect(LOG_X + 0.5, 56.5, LOG_WIDTH, panelHeight);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `700 12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('DISCOVERY LOG', LOG_X + 12, 76);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `11px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText(`${scannedCount(world)} logged`, LOG_X + LOG_WIDTH - 12, 76);
  ctx.textAlign = 'left';
  let y = 98;
  for (const entry of world.log) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `11px ${FONT}`;
    ctx.fillText(formatTime(entry.at), LOG_X + 12, y);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `12px ${FONT}`;
    const lines = wrapText(ctx, entry.text, LOG_WIDTH - 58);
    for (const line of lines.slice(0, 2)) {
      ctx.fillText(line, LOG_X + 52, y);
      y += 15;
    }
    y += 6;
    if (lines.length > 2) y += 0;
    if (y > 56 + panelHeight - 8) break;
  }
}

function drawBottomBar(ctx, world) {
  if (world.screen !== SCREEN_PLAY) return;
  ctx.fillStyle = 'rgba(5, 7, 15, 0.7)';
  ctx.fillRect(0, FIELD.height - 28, FIELD.width, 28);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `12px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('WASD / Arrows — thrust   ·   SPACE (hold) — scan   ·   Click a world — set course   ·   P — pause   ·   M — sound', FIELD.width / 2, FIELD.height - 10);
}

function drawBanner(ctx, world) {
  if (!world.banner) return;
  const remaining = world.banner.until - world.elapsed;
  const alpha = Math.min(1, remaining / 0.6);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `700 21px ${FONT}`;
  ctx.fillText(world.banner.text, FIELD.width / 2, 78);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 14px ${FONT}`;
  ctx.fillText(`+${world.banner.credits} credits`, FIELD.width / 2, 100);
  ctx.restore();
}

function drawTitleScreen(ctx, world, best, now) {
  ctx.fillStyle = 'rgba(3, 5, 12, 0.62)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `700 62px ${FONT}`;
  ctx.fillText('STARLIGHT SURVEY', FIELD.width / 2, 205);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `18px ${FONT}`;
  ctx.fillText('Chart the Vireo Reach — seven worlds, one ship, three minutes.', FIELD.width / 2, 242);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `15px ${FONT}`;
  const lines = [
    'Fly with WASD or the arrow keys. Thrust burns fuel — coast when you can.',
    'Hold SPACE beside a world to scan it. Every scan logs a discovery and pays credits.',
    'Halcyon refuels you. The Archive hides something — scan it and see.',
    'Dodge the asteroids: three hull hits and the Kestrel is gone.',
  ];
  lines.forEach((line, index) => {
    ctx.fillText(line, FIELD.width / 2, 300 + index * 26);
  });
  if (best > 0) {
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `600 15px ${FONT}`;
    ctx.fillText(`Best survey: ${best.toLocaleString('en-US')} points`, FIELD.width / 2, 428);
  }
  ctx.fillStyle = Math.floor(now * 1.5) % 2 === 0 ? PALETTE.text : PALETTE.muted;
  ctx.font = `700 17px ${FONT}`;
  ctx.fillText('PRESS SPACE OR CLICK TO LAUNCH', FIELD.width / 2, 480);
}

function drawPausedScreen(ctx) {
  ctx.fillStyle = 'rgba(3, 5, 12, 0.6)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 44px ${FONT}`;
  ctx.fillText('PAUSED', FIELD.width / 2, 330);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `16px ${FONT}`;
  ctx.fillText('P to resume  ·  M for sound', FIELD.width / 2, 368);
}

function drawOverScreen(ctx, world, best) {
  ctx.fillStyle = 'rgba(3, 5, 12, 0.72)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const panelX = FIELD.width / 2 - 300;
  const panelY = 150;
  ctx.fillStyle = 'rgba(10, 16, 32, 0.95)';
  ctx.fillRect(panelX, panelY, 600, 380);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(panelX + 0.5, panelY + 0.5, 600, 380);

  const title = world.won ? 'SURVEY COMPLETE' : world.overReason === 'destroyed' ? 'SHIP LOST' : 'SURVEY INCOMPLETE';
  const titleColor = world.won ? PALETTE.green : world.overReason === 'destroyed' ? PALETTE.red : PALETTE.gold;
  ctx.textAlign = 'center';
  ctx.fillStyle = titleColor;
  ctx.font = `700 36px ${FONT}`;
  ctx.fillText(title, FIELD.width / 2, panelY + 58);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `14px ${FONT}`;
  const subtitle = world.won
    ? 'All seven worlds logged. The Reach is charted.'
    : world.overReason === 'destroyed'
      ? 'The Kestrel broke apart among the rocks.'
      : `${scannedCount(world)} of 7 worlds logged before the clock ran out.`;
  ctx.fillText(subtitle, FIELD.width / 2, panelY + 88);

  // Score breakdown on the left, the rank letter on the right.
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `16px ${FONT}`;
  const rows = [
    ['Credits earned', world.credits],
    ['Science bonus', world.science * 10],
    ['Time bonus', world.won ? Math.round(world.timeLeft) * 5 : 0],
    ['Fuel bonus', world.won ? Math.round(world.ship.fuel) * 2 : 0],
  ];
  rows.forEach(([label, value], index) => {
    const y = panelY + 140 + index * 32;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(label, panelX + 48, y);
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'right';
    ctx.fillText(value.toLocaleString('en-US'), panelX + 300, y);
    ctx.textAlign = 'left';
  });
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.beginPath();
  ctx.moveTo(panelX + 48, panelY + 268);
  ctx.lineTo(panelX + 300, panelY + 268);
  ctx.stroke();
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `700 20px ${FONT}`;
  ctx.fillText('TOTAL', panelX + 48, panelY + 300);
  ctx.textAlign = 'right';
  ctx.fillText(world.score.toLocaleString('en-US'), panelX + 300, panelY + 300);
  ctx.textAlign = 'left';

  ctx.fillStyle = titleColor;
  ctx.font = `700 110px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(world.rank, panelX + 440, panelY + 260);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `13px ${FONT}`;
  ctx.fillText('RANK', panelX + 440, panelY + 292);

  ctx.fillStyle = PALETTE.muted;
  ctx.font = `14px ${FONT}`;
  ctx.fillText(`Best survey: ${Math.max(best, world.score).toLocaleString('en-US')} points`, FIELD.width / 2, panelY + 340);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 16px ${FONT}`;
  ctx.fillText('PRESS SPACE TO FLY AGAIN', FIELD.width / 2, panelY + 372);
  ctx.textAlign = 'left';
}

/** Paint the whole game for this frame. `now` is wall-clock seconds (for ambience). */
export function createRenderer() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  return {
    draw(world, best, now) {
      ctx.clearRect(0, 0, FIELD.width, FIELD.height);
      drawBackdrop(ctx, world, now);
      for (const site of world.sites) {
        if (site.revealed) drawSite(ctx, site, world, now);
      }
      drawAsteroids(ctx, world, now);
      drawNavLine(ctx, world);
      drawShip(ctx, world, now);
      if (world.screen === SCREEN_PLAY || world.screen === SCREEN_PAUSED) {
        drawTopBar(ctx, world);
        drawLogPanel(ctx, world);
        drawBottomBar(ctx, world);
        drawBanner(ctx, world);
      }
      if (world.screen === SCREEN_TITLE) {
        drawTopBar(ctx, world);
        drawTitleScreen(ctx, world, best, now);
      } else if (world.screen === SCREEN_PAUSED) {
        drawPausedScreen(ctx);
      } else if (world.screen === SCREEN_OVER) {
        drawTopBar(ctx, world);
        drawOverScreen(ctx, world, best);
      }
    },
  };
}
