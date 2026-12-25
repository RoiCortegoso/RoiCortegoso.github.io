// NOVA PINBALL 3D — Core Game Engine (Manual 3D Bumper Placement, Rebalanced 100->Millions Progression, Rerolls & Multiball Physics)

import {
  TABLE,
  BALL_MAP,
  BOUNCER_TYPES,
  ROGUELITE_UPGRADES,
  SLINGSHOTS,
  formatScore
} from "./config.js";
import {
  clamp,
  createFlippers,
  updateFlipper,
  collideBallWithFlipper,
  collideBallWithTable,
  collideBallWithSlingshots,
  collideBallWithBouncer,
  collideBallWithBall,
  clampBallSpeed,
  computeAimTrajectory
} from "./physics.js";
import {
  makeBouncer,
  getLevelTargetScore,
  validatePlacement,
  findOpenBouncerSlot,
  createPortal,
  createOrbitalBouncer,
  createBossCore
} from "./levels.js";
import { PinballRenderer3D } from "./renderer3d.js";
import { PinballRenderer } from "./renderer.js";

const UPGRADE_BY_ID = Object.fromEntries(ROGUELITE_UPGRADES.map((u) => [u.id, u]));

export class PinballGame {
  constructor(canvas, saveManager, soundEngine, callbacks) {
    this.canvas = canvas;
    this.save = saveManager;
    this.sound = soundEngine;
    this.callbacks = callbacks || {};

    try {
      this.renderer = new PinballRenderer3D(canvas);
    } catch {
      this.renderer = new PinballRenderer(canvas);
    }

    this.rafId = null;
    this.lastTs = 0;

    this.input = {
      keyLeft: false,
      keyRight: false,
      btnLeft: false,
      btnRight: false,
      touchPointers: new Map()
    };

    this.state = this._createInitialState();
    this._bindEvents();
    this._startLoop();
  }

  _createInitialState() {
    const extraShopBalls = this.save.data.upgrades.extraBalls || 0;
    const maxBalls = 3 + extraShopBalls;
    const odAmp = this.save.data.upgrades.overdriveAmp || 0;
    return {
      phase: "menu", // menu | aiming | playing | draft | placing | gameover
      paused: false,
      time: 0,
      speedMult: 1,
      hitstopTimer: 0,
      draftCooldownTimer: 0,
      shakeIntensity: 0,
      nudgeOffsetX: 0,
      nudgeOffsetY: 0,
      nudgeCooldown: 0,
      scorePop: 0,

      // Run meta
      selectedBallId: this.save.data.selectedBall || "chrome",
      level: 1,
      levelName: "CADETE · SOLO PALAS",
      isBossLevel: false,
      prevTargetScore: 0,
      targetScore: getLevelTargetScore(1),
      totalScore: 0,
      ballsLeft: maxBalls,
      maxBallsPerLevel: maxBalls,
      runCoinsCollected: 0,
      runUpgrades: {},
      rerollsUsed: 0,
      shieldCharges: 0,
      slingshotsInstalled: false,

      // Progression Multipliers (tight early game, Mythic late-game millions!)
      combo: 0,
      maxCombo: 0,
      multiplier: 1.0,
      permanentRunMult: 1.0,
      antimatterFactor: 1.0,
      overdriveCharge: 0,
      overdriveTimer: 0,
      overdriveMaxDuration: 8.5,
      overdriveMultiplier: 2 + odAmp,
      totalRunHits: 0,
      bossesDefeatedInRun: 0,
      lastSingularityMilestone: 0,

      // Entities (Starts completely clean — ONLY the two flippers!)
      balls: [],
      bouncers: [],
      portals: [],
      boss: null,
      flippers: createFlippers(1.0, 1.0),
      slingshotStates: SLINGSHOTS.map(() => ({ flash: 0 })),

      // FX pools
      particles: [],
      shockwaves: [],
      bolts: [],
      floatingTexts: [],

      // Aiming state
      aim: {
        active: false,
        pointerId: null,
        startX: TABLE.launchX,
        startY: TABLE.launchY,
        angle: -Math.PI / 2,
        power: 0.78,
        trajectory: null
      },

      // Interactive Manual 3D Placement state
      placement: {
        active: false,
        queue: [],
        index: 0,
        x: 250,
        y: 180,
        valid: true,
        reason: "",
        radius: 22,
        effectRadius: 0,
        dragging: false,
        pointerId: null,
        movedDist: 0,
        downX: 0,
        downY: 0
      }
    };
  }

  _bindEvents() {
    window.addEventListener("resize", () => this.renderer.resize());

    window.addEventListener("keydown", (e) => {
      if (this.state.phase === "menu" || this.state.phase === "draft" || this.state.phase === "gameover") return;
      if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;

      const code = e.code;

      // Keyboard confirm / auto-place during Placement Mode
      if (this.state.phase === "placing") {
        if (code === "Enter" || code === "Space") {
          e.preventDefault();
          this.confirmCurrentPlacement();
        } else if (code === "KeyR") {
          e.preventDefault();
          this.autoPlaceRemaining();
        }
        return;
      }

      if (code === "ArrowLeft" || code === "KeyA" || code === "KeyZ") {
        e.preventDefault();
        this.sound.unlock();
        if (!this.input.keyLeft) {
          this.input.keyLeft = true;
          this._syncFlippers(true, false);
        }
      } else if (code === "ArrowRight" || code === "KeyD" || code === "Slash") {
        e.preventDefault();
        this.sound.unlock();
        if (!this.input.keyRight) {
          this.input.keyRight = true;
          this._syncFlippers(false, true);
        }
      } else if (code === "Space" || code === "ArrowUp" || code === "KeyW") {
        e.preventDefault();
        this.sound.unlock();
        if (this.state.phase === "aiming" && !this.state.paused) {
          this.quickLaunch();
        } else if (this.state.phase === "playing" && !this.state.paused) {
          this.triggerNudge();
        }
      }
    });

    window.addEventListener("keyup", (e) => {
      const code = e.code;
      if (code === "ArrowLeft" || code === "KeyA" || code === "KeyZ") {
        this.input.keyLeft = false;
        this._syncFlippers(false, false);
      } else if (code === "ArrowRight" || code === "KeyD" || code === "Slash") {
        this.input.keyRight = false;
        this._syncFlippers(false, false);
      }
    });

    this.canvas.addEventListener("pointerdown", (e) => {
      if (this.state.paused) return;
      this.sound.unlock();
      e.preventDefault();

      const pt = this.renderer.clientToTable(e.clientX, e.clientY);

      if (this.state.phase === "placing") {
        const pl = this.state.placement;
        const isTouch = e.pointerType === "touch";
        const targetY = isTouch ? pt.y - 34 : pt.y;
        this._updatePlacementPreview(pt.x, targetY);

        if (!isTouch) {
          // Desktop mouse: click immediately bolts down if valid!
          if (pl.valid) {
            this.confirmCurrentPlacement();
          } else {
            this.sound.playDrain();
            this._addShake(3);
          }
        } else {
          // Mobile touch: drag to aim precisely, or tap cleanly to place!
          this.canvas.setPointerCapture(e.pointerId);
          pl.dragging = true;
          pl.pointerId = e.pointerId;
          pl.movedDist = 0;
          pl.downX = e.clientX;
          pl.downY = e.clientY;
        }
        return;
      }

      if (this.state.phase === "aiming") {
        this.canvas.setPointerCapture(e.pointerId);
        this.state.aim.active = true;
        this.state.aim.pointerId = e.pointerId;
        this.state.aim.startX = pt.x;
        this.state.aim.startY = pt.y;
        this._updateAimFromPoint(pt.x, pt.y, true);
      } else if (this.state.phase === "playing") {
        const side = pt.x < TABLE.width * 0.5 ? "left" : "right";
        this.input.touchPointers.set(e.pointerId, side);
        this._syncFlippers(side === "left", side === "right");
      }
    });

    this.canvas.addEventListener("pointermove", (e) => {
      if (this.state.paused) return;

      if (this.state.phase === "placing") {
        const pl = this.state.placement;
        const isTouch = e.pointerType === "touch";
        if (isTouch && (!pl.dragging || pl.pointerId !== e.pointerId)) return;
        e.preventDefault();
        const pt = this.renderer.clientToTable(e.clientX, e.clientY);
        if (isTouch) {
          pl.movedDist = Math.max(pl.movedDist, Math.hypot(e.clientX - pl.downX, e.clientY - pl.downY));
        }
        this._updatePlacementPreview(pt.x, isTouch ? pt.y - 34 : pt.y);
        return;
      }

      if (this.state.phase === "aiming" && this.state.aim.active && this.state.aim.pointerId === e.pointerId) {
        e.preventDefault();
        const pt = this.renderer.clientToTable(e.clientX, e.clientY);
        this._updateAimFromPoint(pt.x, pt.y, false);
      }
    });

    const releasePointer = (e) => {
      if (this.state.phase === "placing") {
        const pl = this.state.placement;
        if (pl.dragging && pl.pointerId === e.pointerId) {
          pl.dragging = false;
          pl.pointerId = null;
          // Quick tap on mobile places immediately if valid; drag leaves preview ready for confirm button!
          if (pl.movedDist < 12 && pl.valid) {
            this.confirmCurrentPlacement();
          }
        }
        return;
      }

      if (this.state.aim.active && this.state.aim.pointerId === e.pointerId) {
        this.state.aim.active = false;
        this.state.aim.pointerId = null;
        if (this.state.phase === "aiming" && !this.state.paused) {
          this._launchWithAim(this.state.aim.angle, this.state.aim.power);
        }
      }
      if (this.input.touchPointers.has(e.pointerId)) {
        this.input.touchPointers.delete(e.pointerId);
        this._syncFlippers(false, false);
      }
    };

    this.canvas.addEventListener("pointerup", releasePointer);
    this.canvas.addEventListener("pointercancel", releasePointer);
  }

  // ==================== INTERACTIVE MANUAL 3D PLACEMENT ====================

  _beginPlacementQueue(queue) {
    const s = this.state;
    s.phase = "placing";
    s.placement.active = true;
    s.placement.queue = queue;
    s.placement.index = 0;
    s.placement.dragging = false;
    s.placement.pointerId = null;
    this._primeCurrentPlacementItem();
    this._emitPlacementChange();
    this._emitHudUpdate();
  }

  _primeCurrentPlacementItem() {
    const s = this.state;
    const pl = s.placement;
    const item = pl.queue[pl.index];
    if (!item) return;

    const def = item.kind === "bouncer" ? BOUNCER_TYPES[item.type] || BOUNCER_TYPES.standard : null;
    pl.radius = item.kind === "portal" ? 21 : def.radius;
    pl.effectRadius =
      item.kind === "bouncer" && item.type === "tesla"
        ? def.chainRange
        : item.kind === "bouncer" && item.type === "bomb"
        ? def.explosionRadius
        : 0;

    // Suggest a clean open starting point so ghost starts green right away
    const suggested = findOpenBouncerSlot(s.bouncers, s.portals, s.balls, pl.radius);
    this._updatePlacementPreview(suggested.x, suggested.y);
  }

  _updatePlacementPreview(rawX, rawY) {
    const pl = this.state.placement;
    const check = validatePlacement(rawX, rawY, pl.radius, this.state);
    pl.x = check.x;
    pl.y = check.y;
    pl.valid = check.valid;
    pl.reason = check.reason;
    this._emitPlacementChange();
  }

  confirmCurrentPlacement() {
    const s = this.state;
    if (s.phase !== "placing" || !s.placement.active) return false;
    const pl = s.placement;
    const item = pl.queue[pl.index];
    if (!item) return false;

    const check = validatePlacement(pl.x, pl.y, pl.radius, s);
    if (!check.valid) {
      this.sound.playDrain();
      this._addShake(3);
      return false;
    }

    this._installItemAt(item, check.x, check.y);
    pl.index++;

    if (pl.index < pl.queue.length) {
      this._primeCurrentPlacementItem();
      this._emitPlacementChange();
      return true;
    }

    // Queue complete -> finish level advance & unfreeze mid-flight balls!
    pl.active = false;
    pl.queue = [];
    this._emitPlacementChange();
    this._finishLevelAdvance();
    return true;
  }

  autoPlaceRemaining() {
    const s = this.state;
    if (s.phase !== "placing" || !s.placement.active) return;
    const pl = s.placement;

    while (pl.index < pl.queue.length) {
      const item = pl.queue[pl.index];
      const rad = item.kind === "portal" ? 21 : (BOUNCER_TYPES[item.type]?.radius || 22);
      const slot = findOpenBouncerSlot(s.bouncers, s.portals, s.balls, rad);
      this._installItemAt(item, slot.x, slot.y);
      pl.index++;
    }

    pl.active = false;
    pl.queue = [];
    this._emitPlacementChange();
    this._finishLevelAdvance();
  }

  _installItemAt(item, x, y) {
    const s = this.state;
    if (item.kind === "portal") {
      const p = createPortal(item.portalId, item.pairId, x, y, item.color, item.phase || 0);
      s.portals.push(p);
      this.sound.playPortal();
      this._spawnShockwave(x, y, 6, 68, p.color, 4);
      this._spawnParticles(x, y, p.color, 16, 200);
      this._addFloatingText(x, y - 26, item.label || "PORTAL!", p.color, 14);
    } else {
      const b = makeBouncer(item.type, x, y);
      s.bouncers.push(b);
      const def = BOUNCER_TYPES[item.type] || BOUNCER_TYPES.standard;
      this.sound.playFlipper(true);
      this.sound.playBouncerHit(Math.max(4, s.level * 2), item.type, false);
      this._spawnShockwave(b.x, b.y, 6, 72, def.color, 4);
      this._spawnParticles(b.x, b.y, def.color, 20, 220);
      this._addFloatingText(b.x, b.y - 28, `+${def.name.toUpperCase()}!`, def.color, 14);

      // Gently nudge any frozen live ball clear of newly installed bumper so zero overlap occurs
      for (const ball of s.balls) {
        const dx = ball.x - b.x;
        const dy = ball.y - b.y;
        const minDist = b.radius + ball.radius + 5;
        const d = Math.hypot(dx, dy);
        if (d < minDist) {
          const nx = d > 0.01 ? dx / d : 0;
          const ny = d > 0.01 ? dy / d : -1;
          ball.x = b.x + nx * minDist;
          ball.y = b.y + ny * minDist;
        }
      }
    }
  }

  _emitPlacementChange() {
    if (this.callbacks.onPlacementChange) {
      this.callbacks.onPlacementChange(this.state.placement);
    }
  }

  // ==================== FLIPPERS & LAUNCH ====================

  setFlipperButton(side, pressed) {
    this.sound.unlock();
    if (side === "left") {
      const was = this.input.btnLeft;
      this.input.btnLeft = pressed;
      this._syncFlippers(pressed && !was, false);
    } else {
      const was = this.input.btnRight;
      this.input.btnRight = pressed;
      this._syncFlippers(false, pressed && !was);
    }
  }

  _syncFlippers(playLeft, playRight) {
    let ptrLeft = false;
    let ptrRight = false;
    for (const side of this.input.touchPointers.values()) {
      if (side === "left") ptrLeft = true;
      if (side === "right") ptrRight = true;
    }

    const leftNow = this.input.keyLeft || this.input.btnLeft || ptrLeft;
    const rightNow = this.input.keyRight || this.input.btnRight || ptrRight;

    const prevL = this.state.flippers.left.pressed;
    const prevR = this.state.flippers.right.pressed;
    this.state.flippers.left.pressed = leftNow;
    this.state.flippers.right.pressed = rightNow;

    if (this.callbacks.onFlipperVisualState && (leftNow !== prevL || rightNow !== prevR)) {
      this.callbacks.onFlipperVisualState(leftNow, rightNow);
    }

    if (this.state.phase === "playing" && !this.state.paused) {
      if ((leftNow && !prevL) || playLeft) this.sound.playFlipper(true);
      else if (!leftNow && prevL) this.sound.playFlipper(false);
      if ((rightNow && !prevR) || playRight) this.sound.playFlipper(true);
      else if (!rightNow && prevR) this.sound.playFlipper(false);
    }
  }

  _getAimMaxBounces() {
    const ballDef = BALL_MAP[this.state.selectedBallId] || BALL_MAP.chrome;
    const shopBounces = this.save.data.upgrades.aimBounces || 0;
    return 1 + shopBounces + (ballDef.extraAimBounce || 0);
  }

  _updateAimFromPoint(curX, curY, isInitial) {
    let dx = this.state.aim.startX - curX;
    let dy = this.state.aim.startY - curY;
    let dist = Math.hypot(dx, dy);

    if (isInitial || dist < 12) {
      const defaultAngle = -Math.PI / 2 + (curX - TABLE.launchX) * 0.0022;
      this.state.aim.angle = clamp(defaultAngle, -Math.PI + 0.25, -0.25);
      this.state.aim.power = 0.78;
    } else {
      if (dy > 26) {
        dx = curX - this.state.aim.startX;
        dy = curY - this.state.aim.startY;
      }
      let angle = Math.atan2(dy, dx);
      if (angle > 0) {
        angle = angle < Math.PI / 2 ? -0.25 : -Math.PI + 0.25;
      }
      this.state.aim.angle = clamp(angle, -Math.PI + 0.24, -0.24);
      this.state.aim.power = clamp((dist - 10) / 140, 0.35, 1.0);
    }

    const speed = TABLE.minLaunchSpeed + (TABLE.maxLaunchSpeed - TABLE.minLaunchSpeed) * this.state.aim.power;
    const vx = Math.cos(this.state.aim.angle) * speed;
    const vy = Math.sin(this.state.aim.angle) * speed;
    const ballDef = BALL_MAP[this.state.selectedBallId] || BALL_MAP.chrome;
    this.state.aim.trajectory = computeAimTrajectory(
      TABLE.launchX,
      TABLE.launchY,
      vx,
      vy,
      ballDef,
      this.state.bouncers,
      this._getAimMaxBounces()
    );
  }

  quickLaunch() {
    if (this.state.phase !== "aiming" || this.state.paused) return;
    const side = Math.random() < 0.5 ? -1 : 1;
    const bankOffset = side * (0.28 + Math.random() * 0.18);
    this._launchWithAim(-Math.PI / 2 + bankOffset, 0.86);
  }

  _launchWithAim(angle, power) {
    if (this.state.ballsLeft <= 0) return;
    this.state.ballsLeft--;
    this.state.phase = "playing";
    this.state.aim.active = false;
    this.state.aim.trajectory = null;

    this.state.combo = 0;
    this.state.multiplier = this._getBaseMultiplier();
    this.state.lastSingularityMilestone = 0;

    const speed = TABLE.minLaunchSpeed + (TABLE.maxLaunchSpeed - TABLE.minLaunchSpeed) * power;
    const hasDoubleLaunch = (this.state.runUpgrades.double_launch || 0) > 0;

    if (hasDoubleLaunch) {
      this._spawnBall(TABLE.launchX - 8, TABLE.launchY, Math.cos(angle - 0.11) * speed, Math.sin(angle - 0.11) * speed, false);
      this._spawnBall(TABLE.launchX + 8, TABLE.launchY, Math.cos(angle + 0.11) * speed, Math.sin(angle + 0.11) * speed, false);
      this._addFloatingText(TABLE.launchX, TABLE.launchY - 28, "DOBLE TIRO!", "#fbbf24", 16);
    } else {
      this._spawnBall(TABLE.launchX, TABLE.launchY, Math.cos(angle) * speed, Math.sin(angle) * speed, false);
    }

    this.sound.playLaunch(power);
    this._spawnParticles(TABLE.launchX, TABLE.launchY, "#38bdf8", 14, 240);
    this._emitHudUpdate();
  }

  _spawnBall(x, y, vx, vy, isMini = false, life = Infinity) {
    const def = BALL_MAP[this.state.selectedBallId] || BALL_MAP.chrome;
    const ball = {
      x,
      y,
      vx,
      vy,
      radius: isMini ? TABLE.miniBallRadius : TABLE.ballRadius,
      typeId: def.id,
      mass: isMini ? def.mass * 0.72 : def.mass,
      gravityScale: def.gravityScale,
      restitution: def.restitution,
      isMini,
      life,
      maxLife: life,
      spin: 0,
      spinVel: (Math.random() - 0.5) * 6,
      hitCount: 0,
      novaCharge: 0,
      portalCooldown: 0,
      flipperScoreCooldown: 0,
      trail: [],
      stuckTimer: 0,
      lastCheckX: x,
      lastCheckY: y
    };
    this.state.balls.push(ball);
    return ball;
  }

  startNewRun(ballId) {
    this.sound.unlock();
    const chosen = ballId && BALL_MAP[ballId] ? ballId : this.save.data.selectedBall || "chrome";
    this.save.data.selectedBall = chosen;
    this.save.save();

    const s = this._createInitialState();
    s.selectedBallId = chosen;
    s.phase = "aiming";
    s.multiplier = this._getBaseMultiplier();
    this.state = s;
    this._rebuildFlippers();
    this._emitPlacementChange();
    this._emitHudUpdate();
  }

  returnToMenu() {
    this.state.phase = "menu";
    this.state.paused = false;
    this.state.balls = [];
    this.state.placement.active = false;
    this._emitPlacementChange();
    this._emitHudUpdate();
  }

  setPaused(paused) {
    this.state.paused = Boolean(paused);
    this._emitHudUpdate();
  }

  toggleSpeed() {
    this.state.speedMult = this.state.speedMult === 1 ? 2 : 1;
    this.sound.playUiClick();
    this._emitHudUpdate();
    return this.state.speedMult;
  }

  triggerNudge() {
    if (this.state.phase !== "playing" || this.state.paused) return false;
    if (this.state.nudgeCooldown > 0) return false;

    this.state.nudgeCooldown = 2.8;
    const dirX = (Math.random() < 0.5 ? -1 : 1) * 105;
    this.state.nudgeOffsetX = dirX > 0 ? 7 : -7;
    this.state.nudgeOffsetY = -8;
    this.state.shakeIntensity = Math.max(this.state.shakeIntensity, 6.5);

    for (const ball of this.state.balls) {
      ball.vx += dirX;
      ball.vy -= 210;
      clampBallSpeed(ball);
    }

    this.sound.playFlipper(true);
    this._addFloatingText(250, 560, "NUDGE!", "#38bdf8", 16);
    this._emitHudUpdate();
    return true;
  }

  _rebuildFlippers() {
    const shopLv = this.save.data.upgrades.flipperPower || 0;
    const runLv = this.state.runUpgrades.boost_flippers || 0;
    const lengthMult = 1 + shopLv * 0.07 + runLv * 0.14;
    const powerMult = 1 + shopLv * 0.08 + runLv * 0.14;
    const prevL = this.state.flippers.left.pressed;
    const prevR = this.state.flippers.right.pressed;
    this.state.flippers = createFlippers(lengthMult, powerMult);
    this.state.flippers.left.pressed = prevL;
    this.state.flippers.right.pressed = prevR;
  }

  _getBaseMultiplier() {
    const shopScoreLv = this.save.data.upgrades.scoreMult || 0;
    const shopExp = Math.pow(1.42, shopScoreLv);
    const runPerm = this.state ? this.state.permanentRunMult || 1.0 : 1.0;
    return Number((shopExp * runPerm).toFixed(2));
  }

  _getMultGrowthFactor() {
    const lv = this.save.data.upgrades.multGrowth || 0;
    return 1 + lv * 0.35;
  }

  // ==================== DRAFT & REROLLS ====================

  getRerollCost() {
    if (this.state.rerollsUsed === 0) return 0; // First reroll each run is FREE!
    return 12 + (this.state.rerollsUsed - 1) * 12;
  }

  rerollDraft() {
    if (this.state.phase !== "draft") return null;
    const cost = this.getRerollCost();
    const available = this.save.data.coins + this.state.runCoinsCollected;
    if (available < cost) return null;

    if (cost > 0) {
      if (this.state.runCoinsCollected >= cost) {
        this.state.runCoinsCollected -= cost;
      } else {
        const rem = cost - this.state.runCoinsCollected;
        this.state.runCoinsCollected = 0;
        this.save.data.coins = Math.max(0, this.save.data.coins - rem);
        this.save.save();
      }
    }

    this.state.rerollsUsed += 1;
    this.sound.playUiClick();
    const choices = this.generateDraftChoices();
    this._emitHudUpdate();
    return choices;
  }

  // Balanced Meta-Gated Draft Generator:
  // Run 1 Lv 1-4 -> Strictly Común & Rara (hard 100 pts!). Mythics require Protocolo Mítico (or Lv 9+ extreme skill)!
  generateDraftChoices() {
    const s = this.state;
    const luckLv = this.save.data.upgrades.draftLuck || 0;
    const techUnlocks = this.save.data.techUnlocks || {};
    const hasMythic = Boolean(techUnlocks.unlockMythic);

    const mythicEligibleLevel = hasMythic ? 4 : 9;
    const mythicChance =
      s.level >= mythicEligibleLevel
        ? Math.min(0.26, (hasMythic ? 0.08 : 0.03) + luckLv * 0.035 + Math.max(0, s.level - mythicEligibleLevel) * 0.015)
        : 0;
    const epicChance = s.level >= 4 || luckLv >= 2 ? Math.min(0.32, 0.07 + luckLv * 0.04 + Math.max(0, s.level - 4) * 0.02) : 0;
    const rareChance = s.level >= 2 || luckLv >= 1 ? Math.min(0.42, 0.24 + luckLv * 0.04) : 0.15;

    const liveBumpers = s.bouncers.filter((b) => b.alive && b.type !== "boss");
    const boardFull = liveBumpers.length >= TABLE.maxBoardBouncers;

    const eligible = ROGUELITE_UPGRADES.filter((u) => {
      if (!u.stackable && (s.runUpgrades[u.id] || 0) > 0) return false;
      if (u.installs && boardFull) return false;
      if (u.specialInstall === "slingshots" && s.slingshotsInstalled) return false;
      if (u.specialInstall === "portals" && s.portals.length > 0) return false;
      if (u.specialInstall === "orbital" && boardFull) return false;
      if (u.requiresBumpers && liveBumpers.length < u.requiresBumpers) return false;
      if (u.requiresBumperType && !liveBumpers.some((b) => b.type === u.requiresBumperType)) return false;
      if (u.requiresSlingshots && !s.slingshotsInstalled) return false;

      if (u.requiresMythicProtocol) {
        if (!hasMythic && s.level < 9) return false;
        if (hasMythic && s.level < 4) return false;
      } else if (u.minLevel && s.level < u.minLevel) {
        if (!u.techKey || !techUnlocks[u.techKey]) return false;
      }
      return true;
    });

    const chosen = [];
    const usedIds = new Set();
    const guaranteedInstallers = liveBumpers.length === 0 ? 3 : liveBumpers.length < 4 ? 2 : 1;

    for (let i = 0; i < 3; i++) {
      const mustBeBumper = i < guaranteedInstallers && !boardFull;
      const roll = Math.random();
      const targetRarity =
        roll < mythicChance
          ? "mythic"
          : roll < mythicChance + epicChance
          ? "epic"
          : roll < mythicChance + epicChance + rareChance
          ? "rare"
          : "common";

      let pool = eligible.filter(
        (u) =>
          !usedIds.has(u.id) &&
          (!mustBeBumper || u.category === "bumper") &&
          u.rarity === targetRarity
      );
      if (pool.length === 0 && mustBeBumper) {
        pool = eligible.filter((u) => !usedIds.has(u.id) && u.category === "bumper");
      }
      if (pool.length === 0) {
        pool = eligible.filter((u) => !usedIds.has(u.id));
      }
      if (pool.length === 0) break;

      const pick = pool[Math.floor(Math.random() * pool.length)];
      usedIds.add(pick.id);
      chosen.push(pick);
    }

    return chosen;
  }

  applyDraftUpgrade(upgradeId) {
    const s = this.state;
    const upg = UPGRADE_BY_ID[upgradeId];

    s.runUpgrades[upgradeId] = (s.runUpgrades[upgradeId] || 0) + 1;

    if (upg) {
      // 1. Manual 3D Placement for Bumpers!
      if (Array.isArray(upg.installs) && upg.installs.length > 0) {
        const queue = upg.installs.map((bType) => ({
          kind: "bouncer",
          type: bType,
          label: (BOUNCER_TYPES[bType]?.name || "Bumper").toUpperCase()
        }));
        this._beginPlacementQueue(queue);
        return;
      }

      // 2. Manual 3D Placement for Quantum Portals (Portal A + Portal B)!
      if (upg.specialInstall === "portals") {
        const queue = [
          { kind: "portal", portalId: "pA", pairId: "pB", color: "#38bdf8", phase: 0, label: "PORTAL A (ENTRADA)" },
          { kind: "portal", portalId: "pB", pairId: "pA", color: "#e879f9", phase: Math.PI, label: "PORTAL B (SALIDA)" }
        ];
        this._beginPlacementQueue(queue);
        return;
      }

      // 3. Fixed-geometry or immediate upgrades
      if (upg.specialInstall === "slingshots") {
        s.slingshotsInstalled = true;
        for (const sl of SLINGSHOTS) {
          const cx = (sl.points[0].x + sl.points[1].x) * 0.5;
          const cy = (sl.points[0].y + sl.points[1].y) * 0.5;
          this._spawnShockwave(cx, cy, 8, 72, "#f59e0b", 4);
          this._spawnParticles(cx, cy, "#f59e0b", 16, 200);
        }
        this._addFloatingText(250, 560, "SLINGSHOTS MONTADOS!", "#fbbf24", 16);
      } else if (upg.specialInstall === "orbital") {
        const orb = createOrbitalBouncer(s.bouncers.length);
        s.bouncers.push(orb);
        this._spawnShockwave(orb.x, orb.y, 8, 74, "#10b981", 4);
        this._addFloatingText(orb.x, orb.y - 26, "+SATÉLITE!", "#10b981", 15);
      }

      if (upgradeId === "boost_flippers") {
        this._rebuildFlippers();
      } else if (upgradeId === "global_mult_boost") {
        s.permanentRunMult = Number((s.permanentRunMult * 1.35).toFixed(3));
        s.multiplier = Number((s.multiplier * 1.35).toFixed(2));
        this._addFloatingText(250, 250, "MULT GLOBAL ×1.35!", "#c084fc", 18);
      } else if (upgradeId === "fast_overdrive") {
        s.overdriveMaxDuration = 8.5 + (s.runUpgrades.fast_overdrive || 0) * 2.5;
      } else if (upgradeId === "extra_ball_run") {
        s.maxBallsPerLevel = 3 + (this.save.data.upgrades.extraBalls || 0) + (s.runUpgrades.extra_ball_run || 0);
      } else if (upgradeId === "bottom_shield") {
        s.shieldCharges = Math.max(s.shieldCharges + 1, s.runUpgrades.bottom_shield || 1);
      }
    }

    this._finishLevelAdvance();
  }

  _finishLevelAdvance() {
    const s = this.state;
    s.level += 1;
    s.prevTargetScore = s.targetScore;
    s.targetScore = getLevelTargetScore(s.level);
    s.ballsLeft = s.maxBallsPerLevel; // Refill balls to full every level!
    s.shieldCharges = Math.max(s.shieldCharges, s.runUpgrades.bottom_shield || 0);
    s.draftCooldownTimer = 0.55; // Prevent jarring instant back-to-back drafts!

    s.isBossLevel = s.level % 5 === 0;
    if (s.isBossLevel) {
      const boss = createBossCore(s.level);
      s.bouncers.push(boss);
      s.boss = boss;
      s.levelName = `JEFE · NÚCLEO MK-${Math.floor(s.level / 5)}`;
      this._spawnShockwave(boss.x, boss.y, 14, 120, "#f43f5e", 6);
      this._addFloatingText(boss.x, boss.y - 46, "¡NÚCLEO JEFE!", "#f43f5e", 19);
    } else {
      s.boss = null;
      s.levelName = `SECTOR ${s.level} · CUSTOM`;
    }

    this.sound.playLevelUp();
    this._addFloatingText(250, 236, `BOLAS RECARGADAS (${s.ballsLeft})`, "#38bdf8", 15);

    // Resume directly mid-flight without resetting the live ball!
    s.phase = s.balls.length > 0 ? "playing" : "aiming";
    s.hitstopTimer = 0.1;
    this._emitHudUpdate();
  }

  // ==================== SIMULATION LOOP ====================

  _startLoop() {
    const tick = (ts) => {
      if (!this.lastTs) this.lastTs = ts;
      const rawDt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
      this.lastTs = ts;

      if (!this.state.paused) {
        this._update(rawDt);
      }

      this.renderer.render(this.state);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  _update(dt) {
    const s = this.state;
    s.time += dt;

    s.shakeIntensity = Math.max(0, s.shakeIntensity - dt * 28);
    s.nudgeOffsetX *= Math.pow(0.001, dt);
    s.nudgeOffsetY *= Math.pow(0.001, dt);
    s.scorePop = Math.max(0, s.scorePop - dt * 5.2);
    if (s.nudgeCooldown > 0) s.nudgeCooldown = Math.max(0, s.nudgeCooldown - dt);
    if (s.draftCooldownTimer > 0) s.draftCooldownTimer = Math.max(0, s.draftCooldownTimer - dt);

    if (s.hitstopTimer > 0) {
      s.hitstopTimer = Math.max(0, s.hitstopTimer - dt);
      return;
    }

    this._updateEffects(dt);
    this._updateBouncersVisuals(dt);

    for (const sl of s.slingshotStates) {
      if (sl.flash > 0) sl.flash = Math.max(0, sl.flash - dt * 6);
    }

    // Balls stay cleanly frozen mid-flight while drafting OR manually placing bumpers!
    if (s.phase === "draft" || s.phase === "placing" || s.phase === "gameover" || s.phase === "menu") {
      return;
    }

    if (s.phase !== "playing") {
      updateFlipper(s.flippers.left, dt);
      updateFlipper(s.flippers.right, dt);
      return;
    }

    const simLoops = s.speedMult;
    for (let loop = 0; loop < simLoops; loop++) {
      this._stepSimulation(dt);
      if (s.phase !== "playing") break;
    }

    this._emitHudUpdate();
  }

  _stepSimulation(dt) {
    const s = this.state;

    if (s.overdriveTimer > 0) {
      s.overdriveTimer = Math.max(0, s.overdriveTimer - dt);
      s.overdriveCharge = (s.overdriveTimer / s.overdriveMaxDuration) * 100;
    }

    // Subtle escalating gravity & table tempo on deeper sectors so runs stay tense and skillful!
    const levelGravityScale = 1 + Math.min(0.42, Math.max(0, s.level - 2) * 0.032);

    const substeps = TABLE.substeps;
    const subDt = dt / substeps;

    for (let step = 0; step < substeps; step++) {
      updateFlipper(s.flippers.left, subDt);
      updateFlipper(s.flippers.right, subDt);

      // 1. Ball-to-Ball physical collisions in Multiball!
      if (s.balls.length > 1) {
        for (let i = 0; i < s.balls.length; i++) {
          for (let j = i + 1; j < s.balls.length; j++) {
            const impact = collideBallWithBall(s.balls[i], s.balls[j]);
            if (impact && impact > 140) {
              this.sound.playWallHit(impact * 0.8);
              this._spawnParticles(
                (s.balls[i].x + s.balls[j].x) * 0.5,
                (s.balls[i].y + s.balls[j].y) * 0.5,
                "#e0f2fe",
                4,
                140
              );
            }
          }
        }
      }

      for (let bi = s.balls.length - 1; bi >= 0; bi--) {
        const ball = s.balls[bi];
        if (ball.flipperScoreCooldown > 0) {
          ball.flipperScoreCooldown = Math.max(0, ball.flipperScoreCooldown - subDt);
        }

        const preVy = ball.vy;
        ball.vy += TABLE.gravity * ball.gravityScale * levelGravityScale * subDt;
        ball.x += ball.vx * subDt;
        ball.y += ball.vy * subDt;
        ball.spin += ball.spinVel * subDt;

        collideBallWithTable(ball, (bObj, speed, wallType) => {
          this.sound.playWallHit(speed);
          if ((s.runUpgrades.wall_combo || 0) > 0 && wallType !== "guide" && speed > 150) {
            const stacks = s.runUpgrades.wall_combo;
            this._incrementCombo(1);
            this._awardPoints(1 * stacks, bObj.x, bObj.y, "#38bdf8", false);
            this._spawnParticles(bObj.x, bObj.y, "#38bdf8", 5, 120);
          }
        });

        if (s.slingshotsInstalled) {
          collideBallWithSlingshots(ball, s.slingshotStates, (bObj, sling, cx, cy) => {
            const turboSling = s.runUpgrades.turbo_slings || 0;
            const comboAdd = turboSling > 0 ? 2 : 1;
            const basePts = turboSling > 0 ? 8 : 3;
            this._incrementCombo(comboAdd);
            this._awardPoints(basePts, cx, cy, "#fbbf24", turboSling > 0);
            if (turboSling > 0) this._addOverdrive(15);
            this.sound.playBouncerHit(s.combo, "turbo", s.overdriveTimer > 0);
            this._spawnParticles(cx, cy, "#fbbf24", 12, 240);
            this._addShake(3.2);
          });
        }

        // Flippers: Anti-cheese scoring — requires active strike OR clean bounce (preVy > 110) with 0.28s cooldown!
        const leftHit = collideBallWithFlipper(ball, s.flippers.left);
        const rightHit = collideBallWithFlipper(ball, s.flippers.right);
        if (leftHit || rightHit) {
          const isStrike = leftHit === "strike" || rightHit === "strike";
          const cleanBounce = preVy > 110;
          if ((isStrike || cleanBounce) && ball.flipperScoreCooldown <= 0) {
            ball.flipperScoreCooldown = 0.28;
            const shopFlipPts = this.save.data.upgrades.flipperPower || 0;
            const runFlipPts = (s.runUpgrades.boost_flippers || 0) * 2;
            const basePts = 1 + shopFlipPts + runFlipPts;
            this._incrementCombo(1);
            this._addOverdrive(2.6 * (1 + (s.runUpgrades.fast_overdrive || 0) * 0.4));
            this._awardPoints(basePts, ball.x, ball.y - 18, "#7dd3fc", false);
            this.sound.playBouncerHit(s.combo, "standard", s.overdriveTimer > 0);
            this._spawnParticles(ball.x, ball.y + ball.radius, "#7dd3fc", isStrike ? 10 : 5, isStrike ? 200 : 120);
            if (isStrike) this._addShake(2.4);
          } else if (isStrike) {
            this.sound.playWallHit(620);
          }
        }

        for (let j = 0; j < s.bouncers.length; j++) {
          const bouncer = s.bouncers[j];
          if (!bouncer.alive || bouncer.cooldown > 0) continue;
          const hitSpeed = collideBallWithBouncer(ball, bouncer);
          if (hitSpeed > 0) {
            this._onBouncerHit(ball, bouncer, hitSpeed, false);
          }
        }

        if (ball.portalCooldown <= 0 && s.portals.length >= 2) {
          for (const p of s.portals) {
            const dx = ball.x - p.x;
            const dy = ball.y - p.y;
            if (dx * dx + dy * dy < (p.radius + ball.radius * 0.5) ** 2) {
              const exit = s.portals.find((other) => other.id === p.pairId);
              if (exit) {
                this._teleportBall(ball, p, exit);
                break;
              }
            }
          }
        }

        if (s.shieldCharges > 0 && ball.y + ball.radius >= 778 && ball.vy > 0 && ball.x > 148 && ball.x < 352) {
          s.shieldCharges--;
          ball.y = 768;
          ball.vy = -Math.max(760, Math.abs(ball.vy) * 1.15);
          ball.vx += (Math.random() - 0.5) * 180;
          this.sound.playShieldSave();
          this._spawnShockwave(ball.x, 782, 12, 120, "#38bdf8", 4);
          this._spawnParticles(ball.x, 782, "#38bdf8", 18, 280);
          this._addFloatingText(ball.x, 750, "ESCUDO SALVADO!", "#38bdf8", 17);
          this._addShake(5);
        }
      }

      if (this._checkLevelUp()) return;
    }

    for (let i = s.balls.length - 1; i >= 0; i--) {
      const ball = s.balls[i];
      if (ball.portalCooldown > 0) ball.portalCooldown = Math.max(0, ball.portalCooldown - dt);

      ball.trail.push({ x: ball.x, y: ball.y });
      const maxTrail = ball.isMini ? 9 : 14;
      if (ball.trail.length > maxTrail) ball.trail.shift();

      if (ball.isMini) {
        ball.life -= dt;
        if (ball.life <= 0) {
          this._spawnParticles(ball.x, ball.y, "#c084fc", 10, 150);
          s.balls.splice(i, 1);
          continue;
        }
      }

      // Anti-stuck / anti-infinite horizontal bounce guard
      const movedY = Math.abs(ball.y - ball.lastCheckY);
      const lowVertical = Math.abs(ball.vy) < 75 && ball.y < 640;
      if (movedY < 20 || lowVertical) {
        ball.stuckTimer += dt;
        if (ball.stuckTimer >= 2.2) {
          ball.stuckTimer = 0;
          ball.vx += (ball.x < 250 ? 1 : -1) * 195;
          ball.vy += 260;
          clampBallSpeed(ball);
          this._addFloatingText(ball.x, ball.y - 16, "IMPULSO!", "#94a3b8", 12);
        }
      } else {
        ball.stuckTimer = 0;
        ball.lastCheckX = ball.x;
        ball.lastCheckY = ball.y;
      }

      if (ball.y > TABLE.drainY) {
        s.balls.splice(i, 1);
        if (!ball.isMini) {
          this.sound.playDrain();
        }
      }
    }

    if (s.balls.length === 0 && s.phase === "playing") {
      if (s.ballsLeft > 0) {
        s.phase = "aiming";
        s.combo = 0;
        s.multiplier = this._getBaseMultiplier();
      } else {
        this._endRun();
      }
    }
  }

  _teleportBall(ball, entry, exit) {
    const speed = Math.max(440, Math.hypot(ball.vx, ball.vy));
    let angle = Math.atan2(ball.vy, ball.vx);
    if (exit.x < 140 && Math.cos(angle) < -0.3) angle = Math.PI - angle;
    if (exit.x > 360 && Math.cos(angle) > 0.3) angle = Math.PI - angle;

    ball.x = exit.x + Math.cos(angle) * (exit.radius + ball.radius + 4);
    ball.y = exit.y + Math.sin(angle) * (exit.radius + ball.radius + 4);
    ball.vx = Math.cos(angle) * speed;
    ball.vy = Math.sin(angle) * speed;
    ball.portalCooldown = 0.45;
    ball.trail = [];

    const portalPts = this.save.data.techUnlocks?.unlockPortals ? 20 : 10;
    this._incrementCombo(1);
    this._awardPoints(portalPts * this.state.antimatterFactor, exit.x, exit.y - 18, "#e879f9", false);
    this.sound.playPortal();
    this._spawnShockwave(entry.x, entry.y, 10, 52, entry.color, 3);
    this._spawnShockwave(exit.x, exit.y, 10, 62, exit.color, 3.5);
    this._spawnParticles(exit.x, exit.y, exit.color, 14, 220);
  }

  _onBouncerHit(ball, bouncer, impactSpeed, isIndirect = false) {
    const s = this.state;
    const def = BOUNCER_TYPES[bouncer.type] || BOUNCER_TYPES.standard;
    const ballDef = BALL_MAP[ball.typeId] || BALL_MAP.chrome;
    const tech = this.save.data.techUnlocks || {};

    bouncer.hitFlash = 1.0;
    bouncer.squash = 1.0;
    bouncer.cooldown = isIndirect ? 0.045 : 0.06;

    const comboAdd = def.comboBonus || 1;
    this._incrementCombo(comboAdd);
    s.totalRunHits++;
    ball.hitCount++;

    // Mythic Antimatter Core: +2.5% compound per DIRECT hit (never infinite cascade loops!)
    const antiStacks = s.runUpgrades.antimatter_core || 0;
    if (antiStacks > 0 && !isIndirect) {
      s.antimatterFactor = Math.min(1e8, s.antimatterFactor * Math.pow(1.025, antiStacks));
    }

    const odMultCharge = 1 + (s.runUpgrades.fast_overdrive || 0) * 0.4;
    this._addOverdrive((isIndirect ? 2.0 : 3.8) * odMultCharge);

    // Balanced additive Overclock (+45% per stack) so early runs stay disciplined!
    const overclockMult = 1 + (s.runUpgrades.overclock_bumpers || 0) * 0.45;
    let techBonus = 1.0;
    if (bouncer.type === "prism" && tech.unlockPrism) techBonus = 1.35;
    if (bouncer.type === "tesla" && tech.unlockTesla) techBonus = 1.35;
    if (bouncer.type === "bomb" && tech.unlockBomb) techBonus = 1.35;

    const chainAmp = isIndirect ? Math.pow(2.2, s.runUpgrades.chain_amp || 0) : 1.0;

    let basePts =
      (bouncer.baseScoreOverride || def.baseScore) *
      overclockMult *
      s.antimatterFactor *
      techBonus *
      chainAmp *
      (ballDef.scoreMult || 1.0) *
      (ball.isMini ? 0.72 : 1.0);

    let isCrit = false;
    const critStacks = s.runUpgrades.critical_resonance || 0;
    if (critStacks > 0 && Math.random() < Math.min(0.6, 0.22 + (critStacks - 1) * 0.07)) {
      isCrit = true;
      basePts *= 3.5 + (critStacks - 1) * 2.5;
      this._triggerHitstop(0.02);
      this._addShake(6.5);
      this._spawnShockwave(bouncer.x, bouncer.y, bouncer.radius, 110, "#fbbf24", 4);
    }

    const scored = this._awardPoints(basePts, bouncer.x, bouncer.y - bouncer.radius - 6, isCrit ? "#fde047" : def.color, isCrit);

    if (!isIndirect) {
      this.sound.playBouncerHit(s.combo, bouncer.type, s.overdriveTimer > 0);
    }

    this._spawnParticles(bouncer.x, bouncer.y, def.color, isCrit ? 18 : 10, isCrit ? 290 : 200);
    this._spawnShockwave(bouncer.x, bouncer.y, bouncer.radius * 0.8, bouncer.radius * 2.1, def.color, 2.6);
    this._addShake(Math.min(7, (isIndirect ? 1.5 : 2.4) + s.combo * 0.12));

    // === BOUNCER SPECIAL EFFECTS ===
    if (bouncer.type === "turbo") {
      this._addFloatingText(bouncer.x, bouncer.y - 34, "TURBO +2!", "#f97316", 14);
    } else if (bouncer.type === "multiplier") {
      const growth = this._getMultGrowthFactor();
      const compStacks = s.runUpgrades.compound_mult || 0;
      if (compStacks > 0 && !isIndirect) {
        const factor = Math.pow(1.14, compStacks) * (1 + (growth - 1) * 0.18);
        s.multiplier = Math.min(1e9, Number((s.multiplier * factor).toFixed(2)));
        this._addFloatingText(bouncer.x, bouncer.y - 34, `×${factor.toFixed(2)} MULT!`, "#10b981", 16);
      } else {
        const addM = Number(((s.overdriveTimer > 0 ? 0.25 : def.multAdd) * growth).toFixed(2));
        s.multiplier = Math.min(1e9, Number((s.multiplier + addM).toFixed(2)));
        this._addFloatingText(bouncer.x, bouncer.y - 34, `+${addM.toFixed(2)}x!`, "#10b981", 15);
      }
    } else if (bouncer.type === "coin") {
      const coinMult = Math.pow(1.34, this.save.data.upgrades.coinMult || 0);
      const jackpot = s.combo >= 10;
      const coinGain = Math.max(1, Math.round((jackpot ? 4 : 2) * coinMult));
      s.runCoinsCollected += coinGain;
      this.sound.playCoin(Math.min(6, Math.floor(s.combo / 3)));
      if (jackpot) {
        this._awardPoints(16 * overclockMult * s.antimatterFactor, bouncer.x, bouncer.y - 44, "#fde047", true);
        this._addFloatingText(bouncer.x, bouncer.y - 62, `JACKPOT +${coinGain}🪙`, "#fbbf24", 16);
        this._triggerHitstop(0.018);
      } else {
        this._addFloatingText(bouncer.x, bouncer.y - 34, `+${coinGain}🪙`, "#fbbf24", 14);
      }
      if ((s.runUpgrades.explosive_gold || 0) > 0 && !isIndirect) {
        this.sound.playExplosion(0.8);
        this._spawnShockwave(bouncer.x, bouncer.y, 18, 150, "#fbbf24", 4.5);
        this._triggerAreaBouncers(ball, bouncer.x, bouncer.y, 148, 1.0, null, bouncer.id);
      }
    } else if (bouncer.type === "prism") {
      bouncer.charges++;
      if (bouncer.charges >= bouncer.maxCharges) {
        bouncer.charges = 0;
        const spawnCount = s.balls.length < 5 ? 2 : 1;
        for (let k = 0; k < spawnCount; k++) {
          const ang = -Math.PI * 0.25 - Math.random() * Math.PI * 0.5;
          const spd = 620 + Math.random() * 140;
          this._spawnBall(bouncer.x, bouncer.y, Math.cos(ang) * spd, Math.sin(ang) * spd, false);
        }
        this.sound.playLevelUp();
        this._spawnShockwave(bouncer.x, bouncer.y, 20, 140, "#a855f7", 4.5);
        this._addFloatingText(bouncer.x, bouncer.y - 38, "MULTIBOLA!", "#e879f9", 18);
        this._triggerHitstop(0.02);
      }
    } else if (bouncer.type === "tesla" && !isIndirect) {
      this._fireElectricChain(ball, bouncer, def.chainRange, def.chainCount, "#38bdf8");
    } else if (bouncer.type === "bomb") {
      bouncer.charges++;
      if (bouncer.charges >= bouncer.maxCharges) {
        bouncer.charges = 0;
        this.sound.playExplosion(1.1);
        this._triggerHitstop(0.024);
        this._addShake(11);
        this._spawnShockwave(bouncer.x, bouncer.y, 20, def.explosionRadius, "#f43f5e", 6);
        this._spawnParticles(bouncer.x, bouncer.y, "#fb923c", 32, 360);
        this._awardPoints(def.explosionScore * overclockMult * s.antimatterFactor * techBonus, bouncer.x, bouncer.y - 38, "#fb923c", true);
        this._addFloatingText(bouncer.x, bouncer.y - 58, "SOBRECARGA!", "#fef08a", 18);
        this._triggerAreaBouncers(ball, bouncer.x, bouncer.y, def.explosionRadius, 1.2, null, bouncer.id);
      }
    } else if (bouncer.type === "boss") {
      const dmg = Math.max(1, Math.round((ball.mass || 1) * (1 + Math.log10(Math.max(1, s.multiplier))) * (isCrit ? 2.2 : 1)));
      bouncer.hp = Math.max(0, bouncer.hp - dmg);
      this._addFloatingText(bouncer.x, bouncer.y - 52, `-${dmg} HP`, "#fb7185", 16);
      if (bouncer.hp <= 0) {
        bouncer.alive = false;
        s.bossesDefeatedInRun++;
        const bossBonus = Math.max(40, Math.round((s.targetScore - s.prevTargetScore) * 0.7));
        this._awardPoints(bossBonus / Math.max(1, s.multiplier), bouncer.x, bouncer.y, "#fde047", true);
        const coinMult = Math.pow(1.34, this.save.data.upgrades.coinMult || 0);
        s.runCoinsCollected += Math.round(20 * coinMult);
        this.sound.playExplosion(1.25);
        this.sound.playLevelUp();
        this._triggerHitstop(0.028);
        this._addShake(14);
        this._spawnShockwave(bouncer.x, bouncer.y, 25, 240, "#f43f5e", 8);
        this._spawnParticles(bouncer.x, bouncer.y, "#fbbf24", 48, 420);
        this._addFloatingText(250, 210, "NÚCLEO DESTRUIDO!", "#fde047", 22);
      }
    }

    // === BALL PASSIVES & MYTHIC TRIGGERS ===
    if (!isIndirect) {
      if (ball.typeId === "tungsten" && impactSpeed >= (ballDef.shockwaveSpeedThreshold || 460)) {
        this.sound.playExplosion(0.7);
        this._spawnShockwave(bouncer.x, bouncer.y, 14, ballDef.shockwaveRadius, "#f59e0b", 4);
        this._addShake(5.5);
        this._triggerAreaBouncers(ball, bouncer.x, bouncer.y, ballDef.shockwaveRadius, 0.8, null, bouncer.id);
      }

      if (ball.typeId === "plasma" && !ball.isMini && ball.hitCount % (ballDef.splitEvery || 7) === 0 && s.balls.length < 7) {
        const ang = Math.atan2(ball.vy, ball.vx) + (Math.random() < 0.5 ? 0.5 : -0.5);
        const spd = Math.max(520, Math.hypot(ball.vx, ball.vy));
        this._spawnBall(ball.x, ball.y, Math.cos(ang) * spd, Math.sin(ang) * spd, true, ballDef.cloneDuration || 9.0);
        this._spawnShockwave(ball.x, ball.y, 8, 56, "#c084fc", 3);
        this._addFloatingText(ball.x, ball.y - 24, "CLON PLASMA!", "#e879f9", 14);
      }

      if (ball.typeId === "volt") {
        this._fireElectricChain(ball, bouncer, ballDef.arcRange || 185, ballDef.arcTargets || 2, "#38bdf8");
      }

      if (ball.typeId === "hyper") {
        ball.vx *= ballDef.speedGainPerHit || 1.045;
        ball.vy *= ballDef.speedGainPerHit || 1.045;
        clampBallSpeed(ball, TABLE.maxSpeed * 1.08);
        s.multiplier = Math.min(1e9, Number((s.multiplier + (ballDef.multGainPerHit || 0.14) * this._getMultGrowthFactor()).toFixed(2)));
      }

      if (ball.typeId === "nova" && !ball.isMini) {
        ball.novaCharge = Math.min(100, ball.novaCharge + (ballDef.chargePerHit || 12) + Math.min(8, s.combo * 0.4));
        if (ball.novaCharge >= 100) {
          ball.novaCharge = 0;
          this.sound.playExplosion(1.2);
          this._triggerHitstop(0.025);
          this._addShake(12);
          this._spawnShockwave(ball.x, ball.y, 18, ballDef.detonateRadius || 195, "#fb923c", 7);
          this._spawnParticles(ball.x, ball.y, "#fef08a", 36, 380);
          this._awardPoints(30 * overclockMult * s.antimatterFactor, ball.x, ball.y - 36, "#fef08a", true);
          this._addFloatingText(ball.x, ball.y - 56, "SUPERNOVA!", "#fb923c", 20);
          this._triggerAreaBouncers(ball, ball.x, ball.y, ballDef.detonateRadius || 195, 3.0, null, bouncer.id);
        }
      }

      const ghostStacks = s.runUpgrades.ghost_ball || 0;
      if (ghostStacks > 0 && !ball.isMini && s.totalRunHits % Math.max(5, 11 - ghostStacks) === 0 && s.balls.length < 7) {
        const ang = -Math.PI * 0.3 - Math.random() * Math.PI * 0.4;
        this._spawnBall(ball.x, ball.y, Math.cos(ang) * 580, Math.sin(ang) * 580, true, 6.0);
        this._addFloatingText(ball.x, ball.y - 22, "FANTASMA!", "#bae6fd", 13);
      }

      const stormStacks = s.runUpgrades.chain_x5 || 0;
      if (stormStacks > 0 && s.multiplier >= 5.0) {
        this._fireElectricChain(ball, bouncer, 180, stormStacks, "#38bdf8");
      }

      const superStacks = s.runUpgrades.cadet_supernova || 0;
      if (superStacks > 0 && s.totalRunHits % 14 === 0) {
        this.sound.playExplosion(1.15);
        this._addShake(10);
        this._spawnShockwave(250, 408, 20, 320, "#f43f5e", 7);
        this._addFloatingText(250, 220, "SUPERNOVA CADETE ×3.5!", "#fde047", 20);
        this._triggerAreaBouncers(ball, 250, 350, 420, 3.5 * superStacks, null, bouncer.id);
      }
    }

    return scored;
  }

  _fireElectricChain(ball, sourceBouncer, range, maxTargets, color) {
    const candidates = this.state.bouncers
      .filter((b) => b.alive && b.id !== sourceBouncer.id)
      .map((b) => ({ b, d: Math.hypot(b.x - sourceBouncer.x, b.y - sourceBouncer.y) }))
      .filter((item) => item.d <= range)
      .sort((a, b) => a.d - b.d)
      .slice(0, maxTargets);

    if (candidates.length === 0) return;
    this.sound.playElectricZap();

    for (const item of candidates) {
      this._spawnLightningBolt(sourceBouncer.x, sourceBouncer.y, item.b.x, item.b.y, color);
      this._onBouncerHit(ball, item.b, 420, true);
    }
  }

  _triggerAreaBouncers(ball, cx, cy, radius, scoreScale = 1.0, label = null, excludeId = -1) {
    let hitAny = false;
    for (const b of this.state.bouncers) {
      if (!b.alive || b.id === excludeId) continue;
      const d = Math.hypot(b.x - cx, b.y - cy);
      if (d <= radius + b.radius) {
        hitAny = true;
        const pts = this._onBouncerHit(ball, b, 480, true);
        if (scoreScale > 1.0 && pts > 0) {
          this._awardPoints((pts * (scoreScale - 1.0)) / Math.max(1, this.state.multiplier), b.x, b.y - 28, "#fef08a", false);
        }
      }
    }
    if (hitAny && label) {
      this._addFloatingText(cx, cy - 30, label, "#fbbf24", 15);
    }
  }

  _incrementCombo(amount) {
    const s = this.state;
    s.combo += amount;
    if (s.combo > s.maxCombo) s.maxCombo = s.combo;

    // Grounded combo growth (+0.10x every 8 hits) -> scales smoothly with Shop Motor Multiplicador!
    if (s.combo % 8 === 0) {
      const add = Number((0.1 * this._getMultGrowthFactor()).toFixed(2));
      s.multiplier = Math.min(1e9, Number((s.multiplier + add).toFixed(2)));
    }

    const singStacks = s.runUpgrades.combo_singularity || 0;
    if (singStacks > 0) {
      const milestone = Math.floor(s.combo / 12);
      if (milestone > s.lastSingularityMilestone) {
        s.lastSingularityMilestone = milestone;
        const factor = Math.pow(1.45, singStacks);
        s.multiplier = Math.min(1e9, Number((s.multiplier * factor).toFixed(2)));
        s.runCoinsCollected += 4 * singStacks;
        this.sound.playCoin(5);
        this._addFloatingText(250, 260, `SINGULARIDAD ×${factor.toFixed(1)}!`, "#f43f5e", 20);
      }
    }
  }

  _addOverdrive(amount) {
    const s = this.state;
    if (s.overdriveTimer > 0) return;
    s.overdriveCharge = Math.min(100, s.overdriveCharge + amount);
    if (s.overdriveCharge >= 100) {
      s.overdriveTimer = s.overdriveMaxDuration;

      const loopStacks = s.runUpgrades.overdrive_loop || 0;
      if (loopStacks > 0) {
        const boost = Math.pow(1.8, loopStacks);
        s.permanentRunMult = Math.min(1e7, Number((s.permanentRunMult * boost).toFixed(3)));
        s.multiplier = Math.min(1e9, Number((s.multiplier * boost).toFixed(2)));
        this._addFloatingText(250, 232, `BUCLE OVERDRIVE ×${boost.toFixed(1)}!`, "#fde047", 21);
      }

      this.sound.playOverdrive();
      this._triggerHitstop(0.022);
      this._addShake(9);
      this._spawnShockwave(250, 408, 30, 280, "#f472b6", 7);
      this._addFloatingText(250, 270, `OVERDRIVE ×${s.overdriveMultiplier}!`, "#f472b6", 24);
    }
  }

  _awardPoints(basePoints, x, y, color, isBig = false) {
    const s = this.state;
    const odMult = s.overdriveTimer > 0 ? s.overdriveMultiplier : 1.0;
    const total = Math.max(1, Math.round(basePoints * s.multiplier * odMult));

    s.totalScore += total;
    s.scorePop = 1.0;

    const fontSize = isBig ? 19 : total >= 10000 ? 18 : total >= 100 ? 15 : 13;
    const label = isBig ? `+${formatScore(total)}!` : `+${formatScore(total)}`;
    this._addFloatingText(x, y, label, color, fontSize);
    return total;
  }

  _checkLevelUp() {
    const s = this.state;
    if (s.phase !== "playing" || s.draftCooldownTimer > 0) return false;
    const bossDead = s.isBossLevel && s.boss && !s.boss.alive;
    const scoreReached = s.totalScore >= s.targetScore;
    if (!bossDead && !scoreReached) return false;

    s.phase = "draft";
    s.ballsLeft = s.maxBallsPerLevel;
    this.sound.playLevelUp();
    this._addShake(7);
    this._spawnShockwave(250, 408, 24, 260, "#10b981", 6);
    this._spawnParticles(250, 408, "#fbbf24", 28, 320);

    const coinMult = Math.pow(1.34, this.save.data.upgrades.coinMult || 0);
    const clearBonusCoins = Math.round((7 + s.level * 4) * coinMult);
    s.runCoinsCollected += clearBonusCoins;

    this._updateBestStatsOnly();
    const choices = this.generateDraftChoices();
    if (this.callbacks.onOpenDraft) {
      this.callbacks.onOpenDraft(choices, s.level);
    }
    this._emitHudUpdate();
    return true;
  }

  _updateBestStatsOnly() {
    const st = this.save.data.stats;
    if (this.state.totalScore > st.highScore) st.highScore = this.state.totalScore;
    if (this.state.level > st.bestLevel) st.bestLevel = this.state.level;
    if (this.state.maxCombo > st.bestCombo) st.bestCombo = this.state.maxCombo;
    this.save.save();
  }

  _endRun() {
    const s = this.state;
    s.phase = "gameover";

    const coinMult = Math.pow(1.34, this.save.data.upgrades.coinMult || 0);
    // Rewarding meta-loop: Run 1 (~50-110 pts) earns ~28-55 coins -> instant upgrade in Shop!
    const scoreCoins = Math.floor(Math.pow(Math.max(0, s.totalScore), 0.44) * 3.0);
    const levelCoins = Math.max(0, s.level - 1) * 9;
    const comboCoins = Math.floor(s.maxCombo * 0.75);
    const earnedCoins = Math.max(15, Math.round((scoreCoins + levelCoins + comboCoins) * coinMult) + s.runCoinsCollected);

    const d = this.save.data;
    d.coins += earnedCoins;
    d.stats.totalRuns += 1;
    d.stats.totalCoinsEarned += earnedCoins;
    d.stats.totalHits += s.totalRunHits;
    d.stats.bossesDefeated += s.bossesDefeatedInRun;
    const isNewRecord = s.totalScore > d.stats.highScore;
    if (s.totalScore > d.stats.highScore) d.stats.highScore = s.totalScore;
    if (s.level > d.stats.bestLevel) d.stats.bestLevel = s.level;
    if (s.maxCombo > d.stats.bestCombo) d.stats.bestCombo = s.maxCombo;
    this.save.save();

    if (this.callbacks.onRunOver) {
      this.callbacks.onRunOver({
        totalScore: s.totalScore,
        level: s.level,
        maxCombo: s.maxCombo,
        earnedCoins,
        totalCoins: d.coins,
        isNewRecord,
        bumpersPlaced: s.bouncers.filter((b) => b.alive && b.type !== "boss").length,
        upgradesCount: Object.values(s.runUpgrades).reduce((a, b) => a + b, 0)
      });
    }
    this._emitHudUpdate();
  }

  _updateBouncersVisuals(dt) {
    for (const b of this.state.bouncers) {
      if (!b.alive) continue;
      if (b.cooldown > 0) b.cooldown = Math.max(0, b.cooldown - dt);
      if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt * 5.2);
      if (b.spawnAnim > 0) b.spawnAnim = Math.max(0, b.spawnAnim - dt * 4.5);

      const springForce = -b.squash * 190;
      b.squashVel = (b.squashVel + springForce * dt) * Math.exp(-11 * dt);
      b.squash += b.squashVel * dt;
      if (Math.abs(b.squash) < 0.005 && Math.abs(b.squashVel) < 0.05) {
        b.squash = 0;
        b.squashVel = 0;
      }

      if (b.orbit) {
        b.orbit.angle += b.orbit.speed * dt;
        b.x = b.orbit.cx + Math.cos(b.orbit.angle) * b.orbit.r;
        b.y = b.orbit.cy + Math.sin(b.orbit.angle) * b.orbit.r;
      }
    }
  }

  _updateEffects(dt) {
    const s = this.state;

    for (let i = s.particles.length - 1; i >= 0; i--) {
      const p = s.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        s.particles.splice(i, 1);
        continue;
      }
      p.vy += 420 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    for (let i = s.shockwaves.length - 1; i >= 0; i--) {
      const r = s.shockwaves[i];
      r.life -= dt;
      if (r.life <= 0) s.shockwaves.splice(i, 1);
    }

    for (let i = s.bolts.length - 1; i >= 0; i--) {
      const b = s.bolts[i];
      b.life -= dt;
      if (b.life <= 0) s.bolts.splice(i, 1);
    }

    for (let i = s.floatingTexts.length - 1; i >= 0; i--) {
      const ft = s.floatingTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) {
        s.floatingTexts.splice(i, 1);
        continue;
      }
      ft.y += ft.vy * dt;
      ft.vy *= 0.96;
    }
  }

  _spawnParticles(x, y, color, count, speed) {
    if (this.state.particles.length > 260) return;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.85);
      const life = 0.28 + Math.random() * 0.32;
      this.state.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 40,
        color,
        size: 2.2 + Math.random() * 2.8,
        life,
        maxLife: life
      });
    }
  }

  _spawnShockwave(x, y, startR, endR, color, lineWidth = 3.5) {
    this.state.shockwaves.push({
      x,
      y,
      startR,
      endR,
      color,
      lineWidth,
      life: 0.34,
      maxLife: 0.34
    });
  }

  _spawnLightningBolt(x1, y1, x2, y2, color) {
    const pts = [{ x: x1, y: y1 }];
    const segments = 5;
    for (let i = 1; i < segments; i++) {
      const t = i / segments;
      const jx = (Math.random() - 0.5) * 26;
      const jy = (Math.random() - 0.5) * 26;
      pts.push({
        x: x1 + (x2 - x1) * t + jx,
        y: y1 + (y2 - y1) * t + jy
      });
    }
    pts.push({ x: x2, y: y2 });
    this.state.bolts.push({ points: pts, color, life: 0.22, maxLife: 0.22 });
  }

  _addFloatingText(x, y, text, color, size = 14) {
    if (this.state.floatingTexts.length > 42) this.state.floatingTexts.shift();
    this.state.floatingTexts.push({
      x: clamp(x, 58, TABLE.width - 58),
      y: clamp(y, 44, TABLE.height - 60),
      vy: -56,
      text,
      color,
      size,
      life: 0.85,
      maxLife: 0.85
    });
  }

  _triggerHitstop(seconds) {
    this.state.hitstopTimer = Math.max(this.state.hitstopTimer, seconds);
  }

  _addShake(amount) {
    this.state.shakeIntensity = Math.min(14, Math.max(this.state.shakeIntensity, amount));
  }

  _emitHudUpdate() {
    if (this.callbacks.onHudUpdate) {
      this.callbacks.onHudUpdate(this.state);
    }
  }
}
