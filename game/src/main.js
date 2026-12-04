// Boot and the one loop: input is read every frame, the mission ticks in real time, and the
// renderer paints what is there. The game moves between four screens: title, play, paused and
// game over. ?seed=N fixes the sector. ?shot=start|play|scan|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady for a
// screenshot. ?autoplay=1 plays a whole mission with the autopilot and reports the result in
// document.title, for headless play-tests.

import { BEST_KEY } from './config.js';
import { createRandom } from './random.js';
import {
  EVENT_DISCOVER, EVENT_HIT, EVENT_OVER, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE,
  createWorld, scannedCount, startMission, stepWorld,
} from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer } from './render.js';
import { createSound } from './sound.js';
import { autopilotScanning, autopilotThrust, stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const autoplay = params.get('autoplay') === '1';
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer();
const sound = createSound();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const staged = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, Math.max(readBest(), staged.best), performance.now() / 1000);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput({
    pickSiteAt(x, y) {
      for (const site of world.sites) {
        if (!site.revealed) continue;
        if (Math.hypot(site.x - x, site.y - y) <= site.radius + 14) return site;
      }
      return null;
    },
    onNavSite(site) {
      if (world.screen !== SCREEN_PLAY) return;
      world.navTarget = world.navTarget === site.id ? null : site.id;
    },
    onCanvasClick() {
      if (world.screen === SCREEN_TITLE || world.screen === SCREEN_OVER) startGame();
      else if (world.screen === SCREEN_PLAY) world.navTarget = null;
    },
  });
  let best = readBest();
  let lastScanTick = 0;
  let autoplayDone = false;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    sound.unlock();
    startMission(world);
    announce('Playing. Seven worlds, three minutes, three hull.');
  }

  function onMissionOver() {
    if (world.score > best) {
      best = world.score;
      saveBest(best);
    }
    if (world.won) sound.win();
    else sound.lose();
    sound.setThrust(false);
    announce(world.won
      ? `Survey complete. Score ${world.score}, rank ${world.rank}. Best ${best}.`
      : `Mission over. Score ${world.score}. Best ${best}.`);
    if (autoplay) {
      autoplayDone = true;
      window.__autoplayResult = {
        won: world.won,
        reason: world.overReason,
        score: world.score,
        rank: world.rank,
        credits: world.credits,
        science: world.science,
        scanned: scannedCount(world),
        timeLeft: Math.round(world.timeLeft),
        fuel: Math.round(world.ship.fuel),
        hull: world.ship.hull,
        log: world.log.map((entry) => entry.text),
      };
      document.title = `AUTOPLAY ${world.won ? 'WIN' : 'LOSS'} score=${world.score} scanned=${scannedCount(world)}`;
      window.__shotReady = true;
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = sound.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_RESTART && (world.screen === SCREEN_PLAY || world.screen === SCREEN_OVER)) {
      startGame();
      return;
    }
    if (actions & ACTION_PAUSE && world.screen === SCREEN_PLAY) {
      world.screen = SCREEN_PAUSED;
      sound.setThrust(false);
      announce('Paused.');
      return;
    }
    if (world.screen === SCREEN_PAUSED) {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) {
        world.screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    if (actions & ACTION_CONFIRM) {
      if (world.screen === SCREEN_TITLE || world.screen === SCREEN_OVER) startGame();
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 1 / 30);
    last = now;
    handleActions();
    if (world.screen === SCREEN_PLAY && !autoplayDone) {
      let thrust;
      let scanning;
      if (autoplay) {
        thrust = autopilotThrust(world);
        scanning = autopilotScanning(world);
      } else {
        thrust = input.thrust();
        scanning = input.scanning();
      }
      sound.setThrust(thrust.x !== 0 || thrust.y !== 0);
      const event = stepWorld(world, thrust, scanning, dt);
      if (world.scanTarget && scanning && now - lastScanTick > 400) {
        lastScanTick = now;
        sound.scanTick();
      }
      if (event & EVENT_DISCOVER) sound.discover();
      if (event & EVENT_HIT) sound.hit();
      if (event & EVENT_OVER) onMissionOver();
    } else {
      sound.setThrust(false);
    }
    renderer.draw(world, best, now / 1000);
  }

  let last = performance.now();

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && world.screen === SCREEN_PLAY) {
      world.screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  if (autoplay) {
    startGame();
    announce('Autopilot playing.');
  } else {
    announce('Starlight Survey. Press Space or click to launch.');
  }
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
