// NOVA PINBALL 3D — Dynamic Board Placement Validator, Free Placement & Escalating Level Targets

import { TABLE, TABLE_WALLS, SLINGSHOTS, BOUNCER_TYPES } from "./config.js";
import { closestPointOnSegment, clamp } from "./physics.js";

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
    spawnAnim: 1.0,
    squash: 0,
    squashVel: 0,
    pulsePhase: Math.random() * Math.PI * 2,
    orbit: extra.orbit || null,
    hp: extra.hp || 0,
    maxHp: extra.hp || 0,
    alive: true
  };
}

// Curated auto-place fallback slots (also used if player clicks "AUTO")
const MOUNT_SLOTS = [
  { x: 250, y: 124 },
  { x: 162, y: 166 },
  { x: 338, y: 166 },
  { x: 250, y: 212 },
  { x: 112, y: 248 },
  { x: 388, y: 248 },
  { x: 176, y: 274 },
  { x: 324, y: 274 },
  { x: 102, y: 368 },
  { x: 398, y: 368 },
  { x: 104, y: 458 },
  { x: 396, y: 458 },
  { x: 158, y: 520 },
  { x: 342, y: 520 },
  { x: 196, y: 108 },
  { x: 304, y: 108 },
  { x: 120, y: 172 },
  { x: 380, y: 172 }
];

// Balanced roguelite target ladder:
// Run 1 (0 shop upgrades): 8 -> 25 -> 60 -> 130 (breaking 100 pts feels intense and earned!)
// Late meta-progression + Mythic builds: smoothly escalates into 1.2M -> 4.5M -> 16M+!
export function getLevelTargetScore(level) {
  const table = [
    0,
    8,          // Lv 1 (Flippers only: 8 solid strikes!)
    25,         // Lv 2
    60,         // Lv 3
    130,        // Lv 4 (Classic Run #1 hard wall!)
    280,        // Lv 5 (Boss #1)
    650,        // Lv 6
    1600,       // Lv 7
    4200,       // Lv 8
    11500,      // Lv 9
    34000,      // Lv 10 (Boss #2)
    110000,     // Lv 11
    360000,     // Lv 12
    1250000,    // Lv 13 (1.25M!)
    4500000,    // Lv 14 (4.5M!)
    16000000    // Lv 15 (Boss #3 · 16M!)
  ];
  if (level < table.length) return table[level] || 8;
  const raw = 16000000 * Math.pow(3.6, level - 15);
  return Math.round(raw / 500000) * 500000;
}

export function getLevelPrevTarget(level) {
  if (level <= 1) return 0;
  return getLevelTargetScore(level - 1);
}

// Validate ANY player-chosen (x, y) on the 3D playfield for manual bumper / portal placement!
// Guarantees balls can NEVER get permanently pinched between a placed bumper and a wall or flipper.
export function validatePlacement(rawX, rawY, radius, state) {
  const wallGap = TABLE.ballRadius * 2.15; // Enough room for ball to roll past outer walls cleanly
  const x = clamp(rawX, TABLE.wallPad + radius, TABLE.width - TABLE.wallPad - radius);
  const y = clamp(rawY, TABLE.wallPad + radius, TABLE.flipperY - 24);

  // 1. Inside left/right side walls with anti-pinch margin
  if (x < TABLE.wallPad + radius + wallGap || x > TABLE.width - TABLE.wallPad - radius - wallGap) {
    return { valid: false, reason: "Demasiado cerca de la pared lateral", x, y };
  }

  // 2. Inside top circular arch with anti-pinch margin
  if (y < TABLE.archCenterY) {
    const distArch = Math.hypot(x - TABLE.archCenterX, y - TABLE.archCenterY);
    const maxR = TABLE.archRadius - radius - wallGap;
    if (distArch > maxR) {
      return { valid: false, reason: "Demasiado cerca del arco superior", x, y };
    }
  }

  // 3. Keep clear of lower flipper & launch zone
  if (y > 560) {
    return { valid: false, reason: "Zona reservada de palas y lanzamiento", x, y };
  }

  // 4. Keep clear of lower guide rails
  for (const w of TABLE_WALLS) {
    if (w.type !== "guide") continue;
    const cp = closestPointOnSegment(x, y, w.x1, w.y1, w.x2, w.y2);
    if (Math.hypot(x - cp.x, y - cp.y) < radius + wallGap + 6) {
      return { valid: false, reason: "Demasiado cerca de los carriles inferiores", x, y };
    }
  }

  // 5. Keep clear of slingshot triangles (whether installed or reservable!)
  for (const sl of SLINGSHOTS) {
    const pts = sl.points;
    for (let e = 0; e < 3; e++) {
      const cp = closestPointOnSegment(x, y, pts[e].x, pts[e].y, pts[(e + 1) % 3].x, pts[(e + 1) % 3].y);
      if (Math.hypot(x - cp.x, y - cp.y) < radius + 16) {
        return { valid: false, reason: "Zona reservada de Slingshots", x, y };
      }
    }
  }

  // 6. Keep clear of launch dock so new balls never spawn stuck
  if (Math.hypot(x - TABLE.launchX, y - TABLE.launchY) < radius + 58) {
    return { valid: false, reason: "Zona de lanzamiento", x, y };
  }

  // 7. Keep clearance from existing bumpers (tight enough to build bounce traps, safe against overlapping!)
  for (const b of state.bouncers || []) {
    if (!b.alive) continue;
    const minDist = radius + b.radius + 10;
    if (Math.hypot(x - b.x, y - b.y) < minDist) {
      return { valid: false, reason: "Superpuesto con otro bumper", x, y };
    }
  }

  // 8. Keep clearance from existing portals
  for (const p of state.portals || []) {
    const minDist = radius + p.radius + 16;
    if (Math.hypot(x - p.x, y - p.y) < minDist) {
      return { valid: false, reason: "Superpuesto con un portal", x, y };
    }
  }

  return { valid: true, reason: "", x, y };
}

export function findOpenBouncerSlot(existingBouncers, portals = [], balls = [], radius = 23) {
  const mockState = { bouncers: existingBouncers, portals };
  const candidates = MOUNT_SLOTS.map((slot, idx) => ({
    ...slot,
    score: Math.floor(idx / 3) * 10 + Math.random() * 8
  })).sort((a, b) => a.score - b.score);

  for (const c of candidates) {
    const check = validatePlacement(c.x, c.y, radius, mockState);
    if (!check.valid) continue;
    let hitsBall = false;
    for (const ball of balls) {
      if (Math.hypot(c.x - ball.x, c.y - ball.y) < radius + ball.radius + 10) {
        hitsBall = true;
        break;
      }
    }
    if (!hitsBall) return { x: check.x, y: check.y };
  }

  // Relaxed search across a grid if preset slots are crowded
  for (let gx = 95; gx <= 405; gx += 38) {
    for (let gy = 110; gy <= 520; gy += 38) {
      const check = validatePlacement(gx, gy, radius, mockState);
      if (check.valid) return { x: check.x, y: check.y };
    }
  }

  return { x: 250, y: 180 };
}

export function createPortal(id, pairId, x, y, color, phase = 0) {
  return { id, pairId, x, y, radius: 21, color, phase };
}

export function createOrbitalBouncer(existingCount = 0) {
  const angle = (existingCount * Math.PI * 0.65) % (Math.PI * 2);
  const r = 118;
  const cx = 250;
  const cy = 408;
  return makeBouncer("multiplier", cx + Math.cos(angle) * r, cy + Math.sin(angle) * r, {
    radius: 21,
    baseScoreOverride: 10,
    orbit: { cx, cy, r, angle, speed: 0.95 }
  });
}

export function createBossCore(level) {
  // Tougher scaling boss HP so bosses feel like genuine milestone battles
  const hp = Math.round(18 + level * 3.8);
  return makeBouncer("boss", 250, 178, { radius: 38, hp });
}
