// The screenshot scenes behind ?shot=start|play|scan|end, and the autopilot that plays them.
// Each scene plays the real rules forward from a fresh mission, steered by a simple pilot
// (thrust toward the nearest unscanned world, brake as it closes, hold still to scan, veer
// around rocks in the way), so the frame is what a short game really looks like and the same
// seed always gives the same frame. main.js reuses the pilot for ?autoplay=1 play-tests.

import { SHIP, STEP } from './config.js';
import {
  EVENT_OVER, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, scannedCount, startMission, stepWorld,
} from './world.js';

const START_SECONDS = 5;
const PLAY_LIMIT_SECONDS = 60;
const SCAN_LIMIT_SECONDS = 120;
const END_LIMIT_SECONDS = 600;
const SAMPLE = STEP;

/** The nearest unscanned, revealed world, or null when the survey is done. */
function nearestTarget(world) {
  let best = null;
  let bestDistance = Infinity;
  for (const site of world.sites) {
    if (!site.revealed || site.scanned) continue;
    const distance = Math.hypot(site.x - world.ship.x, site.y - world.ship.y);
    if (distance < bestDistance) {
      best = site;
      bestDistance = distance;
    }
  }
  return best;
}

/**
 * The thrust that flies the ship to its next scan: full thrust at the target, braking as it
 * closes, still while scanning, and a shove sideways around any rock in the way.
 */
export function autopilotThrust(world) {
  const ship = world.ship;
  const target = nearestTarget(world);
  if (!target) return { x: 0, y: 0 };
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const distance = Math.hypot(dx, dy);
  if (distance <= SHIP.scanRange * 0.85) return { x: 0, y: 0 };
  const desiredSpeed = Math.min(SHIP.maxSpeed * 0.85, distance * 0.9);
  let tx = (dx / distance) * desiredSpeed - ship.vx;
  let ty = (dy / distance) * desiredSpeed - ship.vy;
  // Veer around rocks close ahead.
  for (const rock of world.asteroids) {
    const rx = ship.x - rock.x;
    const ry = ship.y - rock.y;
    const rockDistance = Math.hypot(rx, ry);
    if (rockDistance < 130 && rockDistance > 0.01) {
      const push = ((130 - rockDistance) / 130) * 320;
      tx += (rx / rockDistance) * push;
      ty += (ry / rockDistance) * push;
    }
  }
  const length = Math.hypot(tx, ty);
  if (length < 8) return { x: 0, y: 0 };
  return { x: tx / length, y: ty / length };
}

/** True while the pilot is parked in scan range of an unscanned world. */
export function autopilotScanning(world) {
  return world.scanTarget !== null;
}

/** One autopilot step of the real rules. Returns the event bitmask. */
function pilotStepReal(world) {
  return stepWorld(world, autopilotThrust(world), autopilotScanning(world), STEP);
}

/**
 * Set `world` to the named scene (start, play, scan or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  if (name === 'play' || name === 'scan' || name === 'end') startMission(world);
  if (name !== 'play' && name !== 'scan' && name !== 'end') {
    // Title over a live sector: run the clock a few seconds so the rocks have drifted.
    world.screen = SCREEN_PLAY;
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      stepWorld(world, { x: 0, y: 0 }, false, STEP);
    }
    world.screen = SCREEN_TITLE;
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    for (let index = 0; index < PLAY_LIMIT_SECONDS / STEP; index += 1) {
      const event = pilotStepReal(world);
      if (scannedCount(world) >= 2 || event & EVENT_OVER) break;
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'scan') {
    for (let index = 0; index < SCAN_LIMIT_SECONDS / STEP; index += 1) {
      const event = pilotStepReal(world);
      if (event & EVENT_OVER) break;
      if (scannedCount(world) >= 1 && world.scanTarget && world.scanProgress > 0.45) break;
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  // end: fly the whole survey until the mission ends.
  for (let index = 0; index < END_LIMIT_SECONDS / STEP; index += 1) {
    const event = pilotStepReal(world);
    if (event & EVENT_OVER) break;
  }
  return { screen: SCREEN_OVER, best: world.score };
}
