// The sector's state and its rules: thrust and drift, scanning, asteroids, the mission clock
// and the score. Nothing here paints anything; render.js reads this state and draws it.

import {
  ASTEROID_COUNT, CLOCK_SECONDS, FIELD, FUEL_START, HULL_MAX, RANKS, SCORE, SHIP, SITES,
} from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

export const EVENT_NONE = 0;
export const EVENT_DISCOVER = 1;
export const EVENT_HIT = 2;
export const EVENT_OVER = 4;
export const EVENT_REVEAL = 8;

const START = { x: 640, y: 640 };

/** A sector's stars and nebulae, fixed at build so the backdrop never shifts. */
function buildBackdrop(random) {
  const stars = [];
  for (let index = 0; index < 150; index += 1) {
    stars.push({
      x: random.range(0, FIELD.width),
      y: random.range(0, FIELD.height),
      radius: random.range(0.6, 2.1),
      phase: random.range(0, Math.PI * 2),
      warm: random.next() < 0.25,
    });
  }
  const nebulae = [
    { x: 220, y: 150, radius: 260, color: '88, 60, 160' },
    { x: 1020, y: 420, radius: 300, color: '24, 90, 110' },
    { x: 640, y: 700, radius: 240, color: '150, 70, 40' },
    { x: 1150, y: 90, radius: 180, color: '60, 60, 140' },
  ];
  return { stars, nebulae };
}

function farFromSites(random, x, y) {
  for (const site of SITES) {
    const dx = x - site.x;
    const dy = y - site.y;
    if (dx * dx + dy * dy < 150 * 150) return false;
  }
  const dx = x - START.x;
  const dy = y - START.y;
  return dx * dx + dy * dy > 130 * 130;
}

function buildAsteroids(random) {
  const rocks = [];
  let guard = 0;
  while (rocks.length < ASTEROID_COUNT && guard < 400) {
    guard += 1;
    const x = random.range(40, FIELD.width - 40);
    const y = random.range(70, FIELD.height - 70);
    if (!farFromSites(random, x, y)) continue;
    const radius = random.range(12, 26);
    const verts = [];
    const count = 9;
    for (let index = 0; index < count; index += 1) {
      verts.push(random.range(0.72, 1.15));
    }
    rocks.push({
      x, y, radius, verts,
      vx: random.range(-30, 30),
      vy: random.range(-22, 22),
      rot: random.range(0, Math.PI * 2),
      vr: random.range(-0.5, 0.5),
    });
  }
  return rocks;
}

/** A fresh sector: the ship parked at the launch beacon, nothing scanned yet. */
export function createWorld(random) {
  return {
    screen: SCREEN_TITLE,
    random,
    backdrop: buildBackdrop(random),
    ship: {
      x: START.x, y: START.y, vx: 0, vy: 0, angle: -Math.PI / 2,
      fuel: FUEL_START, hull: HULL_MAX, invulnerableUntil: 0, thrusting: false,
    },
    sites: SITES.map((site) => ({ ...site, scanned: false, revealed: !site.hidden })),
    asteroids: buildAsteroids(random),
    credits: 0,
    science: 0,
    timeLeft: CLOCK_SECONDS,
    elapsed: 0,
    log: [],
    scanTarget: null,
    scanProgress: 0,
    banner: null,
    navTarget: null,
    won: false,
    lost: false,
    overReason: '',
    score: 0,
    rank: '',
  };
}

/** Start (or restart) a mission: everything back to launch, the clock running. */
export function startMission(world) {
  const fresh = createWorld(world.random);
  Object.assign(world, fresh, { screen: SCREEN_PLAY });
  logEntry(world, 'Launch from Beacon Kestrel. Survey the Vireo Reach.');
}

export function logEntry(world, text) {
  world.log.unshift({ at: world.elapsed, text });
  if (world.log.length > 6) world.log.length = 6;
}

export function revealedSites(world) {
  return world.sites.filter((site) => site.revealed);
}

export function scannedCount(world) {
  return world.sites.filter((site) => site.scanned).length;
}

/** The win is all seven charted worlds logged; The Long Dark is a bonus, not a requirement. */
export function requiredSites(world) {
  return world.sites.filter((site) => site.revealed && !site.hidden);
}

export function rankFor(score) {
  for (const rank of RANKS) {
    if (score >= rank.min) return rank.letter;
  }
  return 'D';
}

export function computeScore(world) {
  let score = world.credits + world.science * SCORE.scienceValue;
  if (world.won) score += Math.round(world.timeLeft) * SCORE.timeValue + Math.round(world.ship.fuel) * SCORE.fuelValue;
  return score;
}

function finishMission(world, won, reason) {
  world.won = won;
  world.lost = !won && reason === 'destroyed';
  world.overReason = reason;
  world.screen = SCREEN_OVER;
  world.score = computeScore(world);
  world.rank = rankFor(world.score);
  world.banner = null;
  if (won) logEntry(world, 'Survey complete. All seven worlds logged.');
  else if (reason === 'destroyed') logEntry(world, 'Hull lost. The Kestrel is gone.');
  else logEntry(world, 'Mission clock expired. Survey incomplete.');
  return EVENT_OVER;
}

/** The nearest unscanned, revealed world within scan range of the ship, or null. */
export function scanTargetInRange(world) {
  let best = null;
  let bestDistance = Infinity;
  for (const site of world.sites) {
    if (!site.revealed || site.scanned) continue;
    const dx = site.x - world.ship.x;
    const dy = site.y - world.ship.y;
    const distance = Math.hypot(dx, dy);
    if (distance <= SHIP.scanRange && distance < bestDistance) {
      best = site;
      bestDistance = distance;
    }
  }
  return best;
}

function completeScan(world, site) {
  site.scanned = true;
  world.credits += site.credits;
  world.science += site.science;
  if (site.fuel > 0) world.ship.fuel = Math.min(100, world.ship.fuel + site.fuel);
  world.scanProgress = 0;
  world.scanTarget = null;
  world.banner = { text: `DISCOVERY — ${site.discovery}`, credits: site.credits, until: world.elapsed + 2.6 };
  logEntry(world, `${site.name}: ${site.discovery} (+${site.credits} cr)`);
  let event = EVENT_DISCOVER;
  if (site.reveals) {
    const hidden = world.sites.find((other) => other.id === site.reveals);
    if (hidden) {
      hidden.revealed = true;
      logEntry(world, 'New contact: The Long Dark — something out there is signalling.');
      event |= EVENT_REVEAL;
    }
  }
  if (requiredSites(world).every((required) => required.scanned)) {
    return finishMission(world, true, 'complete') | event;
  }
  return event;
}

/**
 * One fixed step of the mission. `thrust` is {x, y} in -1..1 (zero when coasting),
 * `scanning` is true while the scan key is held. Returns an event bitmask.
 */
export function stepWorld(world, thrust, scanning, dt) {
  if (world.screen !== SCREEN_PLAY) return EVENT_NONE;
  const ship = world.ship;
  world.elapsed += dt;
  world.timeLeft -= dt;

  // Thrust burns fuel; a dry ship can only drift.
  const thrusting = (thrust.x !== 0 || thrust.y !== 0) && ship.fuel > 0;
  ship.thrusting = thrusting;
  if (thrusting) {
    const length = Math.hypot(thrust.x, thrust.y) || 1;
    ship.vx += (thrust.x / length) * SHIP.accel * dt;
    ship.vy += (thrust.y / length) * SHIP.accel * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurnPerSecond * dt);
    ship.angle = Math.atan2(thrust.y, thrust.x);
  }
  const drag = Math.pow(SHIP.drag, dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  if (speed > 8) ship.angle = Math.atan2(ship.vy, ship.vx);
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // The sector has edges: bounce softly off them instead of leaving the map.
  if (ship.x < 20) { ship.x = 20; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > FIELD.width - 20) { ship.x = FIELD.width - 20; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 56) { ship.y = 56; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > FIELD.height - 20) { ship.y = FIELD.height - 20; ship.vy = -Math.abs(ship.vy) * 0.5; }

  // Planets are solid: slide around them, never through them.
  for (const site of world.sites) {
    if (!site.revealed) continue;
    const dx = ship.x - site.x;
    const dy = ship.y - site.y;
    const distance = Math.hypot(dx, dy);
    const min = site.radius + SHIP.radius;
    if (distance < min && distance > 0.01) {
      ship.x = site.x + (dx / distance) * min;
      ship.y = site.y + (dy / distance) * min;
      const into = (ship.vx * dx + ship.vy * dy) / distance;
      if (into < 0) {
        ship.vx -= (dx / distance) * into * 1.4;
        ship.vy -= (dy / distance) * into * 1.4;
      }
    }
  }

  // Asteroids drift, wrap at the edges, and hurt when they hit.
  let event = EVENT_NONE;
  for (const rock of world.asteroids) {
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.rot += rock.vr * dt;
    if (rock.x < -40) rock.x = FIELD.width + 40;
    if (rock.x > FIELD.width + 40) rock.x = -40;
    if (rock.y < 20) rock.y = FIELD.height + 40;
    if (rock.y > FIELD.height + 40) rock.y = 20;
    const dx = ship.x - rock.x;
    const dy = ship.y - rock.y;
    const distance = Math.hypot(dx, dy);
    if (distance < rock.radius + SHIP.radius && world.elapsed > ship.invulnerableUntil) {
      ship.hull -= 1;
      ship.invulnerableUntil = world.elapsed + 1.5;
      const push = 260 / (distance || 1);
      ship.vx += dx * push;
      ship.vy += dy * push;
      logEntry(world, `Hull hit — asteroid strike. Hull ${Math.max(0, ship.hull)}/${HULL_MAX}.`);
      event |= EVENT_HIT;
      if (ship.hull <= 0) return finishMission(world, false, 'destroyed') | event;
    }
  }

  // Scanning: hold the key inside range and the ring fills; let go and it drains.
  const target = scanTargetInRange(world);
  world.scanTarget = target;
  if (target && scanning) {
    world.scanProgress += dt / SHIP.scanSeconds;
    if (world.scanProgress >= 1) return completeScan(world, target) | event;
  } else {
    world.scanProgress = Math.max(0, world.scanProgress - dt * 1.5);
  }

  if (world.banner && world.elapsed > world.banner.until) world.banner = null;
  if (world.timeLeft <= 0) {
    world.timeLeft = 0;
    return finishMission(world, false, 'clock') | event;
  }
  return event;
}
