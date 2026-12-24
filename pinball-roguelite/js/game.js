// NOVA PINBALL — Core Game Engine, Roguelite Loop, Combos & Mechanics

import {
  TABLE,
  BALL_MAP,
  BOUNCER_TYPES,
  ROGUELITE_UPGRADES,
  SLINGSHOTS
} from "./config.js";
import {
  clamp,
  createFlippers,
  updateFlipper,
  collideBallWithFlipper,
  collideBallWithTable,
  collideBallWithSlingshots,
  collideBallWithBouncer,
  clampBallSpeed,
  computeAimTrajectory
} from "./physics.js";
import { generateLevel } from "./levels.js";
import { PinballRenderer } from "./renderer.js";

export class PinballGame {
  constructor(canvas, saveManager, soundEngine, callbacks) {
    this.canvas = canvas;
    this.save = saveManager;
    this.sound = soundEngine;
    this.callbacks = callbacks || {};
    this.renderer = new PinballRenderer(canvas);

    this.rafId = null;
    this.lastTs = 0;

    // Input flags
    this.input = {
      keyLeft: false,
      keyRight: false,
      btnLeft: false,
      btnRight: false,
      touchPointers: new Map() // pointerId -> "left" | "right"
    };

    this.state = this._createInitialState();
    this._bindEvents();
    this._startLoop();
  }

  _createInitialState() {
    return {
      phase: "menu", // menu | aiming | playing | level_clear | draft | gameover
      paused: false,
      time: 0,
      speedMult: 1,
      hitstopTimer: 0,
      shakeIntensity: 0,
      nudgeOffsetX: 0,
      nudgeOffsetY: 0,
      nudgeCooldown: 0,

      // Run meta
      selectedBallId: this.save.data.selectedBall || "chrome",
      level: 1,
      levelName: "",
      isBossLevel: false,
      targetScore: 2400,
      levelScore: 0,
      totalScore: 0,
      ballsLeft: 3,
      maxBallsPerLevel: 3,
      runCoinsCollected: 0,
      runUpgrades: {}, // upgradeId -> stacks
      shieldCharges: 0,
      echoDoubleTimer: 0,

      // Combo & Overdrive
      combo: 0,
      maxCombo: 0,
      multiplier: 1.0,
      overdriveCharge: 0, // 0..100
      overdriveTimer: 0,  // >0 when OVERDRIVE active
      overdriveMaxDuration: 9.0,
      totalRunHits: 0,
      bossesDefeatedInRun: 0,
      lastSingularityMilestone: 0,

      // Entities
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

      levelClearDelay: 0
    };
  }

  _bindEvents() {
    window.addEventListener("resize", () => this.renderer.resize());

    // Keyboard controls (PC)
    window.addEventListener("keydown", (e) => {
      if (this.state.phase === "menu" || this.state.phase === "draft" || this.state.phase === "gameover") return;
      if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;

      const code = e.code;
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

    // Pointer / Multi-touch controls directly on canvas
    this.canvas.addEventListener("pointerdown", (e) => {
      if (this.state.paused) return;
      this.sound.unlock();
      e.preventDefault();

      const pt = this.renderer.clientToTable(e.clientX, e.clientY);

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
      if (this.state.phase === "aiming" && this.state.aim.active && this.state.aim.pointerId === e.pointerId) {
        e.preventDefault();
        const pt = this.renderer.clientToTable(e.clientX, e.clientY);
        this._updateAimFromPoint(pt.x, pt.y, false);
      }
    });

    const releasePointer = (e) => {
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
      // Gentle default upward angled preview on initial press
      const defaultAngle = -Math.PI / 2 + (curX - TABLE.launchX) * 0.0022;
      this.state.aim.angle = clamp(defaultAngle, -Math.PI + 0.25, -0.25);
      this.state.aim.power = 0.78;
    } else {
      // Support both slingshot pull-back (dy < 0) AND direct upward drag (dy > 26)
      if (dy > 26) {
        dx = curX - this.state.aim.startX;
        dy = curY - this.state.aim.startY;
      }
      let angle = Math.atan2(dy, dx);
      // Clamp strictly to upper playfield hemisphere so player never accidentally shoots down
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
    const slightOffset = (Math.random() - 0.5) * 0.42;
    this._launchWithAim(-Math.PI / 2 + slightOffset, 0.88);
  }

  _launchWithAim(angle, power) {
    if (this.state.ballsLeft <= 0) return;
    this.state.ballsLeft--;
    this.state.phase = "playing";
    this.state.aim.active = false;
    this.state.aim.trajectory = null;

    // Reset combo on fresh launch (keep multiplier baseline from level/overdrive? Reset active shot combo!)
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
      trail: [],
      // Anti-stuck tracking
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
    this.state = s;

    this._setupLevel(1);
    this._emitHudUpdate();
  }

  returnToMenu() {
    this.state.phase = "menu";
    this.state.paused = false;
    this.state.balls = [];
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

    const seismic = this.state.runUpgrades.seismic_nudge || 0;
    this.state.nudgeCooldown = seismic > 0 ? Math.max(1.2, 3.0 * Math.pow(0.65, seismic)) : 3.0;

    // Tactile table jolt
    const dirX = (Math.random() < 0.5 ? -1 : 1) * 105;
    this.state.nudgeOffsetX = dirX > 0 ? 7 : -7;
    this.state.nudgeOffsetY = -8;
    this.state.shakeIntensity = Math.max(this.state.shakeIntensity, 6.5);

    for (const ball of this.state.balls) {
      ball.vx += dirX;
      ball.vy -= 210;
      clampBallSpeed(ball);

      if (seismic > 0) {
        this._spawnShockwave(ball.x, ball.y, 16, 130, "#38bdf8", 3.5);
        this._triggerAreaBouncers(ball, ball.x, ball.y, 130, 0.8, "NUDGE!");
      }
    }

    this.sound.playFlipper(true);
    this._addFloatingText(250, 560, seismic > 0 ? "NUDGE SÍSMICO!" : "NUDGE!", "#38bdf8", 16);
    this._emitHudUpdate();
    return true;
  }

  _rebuildFlippers() {
    const shopLv = this.save.data.upgrades.flipperPower || 0;
    const runLv = this.state.runUpgrades.big_flippers || 0;
    const lengthMult = 1 + shopLv * 0.07 + runLv * 0.22;
    const powerMult = 1 + shopLv * 0.08 + runLv * 0.18;
    const prevL = this.state.flippers.left.pressed;
    const prevR = this.state.flippers.right.pressed;
    this.state.flippers = createFlippers(lengthMult, powerMult);
    this.state.flippers.left.pressed = prevL;
    this.state.flippers.right.pressed = prevR;
  }

  _setupLevel(levelNum) {
    const s = this.state;
    const extraShopBalls = this.save.data.upgrades.extraBalls || 0;
    const extraRunBalls = s.runUpgrades.extra_ball_run || 0;
    const shieldStacks = s.runUpgrades.bottom_shield || 0;
    const overdriveRunStacks = s.runUpgrades.fast_overdrive || 0;

    const lvl = generateLevel(levelNum, this.save.data.techUnlocks, s.runUpgrades);

    s.level = lvl.level;
    s.levelName = lvl.name;
    s.isBossLevel = lvl.isBoss;
    s.targetScore = lvl.targetScore;
    s.levelScore = 0;
    s.maxBallsPerLevel = 3 + extraShopBalls + extraRunBalls;
    s.ballsLeft = s.maxBallsPerLevel;
    s.shieldCharges = shieldStacks;
    s.overdriveMaxDuration = 9.0 + overdriveRunStacks * 3.0;
    s.bouncers = lvl.bouncers;
    s.portals = lvl.portals;
    s.boss = lvl.boss;
    s.balls = [];
    s.combo = 0;
    s.multiplier = this._getBaseMultiplier();
    s.phase = "aiming";
    s.levelClearDelay = 0;

    this._rebuildFlippers();
    this._emitHudUpdate();
  }

  _getBaseMultiplier() {
    const shopScoreLv = this.save.data.upgrades.scoreMult || 0;
    return Number((1 + shopScoreLv * 0.15).toFixed(2));
  }

  // Generate 3 distinct roguelite cards weighted by Draft Luck upgrade
  generateDraftChoices() {
    const luckLv = this.save.data.upgrades.draftLuck || 0;
    const epicChance = 0.12 + luckLv * 0.06;
    const rareChance = 0.34 + luckLv * 0.06;

    const eligible = ROGUELITE_UPGRADES.filter((u) => {
      if (!u.stackable && (this.state.runUpgrades[u.id] || 0) > 0) return false;
      return true;
    });

    const chosen = [];
    const usedIds = new Set();

    for (let i = 0; i < 3; i++) {
      const roll = Math.random();
      const targetRarity = roll < epicChance ? "epic" : roll < epicChance + rareChance ? "rare" : "common";
      let pool = eligible.filter((u) => u.rarity === targetRarity && !usedIds.has(u.id));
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
    this.state.runUpgrades[upgradeId] = (this.state.runUpgrades[upgradeId] || 0) + 1;
    this.sound.playLevelUp();
    this._setupLevel(this.state.level + 1);
  }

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

    // Decay screen shake & nudge jolt even during hitstop
    s.shakeIntensity = Math.max(0, s.shakeIntensity - dt * 28);
    s.nudgeOffsetX *= Math.pow(0.001, dt);
    s.nudgeOffsetY *= Math.pow(0.001, dt);
    if (s.nudgeCooldown > 0) s.nudgeCooldown = Math.max(0, s.nudgeCooldown - dt);

    // Hitstop freeze for juicy criticals / explosions
    if (s.hitstopTimer > 0) {
      s.hitstopTimer = Math.max(0, s.hitstopTimer - dt);
      return;
    }

    // Update FX pools
    this._updateEffects(dt);

    // Animate bouncer squash/flash & orbits
    this._updateBouncersVisuals(dt);

    // Update slingshot flash decay
    for (const sl of s.slingshotStates) {
      if (sl.flash > 0) sl.flash = Math.max(0, sl.flash - dt * 6);
    }

    if (s.phase === "level_clear") {
      s.levelClearDelay -= dt;
      if (s.levelClearDelay <= 0) {
        s.phase = "draft";
        const choices = this.generateDraftChoices();
        if (this.callbacks.onOpenDraft) this.callbacks.onOpenDraft(choices, s.level);
        this._emitHudUpdate();
      }
      return;
    }

    if (s.phase !== "playing") {
      updateFlipper(s.flippers.left, dt);
      updateFlipper(s.flippers.right, dt);
      return;
    }

    // Run 1x or 2x speed without losing sub-step collision precision
    const simLoops = s.speedMult;
    for (let loop = 0; loop < simLoops; loop++) {
      this._stepSimulation(dt);
      if (s.phase !== "playing") break;
    }

    this._emitHudUpdate();
  }

  _stepSimulation(dt) {
    const s = this.state;

    // Overdrive & Echo timers
    if (s.overdriveTimer > 0) {
      s.overdriveTimer = Math.max(0, s.overdriveTimer - dt);
      s.overdriveCharge = (s.overdriveTimer / s.overdriveMaxDuration) * 100;
    }
    if (s.echoDoubleTimer > 0) {
      s.echoDoubleTimer = Math.max(0, s.echoDoubleTimer - dt);
    }

    const substeps = TABLE.substeps;
    const subDt = dt / substeps;
    const magnetStacks = s.runUpgrades.magnet_mult || 0;

    for (let step = 0; step < substeps; step++) {
      updateFlipper(s.flippers.left, subDt);
      updateFlipper(s.flippers.right, subDt);

      for (let bi = s.balls.length - 1; bi >= 0; bi--) {
        const ball = s.balls[bi];

        // Gravity
        ball.vy += TABLE.gravity * ball.gravityScale * subDt;

        // Subtle magnetic attraction toward Multiplier & Coin bouncers if upgrade active
        if (magnetStacks > 0) {
          for (const b of s.bouncers) {
            if (!b.alive || (b.type !== "multiplier" && b.type !== "coin")) continue;
            const dx = b.x - ball.x;
            const dy = b.y - ball.y;
            const dSq = dx * dx + dy * dy;
            if (dSq > 400 && dSq < 25000) {
              const d = Math.sqrt(dSq);
              const pull = (320 * magnetStacks) / Math.max(d, 45);
              ball.vx += (dx / d) * pull * subDt;
              ball.vy += (dy / d) * pull * subDt;
            }
          }
        }

        // Integrate position
        ball.x += ball.vx * subDt;
        ball.y += ball.vy * subDt;
        ball.spin += ball.spinVel * subDt;

        // Collide walls & top arch
        collideBallWithTable(ball, (bObj, speed, wallType) => {
          this.sound.playWallHit(speed);
          if ((s.runUpgrades.wall_combo || 0) > 0 && wallType !== "guide" && speed > 140) {
            const stacks = s.runUpgrades.wall_combo;
            this._incrementCombo(1);
            this._awardPoints(50 * stacks, bObj.x, bObj.y, "#38bdf8", false);
            this._spawnParticles(bObj.x, bObj.y, "#38bdf8", 5, 120);
          }
        });

        // Collide Slingshots
        collideBallWithSlingshots(ball, s.slingshotStates, (bObj, sling, cx, cy) => {
          const turboSling = s.runUpgrades.turbo_slings || 0;
          const comboAdd = turboSling > 0 ? 3 : 1;
          const basePts = turboSling > 0 ? 240 : 80;
          this._incrementCombo(comboAdd);
          this._awardPoints(basePts, cx, cy, "#fbbf24", turboSling > 0);
          if (turboSling > 0) this._addOverdrive(18);
          this.sound.playBouncerHit(s.combo, "turbo", s.overdriveTimer > 0);
          this._spawnParticles(cx, cy, "#fbbf24", 12, 240);
          this._addShake(3.2);
        });

        // Collide Flippers
        const leftHit = collideBallWithFlipper(ball, s.flippers.left);
        const rightHit = collideBallWithFlipper(ball, s.flippers.right);
        if (leftHit === "strike" || rightHit === "strike") {
          this.sound.playWallHit(650);
          this._spawnParticles(ball.x, ball.y + ball.radius, "#bae6fd", 8, 170);
          this._addShake(2.2);
        }

        // Collide Bouncers
        for (let j = 0; j < s.bouncers.length; j++) {
          const bouncer = s.bouncers[j];
          if (!bouncer.alive || bouncer.cooldown > 0) continue;
          const hitSpeed = collideBallWithBouncer(ball, bouncer);
          if (hitSpeed > 0) {
            this._onBouncerHit(ball, bouncer, hitSpeed, false);
          }
        }

        // Check Portals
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

        // Emergency Laser Shield check near bottom drain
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
    }

    // Per-frame ball bookkeeping (trails, lifetimes, anti-stuck, draining)
    for (let i = s.balls.length - 1; i >= 0; i--) {
      const ball = s.balls[i];
      if (ball.portalCooldown > 0) ball.portalCooldown = Math.max(0, ball.portalCooldown - dt);

      // Trail points
      ball.trail.push({ x: ball.x, y: ball.y });
      const maxTrail = ball.isMini ? 9 : 14;
      if (ball.trail.length > maxTrail) ball.trail.shift();

      // Mini-ball temporary lifetime
      if (ball.isMini) {
        ball.life -= dt;
        if (ball.life <= 0) {
          this._spawnParticles(ball.x, ball.y, "#c084fc", 10, 150);
          s.balls.splice(i, 1);
          continue;
        }
      }

      // Anti-stuck / anti-infinite horizontal loop guard
      const movedY = Math.abs(ball.y - ball.lastCheckY);
      const lowVertical = Math.abs(ball.vy) < 75 && ball.y < 640;
      if (movedY < 20 || lowVertical) {
        ball.stuckTimer += dt;
        if (ball.stuckTimer >= 2.5) {
          ball.stuckTimer = 0;
          ball.vx += (ball.x < 250 ? 1 : -1) * 185;
          ball.vy += 240;
          clampBallSpeed(ball);
          this._addFloatingText(ball.x, ball.y - 16, "IMPULSO!", "#94a3b8", 12);
        }
      } else {
        ball.stuckTimer = 0;
        ball.lastCheckX = ball.x;
        ball.lastCheckY = ball.y;
      }

      // Drain check
      if (ball.y > TABLE.drainY) {
        s.balls.splice(i, 1);
        if (!ball.isMini) {
          this.sound.playDrain();
        }
      }
    }

    // Check level clear or ball-out state
    if (this._checkLevelCleared()) return;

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
    // Preserve direction but gently steer inward if pointed straight at outer wall
    let angle = Math.atan2(ball.vy, ball.vx);
    if (exit.x < 140 && Math.cos(angle) < -0.3) angle = Math.PI - angle;
    if (exit.x > 360 && Math.cos(angle) > 0.3) angle = Math.PI - angle;

    ball.x = exit.x + Math.cos(angle) * (exit.radius + ball.radius + 4);
    ball.y = exit.y + Math.sin(angle) * (exit.radius + ball.radius + 4);
    ball.vx = Math.cos(angle) * speed;
    ball.vy = Math.sin(angle) * speed;
    ball.portalCooldown = 0.42;
    ball.trail = [];

    this._incrementCombo(1);
    this._awardPoints(160, exit.x, exit.y - 18, "#e879f9", false);
    this.sound.playPortal();
    this._spawnShockwave(entry.x, entry.y, 10, 52, entry.color, 3);
    this._spawnShockwave(exit.x, exit.y, 10, 62, exit.color, 3.5);
    this._spawnParticles(exit.x, exit.y, exit.color, 14, 220);

    if ((this.state.runUpgrades.portal_echo || 0) > 0) {
      this.state.echoDoubleTimer = Math.max(this.state.echoDoubleTimer, 5.0);
      this._addFloatingText(exit.x, exit.y - 36, "ECO x2!", "#e879f9", 15);
    }
  }

  _onBouncerHit(ball, bouncer, impactSpeed, isIndirect = false) {
    const s = this.state;
    const def = BOUNCER_TYPES[bouncer.type] || BOUNCER_TYPES.standard;
    const ballDef = BALL_MAP[ball.typeId] || BALL_MAP.chrome;

    // Visual squash & flash
    bouncer.hitFlash = 1.0;
    bouncer.squash = 1.0;
    bouncer.cooldown = isIndirect ? 0.04 : 0.055;

    // Increment combo & stats
    const comboAdd = def.comboBonus || 1;
    this._incrementCombo(comboAdd);
    s.totalRunHits++;
    ball.hitCount++;

    // Overdrive meter charging
    const odMult = 1 + (s.runUpgrades.fast_overdrive || 0) * 0.45;
    this._addOverdrive((isIndirect ? 2.6 : 4.4) * odMult);

    // Base score + ball score mult + mini-ball scaling
    let basePts = def.baseScore * (ballDef.scoreMult || 1.0) * (ball.isMini ? 0.72 : 1.0);
    if ((s.runUpgrades.fast_charge_tech || 0) > 0 && (bouncer.type === "bomb" || bouncer.type === "prism")) {
      basePts *= 1.6;
    }

    // Critical Resonance roguelite proc
    let isCrit = false;
    const critStacks = s.runUpgrades.critical_resonance || 0;
    if (critStacks > 0 && Math.random() < Math.min(0.65, 0.25 * critStacks)) {
      isCrit = true;
      basePts *= 3.0;
      this._triggerHitstop(0.02);
      this._addShake(6.5);
      this._spawnShockwave(bouncer.x, bouncer.y, bouncer.radius, 110, "#fbbf24", 4);
    }

    // Award points
    const scored = this._awardPoints(basePts, bouncer.x, bouncer.y - bouncer.radius - 6, isCrit ? "#fde047" : def.color, isCrit);

    // Play combo-scaled pentatonic note
    if (!isIndirect) {
      this.sound.playBouncerHit(s.combo, bouncer.type, s.overdriveTimer > 0);
    }

    // Particles & ripple
    this._spawnParticles(bouncer.x, bouncer.y, def.color, isCrit ? 18 : 10, isCrit ? 290 : 200);
    this._spawnShockwave(bouncer.x, bouncer.y, bouncer.radius * 0.8, bouncer.radius * 2.1, def.color, 2.6);
    this._addShake(Math.min(7, (isIndirect ? 1.5 : 2.4) + s.combo * 0.14));

    // === BOUNCER SPECIAL EFFECTS ===
    if (bouncer.type === "turbo") {
      this._addFloatingText(bouncer.x, bouncer.y - 34, "TURBO +2!", "#f43f5e", 14);
    } else if (bouncer.type === "multiplier") {
      const addM = s.overdriveTimer > 0 ? 1.0 : def.multAdd;
      s.multiplier = Number((s.multiplier + addM).toFixed(2));
      this._addFloatingText(bouncer.x, bouncer.y - 34, `+${addM.toFixed(1)}x!`, "#10b981", 16);
    } else if (bouncer.type === "coin") {
      const coinMult = 1 + (this.save.data.upgrades.coinMult || 0) * 0.2;
      const jackpot = s.combo >= 10;
      const coinGain = Math.max(1, Math.round((jackpot ? 4 : 2) * coinMult));
      s.runCoinsCollected += coinGain;
      this.sound.playCoin(Math.min(6, Math.floor(s.combo / 3)));
      if (jackpot) {
        this._awardPoints(420, bouncer.x, bouncer.y - 44, "#fde047", true);
        this._addFloatingText(bouncer.x, bouncer.y - 62, `JACKPOT +${coinGain}🪙`, "#fbbf24", 16);
        this._triggerHitstop(0.018);
      } else {
        this._addFloatingText(bouncer.x, bouncer.y - 34, `+${coinGain}🪙`, "#fbbf24", 14);
      }
      if ((s.runUpgrades.explosive_gold || 0) > 0 && !isIndirect) {
        this.sound.playExplosion(0.8);
        this._spawnShockwave(bouncer.x, bouncer.y, 18, 150, "#fbbf24", 4.5);
        this._triggerAreaBouncers(ball, bouncer.x, bouncer.y, 148, 0.9, null, bouncer.id);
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
        this._spawnShockwave(bouncer.x, bouncer.y, 20, 140, "#c084fc", 4.5);
        this._addFloatingText(bouncer.x, bouncer.y - 38, "MULTIBOLA!", "#e879f9", 18);
        this._triggerHitstop(0.02);
        if ((s.runUpgrades.portal_echo || 0) > 0) {
          s.echoDoubleTimer = Math.max(s.echoDoubleTimer, 5.0);
        }
      }
    } else if (bouncer.type === "tesla" && !isIndirect) {
      this._fireElectricChain(ball, bouncer, def.chainRange, def.chainCount, "#818cf8");
    } else if (bouncer.type === "bomb") {
      bouncer.charges++;
      if (bouncer.charges >= bouncer.maxCharges) {
        bouncer.charges = 0;
        this.sound.playExplosion(1.1);
        this._triggerHitstop(0.024);
        this._addShake(11);
        this._spawnShockwave(bouncer.x, bouncer.y, 20, def.explosionRadius, "#fb923c", 6);
        this._spawnParticles(bouncer.x, bouncer.y, "#fb923c", 32, 360);
        this._awardPoints(def.explosionScore, bouncer.x, bouncer.y - 38, "#fb923c", true);
        this._addFloatingText(bouncer.x, bouncer.y - 58, "SOBRECARGA!", "#fef08a", 18);
        this._triggerAreaBouncers(ball, bouncer.x, bouncer.y, def.explosionRadius, 1.0, null, bouncer.id);
      }
    } else if (bouncer.type === "boss") {
      const dmg = Math.max(1, Math.round((ball.mass || 1) * (1 + s.multiplier * 0.12) * (isCrit ? 2.2 : 1)));
      bouncer.hp = Math.max(0, bouncer.hp - dmg);
      this._addFloatingText(bouncer.x, bouncer.y - 56, `-${dmg} HP`, "#fb7185", 16);
      if (bouncer.hp <= 0) {
        bouncer.alive = false;
        s.bossesDefeatedInRun++;
        const bossBonus = Math.round(s.targetScore * 0.45);
        this._awardPoints(bossBonus, bouncer.x, bouncer.y, "#fde047", true);
        s.runCoinsCollected += Math.round(18 * (1 + (this.save.data.upgrades.coinMult || 0) * 0.2));
        this.sound.playExplosion(1.25);
        this.sound.playLevelUp();
        this._triggerHitstop(0.028);
        this._addShake(14);
        this._spawnShockwave(bouncer.x, bouncer.y, 25, 240, "#f43f5e", 8);
        this._spawnParticles(bouncer.x, bouncer.y, "#fbbf24", 48, 420);
        this._addFloatingText(250, 240, "NÚCLEO DESTRUIDO!", "#fde047", 22);
      }
    }

    // === BALL PASSIVE MECHANICS (direct hits only to prevent infinite recursion) ===
    if (!isIndirect) {
      // 1. Tungsteno: Heavy impact shockwave
      if (ball.typeId === "tungsten" && impactSpeed >= (ballDef.shockwaveSpeedThreshold || 470)) {
        this.sound.playExplosion(0.7);
        this._spawnShockwave(bouncer.x, bouncer.y, 14, ballDef.shockwaveRadius, "#f59e0b", 4);
        this._addShake(5.5);
        this._triggerAreaBouncers(ball, bouncer.x, bouncer.y, ballDef.shockwaveRadius, 0.75, null, bouncer.id);
      }

      // 2. Plasma: Clone split every N hits
      if (ball.typeId === "plasma" && !ball.isMini && ball.hitCount % (ballDef.splitEvery || 7) === 0 && s.balls.length < 7) {
        const ang = Math.atan2(ball.vy, ball.vx) + (Math.random() < 0.5 ? 0.5 : -0.5);
        const spd = Math.max(520, Math.hypot(ball.vx, ball.vy));
        this._spawnBall(ball.x, ball.y, Math.cos(ang) * spd, Math.sin(ang) * spd, true, ballDef.cloneDuration || 9.5);
        this._spawnShockwave(ball.x, ball.y, 8, 56, "#c084fc", 3);
        this._addFloatingText(ball.x, ball.y - 24, "CLON PLASMA!", "#e879f9", 14);
      }

      // 3. Voltio: Electric arcs to 1-2 nearby bouncers
      if (ball.typeId === "volt") {
        this._fireElectricChain(ball, bouncer, ballDef.arcRange || 165, ballDef.arcTargets || 2, "#38bdf8");
      }

      // 4. Hiper-Goma: Kinetic speed & multiplier gain per bounce
      if (ball.typeId === "hyper") {
        ball.vx *= ballDef.speedGainPerHit || 1.045;
        ball.vy *= ballDef.speedGainPerHit || 1.045;
        clampBallSpeed(ball, TABLE.maxSpeed * 1.08);
        s.multiplier = Number((s.multiplier + (ballDef.multGainPerHit || 0.14)).toFixed(2));
      }

      // 5. Nova: Thermal charge -> Supernova area detonation!
      if (ball.typeId === "nova" && !ball.isMini) {
        ball.novaCharge = Math.min(100, ball.novaCharge + (ballDef.chargePerHit || 11) + Math.min(8, s.combo * 0.4));
        if (ball.novaCharge >= 100) {
          ball.novaCharge = 0;
          this.sound.playExplosion(1.2);
          this._triggerHitstop(0.025);
          this._addShake(12);
          this._spawnShockwave(ball.x, ball.y, 18, ballDef.detonateRadius || 185, "#fb923c", 7);
          this._spawnParticles(ball.x, ball.y, "#fef08a", 36, 380);
          this._awardPoints(550, ball.x, ball.y - 36, "#fef08a", true);
          this._addFloatingText(ball.x, ball.y - 56, "SUPERNOVA!", "#fb923c", 20);
          this._triggerAreaBouncers(ball, ball.x, ball.y, ballDef.detonateRadius || 185, 2.5, null, bouncer.id);
        }
      }

      // === ROGUELITE ON-HIT SYNERGIES ===
      // Ghost Ball every 10 hits
      const ghostStacks = s.runUpgrades.ghost_ball || 0;
      if (ghostStacks > 0 && !ball.isMini && s.totalRunHits % Math.max(5, 11 - ghostStacks) === 0 && s.balls.length < 7) {
        const ang = -Math.PI * 0.3 - Math.random() * Math.PI * 0.4;
        this._spawnBall(ball.x, ball.y, Math.cos(ang) * 580, Math.sin(ang) * 580, true, 6.5);
        this._addFloatingText(ball.x, ball.y - 22, "FANTASMA!", "#bae6fd", 13);
      }

      // Tormenta x5: Auto chain lightning when multiplier >= 5x
      const stormStacks = s.runUpgrades.chain_x5 || 0;
      if (stormStacks > 0 && s.multiplier >= 5.0) {
        this._fireElectricChain(ball, bouncer, 170, stormStacks, "#38bdf8");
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
          this._awardPoints(pts * (scoreScale - 1.0) / Math.max(1, this.state.multiplier), b.x, b.y - 28, "#fef08a", false);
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

    // Combo gradually boosts multiplier every 4 hits
    if (s.combo % 4 === 0) {
      s.multiplier = Number((s.multiplier + 0.25).toFixed(2));
    }

    // Combo Singularity Epic Upgrade
    const singStacks = s.runUpgrades.combo_singularity || 0;
    if (singStacks > 0) {
      const milestone = Math.floor(s.combo / 15);
      if (milestone > s.lastSingularityMilestone) {
        s.lastSingularityMilestone = milestone;
        s.multiplier = Number((s.multiplier + 1.5 * singStacks).toFixed(2));
        s.runCoinsCollected += 3 * singStacks;
        this.sound.playCoin(5);
        this._addFloatingText(250, 290, `SINGULARIDAD +${(1.5 * singStacks).toFixed(1)}x!`, "#fde047", 19);
      }
    }
  }

  _addOverdrive(amount) {
    const s = this.state;
    if (s.overdriveTimer > 0) return; // Already in Fever
    s.overdriveCharge = Math.min(100, s.overdriveCharge + amount);
    if (s.overdriveCharge >= 100) {
      s.overdriveTimer = s.overdriveMaxDuration;
      this.sound.playOverdrive();
      this._triggerHitstop(0.022);
      this._addShake(9);
      this._spawnShockwave(250, 340, 30, 280, "#f472b6", 7);
      this._addFloatingText(250, 320, "OVERDRIVE x2!", "#f472b6", 24);
    }
  }

  _awardPoints(basePoints, x, y, color, isBig = false) {
    const s = this.state;
    const odMult = s.overdriveTimer > 0 ? 2.0 : 1.0;
    const echoMult = s.echoDoubleTimer > 0 ? 2.0 : 1.0;
    const total = Math.max(10, Math.round(basePoints * s.multiplier * odMult * echoMult));

    s.levelScore += total;
    s.totalScore += total;

    const fontSize = isBig ? 18 : total >= 1000 ? 17 : total >= 400 ? 15 : 13;
    const label = isBig ? `+${total.toLocaleString("es-ES")}!` : `+${total.toLocaleString("es-ES")}`;
    this._addFloatingText(x, y, label, color, fontSize);
    return total;
  }

  _checkLevelCleared() {
    const s = this.state;
    if (s.phase !== "playing") return false;
    const bossDead = s.isBossLevel && s.boss && !s.boss.alive;
    const scoreReached = s.levelScore >= s.targetScore;
    if (!bossDead && !scoreReached) return false;

    s.phase = "level_clear";
    s.levelClearDelay = 0.9;
    this.sound.playLevelUp();
    this._triggerHitstop(0.024);
    this._addShake(8);
    this._spawnShockwave(250, 320, 20, 270, "#10b981", 6);
    this._spawnParticles(250, 320, "#fbbf24", 35, 360);
    this._addFloatingText(250, 290, `¡NIVEL ${s.level} SUPERADO!`, "#10b981", 23);

    // Clear bonus coins for remaining balls!
    const clearBonusCoins = Math.round((8 + s.level * 3 + s.ballsLeft * 4) * (1 + (this.save.data.upgrades.coinMult || 0) * 0.2));
    s.runCoinsCollected += clearBonusCoins;
    this._addFloatingText(250, 326, `+${clearBonusCoins} 🪙 BONUS`, "#fbbf24", 16);

    // Persist mid-run progress stats immediately
    this._updateBestStatsOnly();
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

    const coinMult = 1 + (this.save.data.upgrades.coinMult || 0) * 0.2;
    const scoreCoins = Math.floor(Math.sqrt(Math.max(0, s.totalScore)) * 0.48);
    const levelCoins = Math.max(0, s.level - 1) * 14;
    const comboCoins = Math.floor(s.maxCombo * 0.85);
    const earnedCoins = Math.max(12, Math.round((scoreCoins + levelCoins + comboCoins) * coinMult) + s.runCoinsCollected);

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

      // Spring-damper squash & stretch recovery
      const springForce = -b.squash * 190;
      b.squashVel = (b.squashVel + springForce * dt) * Math.exp(-11 * dt);
      b.squash += b.squashVel * dt;
      if (Math.abs(b.squash) < 0.005 && Math.abs(b.squashVel) < 0.05) {
        b.squash = 0;
        b.squashVel = 0;
      }

      // Orbiting shields / dynamic bouncers
      if (b.orbit) {
        b.orbit.angle += b.orbit.speed * dt;
        b.x = b.orbit.cx + Math.cos(b.orbit.angle) * b.orbit.r;
        b.y = b.orbit.cy + Math.sin(b.orbit.angle) * b.orbit.r;
      }
    }
  }

  _updateEffects(dt) {
    const s = this.state;

    // Particles with gravity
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

    // Shockwaves
    for (let i = s.shockwaves.length - 1; i >= 0; i--) {
      const r = s.shockwaves[i];
      r.life -= dt;
      if (r.life <= 0) s.shockwaves.splice(i, 1);
    }

    // Lightning bolts
    for (let i = s.bolts.length - 1; i >= 0; i--) {
      const b = s.bolts[i];
      b.life -= dt;
      if (b.life <= 0) s.bolts.splice(i, 1);
    }

    // Floating score texts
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
