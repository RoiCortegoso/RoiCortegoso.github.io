// NOVA PINBALL — Dynamic Build-Your-Own-Board Placement & Scaling Targets

import { BOUNCER_TYPES } from "./config.js";

let nextEntityId = 1;

export function makeBouncer(type, x, y, extra = {}) {
  const def = BOUNCER_TYPES[type] || BOUNCER_TYPES.standard;
  return {
    id: nextEntityId++,
    type,
    x,
    y,
    baseX: x,
    baseY: y,
    radius: extra.radius ?? def.radius,
    baseScoreOverride: extra.baseScoreOverride || 0,
    charges: 0,
    maxCharges: def.chargesNeeded || 0,
    cooldown: 0,
    hitFlash: 0,
    spawnAnim: 1.0, // Pop-in entrance animation when installed mid-run!
    squash: 0,
    squashVel: 0,
    pulsePhase: Math.random() * Math.PI * 2,
    orbit: extra.orbit || null,
    hp: extra.hp || 0,
    maxHp: extra.hp || 0,
    alive: true
  };
}

// Curated well-spaced mounting sockets around the central holographic score reactor (250, 330)
// Ensures every bumper you install looks deliberate, balanced, symmetric-friendly, and NEVER obscures the huge center score!
const MOUNT_SLOTS = [
  // Upper crown ring (classic Space Cadet top bumper cluster!)
  { x: 250, y: 122 },
  { x: 162, y: 166 },
  { x: 338, y: 166 },
  { x: 250, y: 204 },
  // Upper-mid flanks above central mission ring
  { x: 108, y: 248 },
  { x: 392, y: 248 },
  { x: 176, y: 266 },
  { x: 324, y: 266 },
  // Side guards framing the central mission ring (250, 408)
  { x: 96, y: 368 },
  { x: 404, y: 368 },
  { x: 98, y: 458 },
  { x: 402, y: 458 },
  // Lower flanks above slingshots
  { x: 146, y: 526 },
  { x: 354, y: 526 },
  // Extra deep-run upper spots
  { x: 196, y: 108 },
  { x: 304, y: 108 },
  { x: 112, y: 168 },
  { x: 388, y: 168 }
];

// Cumulative score threshold: tough 100 pts milestone on early runs, scaling smoothly into Millions!
export function getLevelTargetScore(level) {
  const table = [
    0,
    5,        // Lv 1 (flippers only: 5 hits!)
    18,       // Lv 2
    45,       // Lv 3
    100,      // Lv 4 (Classic Run #1 milestone!)
    240,      // Lv 5 (Boss #1)
    580,      // Lv 6
    1450,     // Lv 7
    3800,     // Lv 8
    10500,    // Lv 9
    30000,    // Lv 10 (Boss #2)
    90000,    // Lv 11
    280000,   // Lv 12
    900000,   // Lv 13
    3000000   // Lv 14 (3.0M!)
  ];
  if (level < table.length) return table[level] || 5;
  const raw = 3000000 * Math.pow(3.2, level - 14);
  return Math.round(raw / 100000) * 100000;
}

export function getLevelPrevTarget(level) {
  if (level <= 1) return 0;
  return getLevelTargetScore(level - 1);
}

// Find a clean open mounting coordinate that doesn't collide with existing bumpers, portals, or balls
export function findOpenBouncerSlot(existingBouncers, portals = [], balls = [], radius = 23) {
  // Shuffle lightly within priority tiers so runs feel fresh while keeping good upper coverage first
  const candidates = MOUNT_SLOTS.map((slot, idx) => ({
    ...slot,
    score: Math.floor(idx / 3) * 10 + Math.random() * 8
  })).sort((a, b) => a.score - b.score);

  for (const c of candidates) {
    let blocked = false;
    for (const b of existingBouncers) {
      if (!b.alive) continue;
      const minD = radius + b.radius + 20;
      if (Math.hypot(c.x - b.x, c.y - b.y) < minD) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;
    for (const p of portals) {
      if (Math.hypot(c.x - p.x, c.y - p.y) < radius + p.radius + 18) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;
    // Avoid spawning literally on top of a live ball
    for (const ball of balls) {
      if (Math.hypot(c.x - ball.x, c.y - ball.y) < radius + ball.radius + 12) {
        blocked = true;
        break;
      }
    }
    if (!blocked) return { x: c.x, y: c.y };
  }

  // Fallback: relaxed check ignoring ball instantaneous position (game gently nudges ball out if needed)
  for (const c of candidates) {
    let blocked = false;
    for (const b of existingBouncers) {
      if (!b.alive) continue;
      if (Math.hypot(c.x - b.x, c.y - b.y) < radius + b.radius + 12) {
        blocked = true;
        break;
      }
    }
    if (!blocked) return { x: c.x, y: c.y };
  }

  return { x: 120 + Math.random() * 260, y: 140 + Math.random() * 320 };
}

export function createPortalPair() {
  return [
    { id: "pA", pairId: "pB", x: 64, y: 292, radius: 20, color: "#38bdf8", phase: 0 },
    { id: "pB", pairId: "pA", x: 436, y: 292, radius: 20, color: "#e879f9", phase: Math.PI }
  ];
}

export function createOrbitalBouncer(existingCount = 0) {
  const angle = (existingCount * Math.PI * 0.65) % (Math.PI * 2);
  const r = 114;
  const cx = 250;
  const cy = 328;
  return makeBouncer("multiplier", cx + Math.cos(angle) * r, cy + Math.sin(angle) * r, {
    radius: 21,
    baseScoreOverride: 35,
    orbit: { cx, cy, r, angle, speed: 0.95 }
  });
}

export function createBossCore(level) {
  const hp = Math.round(12 + level * 2.2);
  return makeBouncer("boss", 250, 178, { radius: 38, hp });
}
