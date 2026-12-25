// NOVA PINBALL — High-Precision Sub-Stepped Physics Engine & Predictive Trajectory

import { TABLE, TABLE_WALLS, SLINGSHOTS, BOUNCER_TYPES } from "./config.js";

export function clamp(val, min, max) {
  return val < min ? min : val > max ? max : val;
}

export function distSq(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

// Closest point on segment AB to point P
export function closestPointOnSegment(px, py, ax, ay, bx, by) {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  if (lenSq < 1e-6) return { x: ax, y: ay, t: 0 };
  const t = clamp(((px - ax) * abx + (py - ay) * aby) / lenSq, 0, 1);
  return { x: ax + abx * t, y: ay + aby * t, t };
}

export function createFlippers(lengthMult = 1.0, powerMult = 1.0) {
  const len = Math.min(TABLE.flipperMaxLength, TABLE.flipperBaseLength * lengthMult);
  return {
    left: {
      side: "left",
      px: TABLE.leftFlipperPivot.x,
      py: TABLE.leftFlipperPivot.y,
      length: len,
      angle: TABLE.leftRestAngle,
      prevAngle: TABLE.leftRestAngle,
      omega: 0,
      restAngle: TABLE.leftRestAngle,
      activeAngle: TABLE.leftActiveAngle,
      pressed: false,
      powerMult,
      flash: 0
    },
    right: {
      side: "right",
      px: TABLE.rightFlipperPivot.x,
      py: TABLE.rightFlipperPivot.y,
      length: len,
      angle: TABLE.rightRestAngle,
      prevAngle: TABLE.rightRestAngle,
      omega: 0,
      restAngle: TABLE.rightRestAngle,
      activeAngle: TABLE.rightActiveAngle,
      pressed: false,
      powerMult,
      flash: 0
    }
  };
}

export function updateFlipper(flipper, dt) {
  flipper.prevAngle = flipper.angle;
  const target = flipper.pressed ? flipper.activeAngle : flipper.restAngle;
  const speed = flipper.pressed ? 24.5 * (0.92 + 0.08 * flipper.powerMult) : 14.0;
  const diff = target - flipper.angle;
  const maxStep = speed * dt;

  if (Math.abs(diff) <= maxStep) {
    flipper.angle = target;
  } else {
    flipper.angle += Math.sign(diff) * maxStep;
  }

  flipper.omega = dt > 1e-6 ? (flipper.angle - flipper.prevAngle) / dt : 0;
  if (flipper.flash > 0) flipper.flash = Math.max(0, flipper.flash - dt * 5);
}

export function getFlipperTip(flipper) {
  return {
    x: flipper.px + Math.cos(flipper.angle) * flipper.length,
    y: flipper.py + Math.sin(flipper.angle) * flipper.length
  };
}

// Resolve circle vs tapered capsule flipper with accurate rotational strike velocity
export function collideBallWithFlipper(ball, flipper) {
  const tip = getFlipperTip(flipper);
  const cp = closestPointOnSegment(ball.x, ball.y, flipper.px, flipper.py, tip.x, tip.y);
  const flipRad = TABLE.flipperRadiusBase + (TABLE.flipperRadiusTip - TABLE.flipperRadiusBase) * cp.t;
  const minDist = ball.radius + flipRad;

  let dx = ball.x - cp.x;
  let dy = ball.y - cp.y;
  let d = Math.hypot(dx, dy);

  if (d >= minDist) return false;

  if (d < 1e-4) {
    // Fallback normal perpendicular to flipper pointing upward
    const fx = tip.x - flipper.px;
    const fy = tip.y - flipper.py;
    const fl = Math.hypot(fx, fy) || 1;
    dx = flipper.side === "left" ? fy / fl : -fy / fl;
    dy = flipper.side === "left" ? -fx / fl : fx / fl;
    d = 1;
  }

  const nx = dx / d;
  const ny = dy / d;

  // Separate ball completely outside flipper capsule
  ball.x = cp.x + nx * (minDist + 0.35);
  ball.y = cp.y + ny * (minDist + 0.35);

  // Surface velocity at contact point due to flipper angular rotation
  const rx = cp.x - flipper.px;
  const ry = cp.y - flipper.py;
  // v = omega x r => (-omega * ry, omega * rx)
  const surfVx = -flipper.omega * ry;
  const surfVy = flipper.omega * rx;

  const relVx = ball.vx - surfVx;
  const relVy = ball.vy - surfVy;
  const relVn = relVx * nx + relVy * ny;

  if (relVn < 0) {
    const isSwingingUp =
      (flipper.side === "left" && flipper.omega < -1.5) ||
      (flipper.side === "right" && flipper.omega > 1.5);

    const restitution = isSwingingUp ? 0.65 : 0.42;
    const impulse = -(1 + restitution) * relVn;
    ball.vx += nx * impulse;
    ball.vy += ny * impulse;

    // Extra crisp arcade pinball punch when actively flipping upward!
    if (isSwingingUp) {
      const lever = 0.55 + 0.72 * cp.t; // Tip gives stronger lift and precise aiming
      const strikeBoost = 440 * lever * flipper.powerMult;
      ball.vx += nx * strikeBoost * 0.65;
      ball.vy += Math.min(-340 * lever * flipper.powerMult, ny * strikeBoost);
      // Slight inward/directional aim influence based on contact t
      const aimBias = (cp.t - 0.5) * 180 * (flipper.side === "left" ? 1 : -1);
      ball.vx += aimBias;
      flipper.flash = 1.0;
    }

    // Add visual spin
    ball.spinVel = clamp((ball.vx * ny - ball.vy * nx) * 0.015, -18, 18);
    clampBallSpeed(ball);
    return isSwingingUp ? "strike" : "rest";
  }

  return false;
}

export function clampBallSpeed(ball, maxSpeed = TABLE.maxSpeed) {
  const spd = Math.hypot(ball.vx, ball.vy);
  if (spd > maxSpeed) {
    const s = maxSpeed / spd;
    ball.vx *= s;
    ball.vy *= s;
  }
}

// Collide ball against outer rounded-top arch & static guide walls
export function collideBallWithTable(ball, onWallHit) {
  let hit = false;

  // 1. Top circular arch (y < archCenterY)
  if (ball.y < TABLE.archCenterY) {
    const dx = ball.x - TABLE.archCenterX;
    const dy = ball.y - TABLE.archCenterY;
    const dist = Math.hypot(dx, dy);
    const maxR = TABLE.archRadius - ball.radius;
    if (dist > maxR && dist > 1e-4) {
      const nx = -dx / dist; // inward normal
      const ny = -dy / dist;
      ball.x = TABLE.archCenterX - nx * maxR;
      ball.y = TABLE.archCenterY - ny * maxR;

      const vn = ball.vx * nx + ball.vy * ny;
      if (vn < 0) {
        const rest = Math.min(0.95, ball.restitution * 0.88);
        ball.vx -= (1 + rest) * vn * nx;
        ball.vy -= (1 + rest) * vn * ny;
        // Slight roll guidance so balls don't stall at exact apex
        if (Math.abs(ball.vx) < 35 && Math.abs(dx) < 20) {
          ball.vx += (dx >= 0 ? 1 : -1) * 65;
        }
        hit = true;
        if (onWallHit) onWallHit(ball, Math.abs(vn), "arch");
      }
    }
  }

  // 2. Static wall & guide segments
  for (let i = 0; i < TABLE_WALLS.length; i++) {
    const w = TABLE_WALLS[i];
    const cp = closestPointOnSegment(ball.x, ball.y, w.x1, w.y1, w.x2, w.y2);
    const dx = ball.x - cp.x;
    const dy = ball.y - cp.y;
    const d = Math.hypot(dx, dy);
    const minDist = ball.radius + 3.5;

    if (d < minDist && d > 1e-4) {
      const nx = dx / d;
      const ny = dy / d;
      ball.x = cp.x + nx * minDist;
      ball.y = cp.y + ny * minDist;

      const vn = ball.vx * nx + ball.vy * ny;
      if (vn < 0) {
        const rest = w.type === "guide" ? 0.52 : Math.min(0.94, ball.restitution * 0.88);
        ball.vx -= (1 + rest) * vn * nx;
        ball.vy -= (1 + rest) * vn * ny;
        hit = true;
        if (onWallHit && Math.abs(vn) > 70) onWallHit(ball, Math.abs(vn), w.type);
      }
    }
  }

  // Safety horizontal bounds clamp
  const minX = TABLE.wallPad + ball.radius;
  const maxX = TABLE.width - TABLE.wallPad - ball.radius;
  if (ball.y >= TABLE.archCenterY) {
    if (ball.x < minX) {
      ball.x = minX;
      if (ball.vx < 0) ball.vx = -ball.vx * 0.85;
      hit = true;
    } else if (ball.x > maxX) {
      ball.x = maxX;
      if (ball.vx > 0) ball.vx = -ball.vx * 0.85;
      hit = true;
    }
  }

  return hit;
}

// Collide ball with triangular slingshots
export function collideBallWithSlingshots(ball, slingshotStates, onSlingshotHit) {
  for (let s = 0; s < SLINGSHOTS.length; s++) {
    const sling = SLINGSHOTS[s];
    const pts = sling.points;
    for (let e = 0; e < 3; e++) {
      const a = pts[e];
      const b = pts[(e + 1) % 3];
      const cp = closestPointOnSegment(ball.x, ball.y, a.x, a.y, b.x, b.y);
      const dx = ball.x - cp.x;
      const dy = ball.y - cp.y;
      const d = Math.hypot(dx, dy);
      const minDist = ball.radius + 4;

      if (d < minDist && d > 1e-4) {
        const nx = dx / d;
        const ny = dy / d;
        ball.x = cp.x + nx * (minDist + 0.3);
        ball.y = cp.y + ny * (minDist + 0.3);

        const vn = ball.vx * nx + ball.vy * ny;
        if (vn < 0) {
          if (e === sling.activeEdge) {
            // Elastic energetic kickback away from active face!
            const kick = sling.kickSpeed;
            ball.vx = nx * kick + (ball.vx - vn * nx) * 0.65;
            ball.vy = ny * kick + (ball.vy - vn * ny) * 0.65 - 120;
            clampBallSpeed(ball);
            slingshotStates[s].flash = 1.0;
            if (onSlingshotHit) onSlingshotHit(ball, sling, cp.x, cp.y);
          } else {
            ball.vx -= 1.65 * vn * nx;
            ball.vy -= 1.65 * vn * ny;
          }
          return true;
        }
      }
    }
  }
  return false;
}

// Collide ball with circular bouncer (returns hit speed or 0)
export function collideBallWithBouncer(ball, bouncer) {
  if (!bouncer.alive) return 0;
  const dx = ball.x - bouncer.x;
  const dy = ball.y - bouncer.y;
  const minDist = ball.radius + bouncer.radius;
  const dSq = dx * dx + dy * dy;
  if (dSq >= minDist * minDist) return 0;

  const d = Math.sqrt(dSq) || 0.001;
  const nx = dx / d;
  const ny = dy / d;

  // Resolve overlap cleanly
  ball.x = bouncer.x + nx * (minDist + 0.4);
  ball.y = bouncer.y + ny * (minDist + 0.4);

  const def = BOUNCER_TYPES[bouncer.type] || BOUNCER_TYPES.standard;
  const vn = ball.vx * nx + ball.vy * ny;
  const impactSpeed = Math.hypot(ball.vx, ball.vy);

  if (vn < 0) {
    const rest = def.restitution * ball.restitution;
    ball.vx -= (1 + rest) * vn * nx;
    ball.vy -= (1 + rest) * vn * ny;

    // Ensure lively pinball pop off bouncers
    const outSpeed = Math.hypot(ball.vx, ball.vy);
    const minKick = def.minKick || 390;
    if (outSpeed < minKick) {
      const boost = minKick / Math.max(outSpeed, 1);
      ball.vx *= boost;
      ball.vy *= boost;
    }

    // Add tiny non-zero horizontal perturbation if bouncing strictly vertically
    if (Math.abs(ball.vx) < 18) {
      ball.vx += (Math.random() < 0.5 ? -1 : 1) * 42;
    }

    ball.spinVel = clamp((ball.vx * ny - ball.vy * nx) * 0.018, -22, 22);
    clampBallSpeed(ball);
    return Math.max(impactSpeed, Math.abs(vn));
  }

  return 0;
}

// Elastic ball-to-ball collision for physical Multiball / Plasma clone interactions
export function collideBallWithBall(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const minDist = a.radius + b.radius;
  const dSq = dx * dx + dy * dy;
  if (dSq >= minDist * minDist || dSq < 1e-6) return false;

  const d = Math.sqrt(dSq);
  const nx = dx / d;
  const ny = dy / d;
  const overlap = minDist - d;

  const ma = a.mass || 1;
  const mb = b.mass || 1;
  const totalM = ma + mb;

  a.x -= nx * overlap * (mb / totalM);
  a.y -= ny * overlap * (mb / totalM);
  b.x += nx * overlap * (ma / totalM);
  b.y += ny * overlap * (ma / totalM);

  const rvx = b.vx - a.vx;
  const rvy = b.vy - a.vy;
  const vn = rvx * nx + rvy * ny;
  if (vn > 0) return false;

  const rest = 0.92;
  const j = (-(1 + rest) * vn) / (1 / ma + 1 / mb);
  a.vx -= (j / ma) * nx;
  a.vy -= (j / ma) * ny;
  b.vx += (j / mb) * nx;
  b.vy += (j / mb) * ny;
  clampBallSpeed(a);
  clampBallSpeed(b);
  return Math.abs(vn);
}

// Simulate predictive dotted aim trajectory (with 1 + bonus bounces!)
export function computeAimTrajectory(startX, startY, vx, vy, ballDef, bouncers, maxBounces = 1) {
  const sim = {
    x: startX,
    y: startY,
    vx,
    vy,
    radius: TABLE.ballRadius,
    restitution: ballDef.restitution || 0.96,
    spinVel: 0
  };

  const points = [{ x: startX, y: startY }];
  const bouncePoints = [];
  const dt = 0.008;
  const maxSteps = 135 + maxBounces * 48;
  let bounces = 0;

  for (let i = 0; i < maxSteps; i++) {
    sim.vy += TABLE.gravity * (ballDef.gravityScale || 1.0) * dt;
    sim.x += sim.vx * dt;
    sim.y += sim.vy * dt;

    let bouncedThisStep = false;

    // Check bouncers first
    for (let j = 0; j < bouncers.length; j++) {
      const b = bouncers[j];
      if (!b.alive) continue;
      if (collideBallWithBouncer(sim, b) > 0) {
        bouncedThisStep = true;
        bouncePoints.push({ x: sim.x, y: sim.y, type: "bouncer", color: BOUNCER_TYPES[b.type]?.color || "#38bdf8" });
        break;
      }
    }

    // Check walls/arch
    if (!bouncedThisStep && collideBallWithTable(sim, null)) {
      bouncedThisStep = true;
      bouncePoints.push({ x: sim.x, y: sim.y, type: "wall", color: "#94a3b8" });
    }

    if (i % 3 === 0 || bouncedThisStep) {
      points.push({ x: sim.x, y: sim.y });
    }

    if (bouncedThisStep) {
      bounces++;
      if (bounces > maxBounces) break;
    }

    if (sim.y > TABLE.flipperY + 10) break;
  }

  return { points, bouncePoints };
}
