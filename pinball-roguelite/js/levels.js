// NOVA PINBALL — Dynamic Level & Boss Board Generator

import { BOUNCER_TYPES } from "./config.js";

let nextEntityId = 1;

function makeBouncer(type, x, y, extra = {}) {
  const def = BOUNCER_TYPES[type] || BOUNCER_TYPES.standard;
  return {
    id: nextEntityId++,
    type,
    x,
    y,
    baseX: x,
    baseY: y,
    radius: extra.radius ?? def.radius,
    charges: 0,
    maxCharges: def.chargesNeeded || 0,
    cooldown: 0,
    hitFlash: 0,
    squash: 0,
    squashVel: 0,
    pulsePhase: Math.random() * Math.PI * 2,
    orbit: extra.orbit || null, // { cx, cy, r, angle, speed }
    hp: extra.hp || 0,
    maxHp: extra.hp || 0,
    alive: true
  };
}

// Curated geometric layouts that stay comfortably inside the 500x820 arch and above slingshots
const LAYOUT_TEMPLATES = [
  {
    name: "Reactor Diamante",
    slots: [
      { x: 250, y: 128, role: "special" },
      { x: 168, y: 186, role: "core" },
      { x: 332, y: 186, role: "core" },
      { x: 250, y: 252, role: "center" },
      { x: 120, y: 292, role: "side" },
      { x: 380, y: 292, role: "side" },
      { x: 186, y: 368, role: "core" },
      { x: 314, y: 368, role: "core" },
      { x: 250, y: 446, role: "gold" },
      { x: 112, y: 432, role: "side" },
      { x: 388, y: 432, role: "side" }
    ]
  },
  {
    name: "Turbinas Gemelas",
    slots: [
      { x: 174, y: 146, role: "core" },
      { x: 326, y: 146, role: "core" },
      { x: 250, y: 196, role: "special" },
      { x: 112, y: 254, role: "side" },
      { x: 204, y: 274, role: "center" },
      { x: 296, y: 274, role: "center" },
      { x: 388, y: 254, role: "side" },
      { x: 158, y: 364, role: "gold" },
      { x: 342, y: 364, role: "gold" },
      { x: 250, y: 406, role: "special" },
      { x: 128, y: 468, role: "side" },
      { x: 372, y: 468, role: "side" }
    ]
  },
  {
    name: "Espiral Orbital",
    slots: [
      { x: 250, y: 114, role: "gold" },
      { x: 148, y: 172, role: "side" },
      { x: 352, y: 172, role: "side" },
      { x: 250, y: 228, role: "center" },
      { x: 162, y: 294, role: "special" },
      { x: 338, y: 294, role: "special" },
      { x: 96, y: 356, role: "side" },
      { x: 404, y: 356, role: "side" },
      { x: 250, y: 348, role: "core" },
      { x: 178, y: 442, role: "core" },
      { x: 322, y: 442, role: "core" }
    ]
  },
  {
    name: "Cascada Cibernética",
    slots: [
      { x: 190, y: 128, role: "core" },
      { x: 310, y: 128, role: "core" },
      { x: 124, y: 212, role: "special" },
      { x: 250, y: 212, role: "gold" },
      { x: 376, y: 212, role: "special" },
      { x: 184, y: 302, role: "core" },
      { x: 316, y: 302, role: "core" },
      { x: 112, y: 392, role: "side" },
      { x: 250, y: 382, role: "center" },
      { x: 388, y: 392, role: "side" },
      { x: 192, y: 472, role: "side" },
      { x: 308, y: 472, role: "side" }
    ]
  },
  {
    name: "Nexo Hiperespacial",
    slots: [
      { x: 250, y: 122, role: "special" },
      { x: 144, y: 190, role: "gold" },
      { x: 356, y: 190, role: "gold" },
      { x: 250, y: 270, role: "center" },
      { x: 152, y: 338, role: "core" },
      { x: 348, y: 338, role: "core" },
      { x: 94, y: 274, role: "side" },
      { x: 406, y: 274, role: "side" },
      { x: 250, y: 418, role: "special" },
      { x: 146, y: 466, role: "side" },
      { x: 354, y: 466, role: "side" }
    ]
  }
];

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function getLevelTargetScore(level, isBoss) {
  // Smooth escalating roguelite curve: accessible Level 1, exciting scaling with synergies
  const base = 2400;
  const scaled = Math.round(base * Math.pow(1.48, level - 1) + (level - 1) * 900);
  const rounded = Math.round(scaled / 100) * 100;
  return isBoss ? Math.round(rounded * 1.15 / 100) * 100 : rounded;
}

export function generateLevel(level, techUnlocks = {}, runUpgrades = {}) {
  const isBoss = level % 5 === 0;
  const targetScore = getLevelTargetScore(level, isBoss);
  const bouncers = [];
  const portals = [];

  // Pool of available special bouncers:
  // Always include turbo, multiplier, coin; unlock prism/tesla/bomb via shop OR naturally at deeper levels!
  const specialPool = ["turbo", "multiplier"];
  if (techUnlocks.unlockPrism || level >= 3) specialPool.push("prism");
  if (techUnlocks.unlockTesla || level >= 4) specialPool.push("tesla");
  if (techUnlocks.unlockBomb || level >= 6) specialPool.push("bomb");

  // Give unlocked shop tech extra weight so purchases are immediately felt
  if (techUnlocks.unlockPrism) specialPool.push("prism");
  if (techUnlocks.unlockTesla) specialPool.push("tesla");
  if (techUnlocks.unlockBomb) specialPool.push("bomb");

  const fastCharge = (runUpgrades.fast_charge_tech || 0) > 0;

  if (isBoss) {
    // BOSS LEVEL: Armored central Reactor Core + 4 orbiting shield bouncers + corner tech bouncers
    const bossHp = Math.round(14 + level * 2.8);
    const boss = makeBouncer("boss", 250, 272, { radius: 44, hp: bossHp });
    bouncers.push(boss);

    const shieldCount = Math.min(6, 4 + Math.floor(level / 10));
    const orbitRadius = 104;
    const orbitSpeed = 0.72 + Math.min(0.65, level * 0.03);
    for (let i = 0; i < shieldCount; i++) {
      const angle = (i / shieldCount) * Math.PI * 2;
      const sType = i % 2 === 0 ? "multiplier" : pickRandom(specialPool);
      const bx = 250 + Math.cos(angle) * orbitRadius;
      const by = 272 + Math.sin(angle) * orbitRadius;
      bouncers.push(
        makeBouncer(sType, bx, by, {
          radius: 20,
          orbit: { cx: 250, cy: 272, r: orbitRadius, angle, speed: orbitSpeed }
        })
      );
    }

    // Outer tactical bouncers
    bouncers.push(makeBouncer("turbo", 104, 184));
    bouncers.push(makeBouncer("turbo", 396, 184));
    bouncers.push(makeBouncer("coin", 106, 428));
    bouncers.push(makeBouncer("coin", 394, 428));
    bouncers.push(makeBouncer(techUnlocks.unlockPrism ? "prism" : "multiplier", 250, 456));

    // Portals on boss levels if unlocked or level >= 5
    if (techUnlocks.unlockPortals || level >= 5) {
      portals.push(
        { id: "pA", pairId: "pB", x: 76, y: 310, radius: 22, color: "#38bdf8", phase: 0 },
        { id: "pB", pairId: "pA", x: 424, y: 310, radius: 22, color: "#e879f9", phase: Math.PI }
      );
    }

    if (fastCharge) {
      for (const b of bouncers) {
        if (b.type === "prism" || b.type === "bomb") b.maxCharges = 2;
      }
    }

    return {
      level,
      isBoss: true,
      name: `JEFE · NÚCLEO MK-${Math.floor(level / 5)}`,
      targetScore,
      bouncers,
      portals,
      boss
    };
  }

  // Standard / escalating roguelite level
  const template = LAYOUT_TEMPLATES[(level - 1) % LAYOUT_TEMPLATES.length];
  const jitter = level > 1 ? 8 : 0;

  template.slots.forEach((slot, idx) => {
    let type = "standard";
    if (slot.role === "center") {
      type = level === 1 ? "multiplier" : pickRandom(specialPool);
    } else if (slot.role === "special") {
      type = pickRandom(specialPool);
    } else if (slot.role === "gold") {
      type = idx % 2 === 0 ? "coin" : "multiplier";
    } else if (slot.role === "core") {
      const r = Math.random();
      if (r < 0.34) type = "standard";
      else if (r < 0.62) type = "turbo";
      else if (r < 0.82) type = "multiplier";
      else type = pickRandom(specialPool);
    } else {
      const r = Math.random();
      if (r < 0.56) type = "standard";
      else if (r < 0.78) type = "coin";
      else type = pickRandom(specialPool);
    }

    const dx = jitter ? (Math.random() - 0.5) * jitter : 0;
    const dy = jitter ? (Math.random() - 0.5) * jitter : 0;
    const b = makeBouncer(type, slot.x + dx, slot.y + dy);

    // Add gentle orbiting motion to 1-2 bouncers on higher levels for dynamic boards
    if (level >= 4 && slot.role === "center") {
      b.orbit = { cx: slot.x, cy: slot.y, r: 26, angle: Math.random() * Math.PI * 2, speed: 1.05 };
    }

    if (fastCharge && (b.type === "prism" || b.type === "bomb")) {
      b.maxCharges = 2;
    }
    bouncers.push(b);
  });

  // Ensure at least 1 multiplier & 1 coin bouncer on every table
  if (!bouncers.some((b) => b.type === "multiplier")) {
    bouncers[0].type = "multiplier";
  }
  if (!bouncers.some((b) => b.type === "coin")) {
    bouncers[bouncers.length - 1].type = "coin";
  }

  // Paired Quantum Portals when unlocked in shop OR starting at level 4+
  if (techUnlocks.unlockPortals || level >= 4) {
    const portalConfigs = [
      [{ x: 74, y: 244 }, { x: 426, y: 392 }],
      [{ x: 426, y: 244 }, { x: 74, y: 392 }],
      [{ x: 76, y: 332 }, { x: 424, y: 176 }]
    ];
    const pair = portalConfigs[level % portalConfigs.length];
    portals.push(
      { id: "pA", pairId: "pB", x: pair[0].x, y: pair[0].y, radius: 21, color: "#38bdf8", phase: 0 },
      { id: "pB", pairId: "pA", x: pair[1].x, y: pair[1].y, radius: 21, color: "#e879f9", phase: Math.PI }
    );
  }

  return {
    level,
    isBoss: false,
    name: template.name,
    targetScore,
    bouncers,
    portals,
    boss: null
  };
}
