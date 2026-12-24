// NOVA PINBALL — Semi-Realistic 2.5D PBR-Inspired Canvas Renderer (60 FPS Mobile & Desktop)

import { TABLE, TABLE_WALLS, SLINGSHOTS, BOUNCER_TYPES, BALL_MAP } from "./config.js";
import { getFlipperTip } from "./physics.js";

// Shared semi-realistic studio-lit 3D sphere renderer (used by both playfield & 6-ball hangar rack!)
export function drawRealisticBall(ctx, x, y, r, typeId, spin = 0, opts = {}) {
  const def = BALL_MAP[typeId] || BALL_MAP.chrome;
  const novaCharge = opts.novaCharge || 0;
  const speed = opts.speed || 0;
  const vx = opts.vx || 0;
  const vy = opts.vy || 0;
  const dim = opts.dim || 0; // 0 = full lit, 0..1 = dimmer resting light (for unselected rack balls)
  const time = opts.time || 0;
  const skipShadow = Boolean(opts.skipShadow);

  const speedRatio = Math.min(1, speed / 950);

  // 1. Dual-layer realistic shadow (ambient occlusion + directional lifted shadow)
  if (!skipShadow) {
    const offX = 4.5 + speedRatio * 7.5;
    const offY = 7 + speedRatio * 9.5;
    ctx.save();
    // Soft ambient shadow
    const shGrad = ctx.createRadialGradient(x + offX, y + offY, r * 0.1, x + offX, y + offY, r * 1.35);
    shGrad.addColorStop(0, `rgba(0, 0, 0, ${0.72 - speedRatio * 0.18})`);
    shGrad.addColorStop(0.6, `rgba(0, 0, 0, ${0.38 - speedRatio * 0.1})`);
    shGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = shGrad;
    ctx.beginPath();
    ctx.ellipse(x + offX, y + offY, r * 1.25, r * 1.12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(x, y);

  // Subtle kinetic stretch for Hyper-Goma at high speed
  if (typeId === "hyper" && speed > 420) {
    const ang = Math.atan2(vy, vx);
    const stretch = 1 + Math.min(0.15, (speed - 420) / 3600);
    ctx.rotate(ang);
    ctx.scale(stretch, 1 / stretch);
    ctx.rotate(-ang);
  }

  // Optional subtle outer emission halo for energy spheres
  if (dim < 0.5 && (typeId === "nova" || typeId === "plasma" || typeId === "volt" || opts.selectedGlow)) {
    const haloColor =
      typeId === "nova" && novaCharge > 55
        ? "#fef08a"
        : def.colorSecondary;
    ctx.shadowColor = haloColor;
    ctx.shadowBlur = opts.selectedGlow ? 22 : typeId === "nova" ? 10 + (novaCharge / 100) * 16 : 12;
  }

  // 2. Base PBR-like metallic/dielectric sphere shading
  const baseGrad = ctx.createRadialGradient(-r * 0.35, -r * 0.38, r * 0.05, 0, 0, r * 1.04);
  if (typeId === "chrome") {
    // True liquid mirror-chrome steel gradient
    baseGrad.addColorStop(0, "#ffffff");
    baseGrad.addColorStop(0.22, "#e2e8f0");
    baseGrad.addColorStop(0.48, "#64748b");
    baseGrad.addColorStop(0.72, "#1e293b");
    baseGrad.addColorStop(0.9, "#475569"); // floor bounce reflection
    baseGrad.addColorStop(1, "#0b1120");
  } else if (typeId === "tungsten") {
    // Forged dark matte gunmetal tungsten
    baseGrad.addColorStop(0, "#cbd5e1");
    baseGrad.addColorStop(0.25, "#526072");
    baseGrad.addColorStop(0.62, "#1f2937");
    baseGrad.addColorStop(0.88, "#111827");
    baseGrad.addColorStop(1, "#05070c");
  } else if (typeId === "plasma") {
    // Smoked glass containing violet/cyan ionized core
    baseGrad.addColorStop(0, "#fdf4ff");
    baseGrad.addColorStop(0.26, "#c084fc");
    baseGrad.addColorStop(0.62, "#4c1d95");
    baseGrad.addColorStop(0.88, "#1e1b4b");
    baseGrad.addColorStop(1, "#09071a");
  } else if (typeId === "volt") {
    // High-voltage cobalt-steel containment sphere
    baseGrad.addColorStop(0, "#f0f9ff");
    baseGrad.addColorStop(0.28, "#38bdf8");
    baseGrad.addColorStop(0.65, "#1d4ed8");
    baseGrad.addColorStop(0.9, "#0f172a");
    baseGrad.addColorStop(1, "#040814");
  } else if (typeId === "hyper") {
    // Glossy emerald-rose industrial elastomer
    baseGrad.addColorStop(0, "#f0fdf4");
    baseGrad.addColorStop(0.3, "#22c55e");
    baseGrad.addColorStop(0.68, "#14532d");
    baseGrad.addColorStop(0.92, "#3f1325");
    baseGrad.addColorStop(1, "#0a0d12");
  } else if (typeId === "nova") {
    // Molten forged solar alloy
    if (novaCharge > 50) {
      baseGrad.addColorStop(0, "#ffffff");
      baseGrad.addColorStop(0.35, "#fde047");
      baseGrad.addColorStop(0.72, "#ea580c");
      baseGrad.addColorStop(1, "#431407");
    } else {
      baseGrad.addColorStop(0, "#fff7ed");
      baseGrad.addColorStop(0.28, "#fb923c");
      baseGrad.addColorStop(0.64, "#9a3412");
      baseGrad.addColorStop(0.88, "#291009");
      baseGrad.addColorStop(1, "#0c0707");
    }
  } else {
    baseGrad.addColorStop(0, def.colorCore);
    baseGrad.addColorStop(0.4, def.colorPrimary);
    baseGrad.addColorStop(0.82, def.colorSecondary);
    baseGrad.addColorStop(1, "#090f1d");
  }

  ctx.fillStyle = baseGrad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  // 3. Clipped internal rotating 3D surface details & environment reflection
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r - 0.5, 0, Math.PI * 2);
  ctx.clip();

  // Subtle curved studio horizon reflection band (gives true metallic/glass realism!)
  const horizonGrad = ctx.createLinearGradient(0, -r, 0, r);
  horizonGrad.addColorStop(0, "rgba(255, 255, 255, 0.22)");
  horizonGrad.addColorStop(0.42, "rgba(255, 255, 255, 0.0)");
  horizonGrad.addColorStop(0.5, "rgba(6, 10, 20, 0.35)");
  horizonGrad.addColorStop(0.78, "rgba(56, 189, 248, 0.14)");
  horizonGrad.addColorStop(1, "rgba(255, 255, 255, 0.18)");
  ctx.fillStyle = horizonGrad;
  ctx.fillRect(-r, -r, r * 2, r * 2);

  // Material-specific rotating physical markings
  ctx.save();
  ctx.rotate(spin);

  if (typeId === "chrome") {
    // Precision machined equator seam + crisp sky reflection arc
    ctx.strokeStyle = "rgba(255, 255, 255, 0.38)";
    ctx.lineWidth = Math.max(1.2, r * 0.12);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.85, r * 0.32, 0.3, 0.2, 2.3);
    ctx.stroke();
  } else if (typeId === "tungsten") {
    // Recessed forged armor panels with glowing molten amber core cracks
    ctx.strokeStyle = "rgba(245, 158, 11, 0.82)";
    ctx.lineWidth = Math.max(1.2, r * 0.11);
    ctx.beginPath();
    ctx.moveTo(-r * 0.9, 0);
    ctx.lineTo(r * 0.9, 0);
    ctx.moveTo(0, -r * 0.9);
    ctx.lineTo(0, r * 0.9);
    ctx.stroke();
    // Center hex weight inset
    ctx.fillStyle = "#1e293b";
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = Math.max(1, r * 0.09);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (typeId === "plasma") {
    // Swirling ionized plasma rings inside smoked glass
    ctx.strokeStyle = "rgba(245, 208, 254, 0.85)";
    ctx.lineWidth = Math.max(1.3, r * 0.11);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.72, r * 0.28, 0.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "rgba(56, 189, 248, 0.8)";
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.65, r * 0.26, -1.1, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.18, 0, Math.PI * 2);
    ctx.fill();
  } else if (typeId === "volt") {
    // Live crackling internal electric arcs
    const jitter = Math.sin(time * 28 + spin) * r * 0.18;
    ctx.strokeStyle = "#e0f2fe";
    ctx.lineWidth = Math.max(1.2, r * 0.1);
    ctx.beginPath();
    ctx.moveTo(-r * 0.78, -r * 0.15);
    ctx.lineTo(-r * 0.25, jitter);
    ctx.lineTo(r * 0.18, -jitter);
    ctx.lineTo(r * 0.78, r * 0.15);
    ctx.stroke();
    ctx.strokeStyle = "rgba(129, 140, 248, 0.8)";
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
    ctx.stroke();
  } else if (typeId === "hyper") {
    // Industrial high-grip dual-tone kinetic stripes
    ctx.strokeStyle = "rgba(244, 63, 94, 0.88)";
    ctx.lineWidth = Math.max(2, r * 0.2);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.54, 0.15, Math.PI - 0.15);
    ctx.stroke();
    ctx.strokeStyle = "rgba(134, 239, 172, 0.78)";
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.54, Math.PI + 0.15, Math.PI * 2 - 0.15);
    ctx.stroke();
  } else if (typeId === "nova") {
    // Solar flare core + magma fissures
    const coreG = ctx.createRadialGradient(0, 0, 1, 0, 0, r * 0.68);
    coreG.addColorStop(0, "#ffffff");
    coreG.addColorStop(0.5, "#fde047");
    coreG.addColorStop(1, "rgba(234, 88, 12, 0)");
    ctx.fillStyle = coreG;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.68, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 237, 213, 0.75)";
    ctx.lineWidth = Math.max(1.1, r * 0.08);
    for (let k = 0; k < 3; k++) {
      const a = (k * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * r * 0.75, Math.sin(a) * r * 0.75);
      ctx.stroke();
    }
  }
  ctx.restore();

  // 4. Studio softbox curved glass highlight (upper-left) + crisp pin light
  const specGrad = ctx.createRadialGradient(-r * 0.34, -r * 0.36, 0.5, -r * 0.34, -r * 0.36, r * 0.48);
  specGrad.addColorStop(0, "rgba(255, 255, 255, 0.94)");
  specGrad.addColorStop(0.45, "rgba(255, 255, 255, 0.32)");
  specGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = specGrad;
  ctx.beginPath();
  ctx.ellipse(-r * 0.32, -r * 0.36, r * 0.38, r * 0.24, -0.58, 0, Math.PI * 2);
  ctx.fill();

  // Warm rim bounce on lower-right edge (gives strong 3D spherical volume)
  ctx.strokeStyle = "rgba(255, 255, 255, 0.26)";
  ctx.lineWidth = Math.max(1, r * 0.08);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.86, 0.35, 1.45);
  ctx.stroke();

  // Dimming overlay if resting unselected in showcase tray
  if (dim > 0) {
    ctx.fillStyle = `rgba(4, 8, 16, ${Math.min(0.68, dim)})`;
    ctx.fillRect(-r, -r, r * 2, r * 2);
  }

  ctx.restore();

  // Subtle physical outer rim bevel
  ctx.strokeStyle = dim > 0.3 ? "rgba(148, 163, 184, 0.22)" : "rgba(255, 255, 255, 0.38)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, r - 0.3, 0, Math.PI * 2);
  ctx.stroke();

  // Nova thermal charge ring when active in playfield
  if (typeId === "nova" && novaCharge > 0) {
    ctx.strokeStyle = "#fef08a";
    ctx.shadowColor = "#fb923c";
    ctx.shadowBlur = 8;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, r + 4.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, novaCharge / 100));
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  ctx.restore();
}

export class PinballRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false });
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.scale = 1;
    this.offsetX = 0;
    this.offsetY = 0;

    // Load photorealistic titanium & carbon-fiber playfield deck texture
    this.deckImg = new Image();
    this.deckReady = false;
    this.deckImg.onload = () => {
      this.deckReady = true;
    };
    this.deckImg.src = "./assets/playfield-deck.webp";

    this.resize();
  }

  resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    const cssW = Math.max(240, Math.floor(rect.width));
    const cssH = Math.max(320, Math.floor(rect.height));

    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(cssW * this.dpr);
    this.canvas.height = Math.floor(cssH * this.dpr);

    const scaleX = cssW / TABLE.width;
    const scaleY = cssH / TABLE.height;
    this.scale = Math.min(scaleX, scaleY);
    this.offsetX = (cssW - TABLE.width * this.scale) * 0.5;
    this.offsetY = (cssH - TABLE.height * this.scale) * 0.5;
  }

  clientToTable(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const lx = (clientX - rect.left - this.offsetX) / this.scale;
    const ly = (clientY - rect.top - this.offsetY) / this.scale;
    return { x: lx, y: ly };
  }

  render(state) {
    const ctx = this.ctx;
    const dpr = this.dpr;
    const w = this.canvas.width / dpr;
    const h = this.canvas.height / dpr;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Outer dark brushed metal cabinet chassis surround
    const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.35, 30, w * 0.5, h * 0.5, Math.max(w, h) * 0.8);
    if (state.overdriveTimer > 0) {
      bgGrad.addColorStop(0, "#1d0f29");
      bgGrad.addColorStop(1, "#05060a");
    } else {
      bgGrad.addColorStop(0, "#131922");
      bgGrad.addColorStop(1, "#05070b");
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Apply table scale + proportional shake + nudge jolt
    const shakeX = (Math.random() * 2 - 1) * state.shakeIntensity + state.nudgeOffsetX;
    const shakeY = (Math.random() * 2 - 1) * state.shakeIntensity + state.nudgeOffsetY;

    ctx.translate(this.offsetX + shakeX * this.scale, this.offsetY + shakeY * this.scale);
    ctx.scale(this.scale, this.scale);

    // 1. Semi-realistic Titanium/Carbon Playfield Deck + Dynamic Floor Lighting
    this._drawCabinetBase(ctx, state);

    // 1b. HUGE Recessed Holographic Center Score, Multiplier & Combo Reactor Display
    this._drawCenterReactorHud(ctx, state);

    // 2. Bottom Emergency Laser Barrier
    if (state.shieldCharges > 0) {
      this._drawEmergencyShield(ctx, state);
    }

    // 3. Recessed Machined Quantum Portals
    for (const p of state.portals) {
      this._drawPortal(ctx, p, state.time);
    }

    // 4. Aiming Slingshot Line & Power Ring
    if (state.phase === "aiming") {
      this._drawAimVisuals(ctx, state);
    }

    // 5. Cast-Aluminum Slingshots (only once installed via Draft!)
    if (state.slingshotsInstalled) {
      this._drawSlingshots(ctx, state);
    }

    // 6. Semi-Realistic Pop-Bumpers & Boss Reactor Core
    for (const b of state.bouncers) {
      if (b.alive) this._drawBouncer(ctx, b, state);
    }

    // 7. Forged Titanium Flippers with Rubber Sleeves & Hex Pivots
    this._drawFlipper(ctx, state.flippers.left, state);
    this._drawFlipper(ctx, state.flippers.right, state);

    // 8. Shockwaves
    this._drawEffectsUnderBalls(ctx, state);

    // 9. Studio-Lit 3D Balls
    for (const ball of state.balls) {
      this._drawBall(ctx, ball, state);
    }

    // 10. Hot-Metal Spark Streaks & Electric Arcs
    this._drawParticlesAndBolts(ctx, state);

    // 11. Floating Score Popups
    this._drawFloatingTexts(ctx, state);

    // 12. Subtle Tempered Arcade Glass Glare Overlay
    this._drawCabinetGlassSheen(ctx, state);

    ctx.restore();
  }

  _drawCabinetBase(ctx, state) {
    const t = state.time;
    const isFever = state.overdriveTimer > 0;
    const comboPulse = Math.min(1, state.combo / 22);

    // Outer recessed cabinet drop shadow
    ctx.save();
    ctx.beginPath();
    this._tracePlayfieldPath(ctx, 2, false);
    ctx.shadowColor = isFever ? "rgba(244, 114, 182, 0.38)" : "rgba(0, 0, 0, 0.85)";
    ctx.shadowBlur = 32;
    ctx.fillStyle = "#080b10";
    ctx.fill();
    ctx.restore();

    // Clip inside recessed playfield bed
    ctx.save();
    ctx.beginPath();
    this._tracePlayfieldPath(ctx, 0, false);
    ctx.clip();

    // Real semi-realistic titanium + carbon fiber playfield deck image
    if (this.deckReady) {
      ctx.drawImage(this.deckImg, 12, 10, TABLE.width - 24, TABLE.height - 16);
      // Subtle atmospheric dark tint so active bumpers & metallic spheres command focus
      const tintGrad = ctx.createLinearGradient(0, 20, 0, TABLE.height);
      if (isFever) {
        tintGrad.addColorStop(0, "rgba(42, 10, 44, 0.42)");
        tintGrad.addColorStop(0.55, "rgba(18, 12, 34, 0.34)");
        tintGrad.addColorStop(1, "rgba(6, 7, 14, 0.62)");
      } else {
        tintGrad.addColorStop(0, "rgba(7, 13, 24, 0.34)");
        tintGrad.addColorStop(0.55, "rgba(6, 10, 18, 0.28)");
        tintGrad.addColorStop(1, "rgba(4, 6, 11, 0.65)");
      }
      ctx.fillStyle = tintGrad;
      ctx.fillRect(0, 0, TABLE.width, TABLE.height);
    } else {
      const floorGrad = ctx.createLinearGradient(0, 20, 0, TABLE.height);
      floorGrad.addColorStop(0, "#141c28");
      floorGrad.addColorStop(1, "#070a10");
      ctx.fillStyle = floorGrad;
      ctx.fillRect(0, 0, TABLE.width, TABLE.height);
    }

    // Dynamic volumetric light blooms reflected onto the carbon/titanium deck!
    ctx.save();
    ctx.globalCompositeOperation = "screen";

    // Center reactor deck underglow responsive to combo & overdrive
    const haloR = 148 + comboPulse * 38 + Math.sin(t * 2.6) * 6;
    const haloGrad = ctx.createRadialGradient(250, 320, 12, 250, 320, haloR);
    if (isFever) {
      haloGrad.addColorStop(0, "rgba(244, 63, 94, 0.36)");
      haloGrad.addColorStop(0.55, "rgba(192, 132, 252, 0.14)");
      haloGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
    } else {
      haloGrad.addColorStop(0, `rgba(56, 189, 248, ${0.12 + comboPulse * 0.18})`);
      haloGrad.addColorStop(0.6, "rgba(14, 165, 233, 0.04)");
      haloGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
    }
    ctx.fillStyle = haloGrad;
    ctx.beginPath();
    ctx.arc(250, 320, haloR, 0, Math.PI * 2);
    ctx.fill();

    // Dynamic colored bounce light cast onto floor by flashing bouncers & active balls
    for (const b of state.bouncers) {
      if (!b.alive || b.hitFlash < 0.05) continue;
      const def = BOUNCER_TYPES[b.type] || BOUNCER_TYPES.standard;
      const rad = b.radius * (3.2 + b.hitFlash * 1.4);
      const lg = ctx.createRadialGradient(b.x, b.y, b.radius * 0.4, b.x, b.y, rad);
      lg.addColorStop(0, def.color);
      lg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalAlpha = b.hitFlash * 0.45;
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.arc(b.x, b.y, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // Recessed drain bay warning illumination
    const drainGrad = ctx.createLinearGradient(0, 744, 0, TABLE.height);
    drainGrad.addColorStop(0, "rgba(244, 63, 94, 0)");
    drainGrad.addColorStop(1, "rgba(225, 29, 72, 0.32)");
    ctx.fillStyle = drainGrad;
    ctx.fillRect(142, 744, 216, 80);

    // Deep cabinet inner wall cast shadow (creates genuine 3D recessed cavity depth!)
    ctx.strokeStyle = "rgba(0, 0, 0, 0.82)";
    ctx.lineWidth = 22;
    ctx.beginPath();
    this._tracePlayfieldPath(ctx, -4, true);
    ctx.stroke();

    ctx.restore();

    // 3D Extruded Machined Stainless-Steel Outer Rail Frame (open drain chute at bottom)
    // Outer dark bevel base
    ctx.lineWidth = 13;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#0b0f17";
    ctx.beginPath();
    this._tracePlayfieldPath(ctx, 3.5, true);
    ctx.stroke();

    // Machined brushed titanium rail body
    const railGrad = ctx.createLinearGradient(0, 20, TABLE.width, TABLE.height);
    railGrad.addColorStop(0, "#475569");
    railGrad.addColorStop(0.18, "#e2e8f0");
    railGrad.addColorStop(0.4, "#334155");
    railGrad.addColorStop(0.65, "#cbd5e1");
    railGrad.addColorStop(0.85, "#475569");
    railGrad.addColorStop(1, "#1e293b");
    ctx.lineWidth = 8.5;
    ctx.strokeStyle = railGrad;
    ctx.beginPath();
    this._tracePlayfieldPath(ctx, 2, true);
    ctx.stroke();

    // Crisp specular edge ridge on top of metallic rail
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
    ctx.beginPath();
    this._tracePlayfieldPath(ctx, 4.2, true);
    ctx.stroke();

    // Recessed inner LED light channel along metallic rail
    ctx.save();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = isFever ? "#f472b6" : state.combo >= 8 ? "#fbbf24" : "#38bdf8";
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = isFever ? 16 : 9;
    ctx.beginPath();
    this._tracePlayfieldPath(ctx, -2, true);
    ctx.stroke();
    ctx.restore();

    // Physical hex mounting bolts along left/right rails
    const boltPoints = [
      [20, 280], [20, 420], [20, 560],
      [480, 280], [480, 420], [480, 560],
      [88, 72], [412, 72], [250, 20]
    ];
    for (const [bx, by] of boltPoints) {
      this._drawHexBolt(ctx, bx, by, 3.3);
    }

    // Brushed steel lower funnel guide rails
    for (const w of TABLE_WALLS) {
      if (w.type !== "guide") continue;
      // Soft shadow on carbon deck
      ctx.strokeStyle = "rgba(0, 0, 0, 0.72)";
      ctx.lineWidth = 13;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(w.x1 + 3.5, w.y1 + 6);
      ctx.lineTo(w.x2 + 3.5, w.y2 + 6);
      ctx.stroke();

      // Machined dark collar
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 9.5;
      ctx.beginPath();
      ctx.moveTo(w.x1, w.y1);
      ctx.lineTo(w.x2, w.y2);
      ctx.stroke();

      // Brushed stainless steel top bar
      const gGrad = ctx.createLinearGradient(w.x1, w.y1, w.x2, w.y2);
      gGrad.addColorStop(0, "#cbd5e1");
      gGrad.addColorStop(0.5, "#64748b");
      gGrad.addColorStop(1, "#e2e8f0");
      ctx.strokeStyle = gGrad;
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(w.x1, w.y1);
      ctx.lineTo(w.x2, w.y2);
      ctx.stroke();

      // Specular line + mounting bolts
      ctx.strokeStyle = "rgba(255,255,255,0.65)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(w.x1, w.y1 - 1.5);
      ctx.lineTo(w.x2, w.y2 - 1.5);
      ctx.stroke();

      this._drawHexBolt(ctx, w.x1, w.y1, 3.6);
      this._drawHexBolt(ctx, w.x2, w.y2, 3.6);
    }
  }

  _drawHexBolt(ctx, x, y, r) {
    ctx.save();
    ctx.translate(x, y);
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 0.4, 0, 0, r);
    g.addColorStop(0, "#f1f5f9");
    g.addColorStop(0.6, "#64748b");
    g.addColorStop(1, "#0f172a");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    // Recessed hex socket
    ctx.fillStyle = "#0b1120";
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _tracePlayfieldPath(ctx, inset = 0, openBottom = false) {
    const r = TABLE.archRadius + inset;
    const lx = TABLE.wallPad - inset;
    const rx = TABLE.width - TABLE.wallPad + inset;
    const drainBot = TABLE.height - 6;

    if (openBottom) {
      ctx.moveTo(142 - inset, drainBot);
      ctx.lineTo(142 - inset, 730);
      ctx.lineTo(lx, 598);
      ctx.lineTo(lx, TABLE.archCenterY);
      ctx.arc(TABLE.archCenterX, TABLE.archCenterY, r, Math.PI, 0, false);
      ctx.lineTo(rx, 598);
      ctx.lineTo(358 + inset, 730);
      ctx.lineTo(358 + inset, drainBot);
    } else {
      ctx.moveTo(lx, 598);
      ctx.lineTo(lx, TABLE.archCenterY);
      ctx.arc(TABLE.archCenterX, TABLE.archCenterY, r, Math.PI, 0, false);
      ctx.lineTo(rx, 598);
      ctx.lineTo(358 + inset, 730);
      ctx.lineTo(358 + inset, TABLE.height + 16);
      ctx.lineTo(142 - inset, TABLE.height + 16);
      ctx.lineTo(142 - inset, 730);
      ctx.closePath();
    }
  }

  // HUGE Recessed Center Holographic Score, Multiplier, Combo & Level Ring Display
  _drawCenterReactorHud(ctx, state) {
    const cx = 250;
    const cy = 330;
    const ringR = 96;
    const isFever = state.overdriveTimer > 0;
    const pop = 1 + (state.scorePop || 0) * 0.14;

    const span = Math.max(1, state.targetScore - (state.prevTargetScore || 0));
    const progress = Math.max(0, Math.min(1, (state.totalScore - (state.prevTargetScore || 0)) / span));

    ctx.save();
    ctx.translate(cx, cy);

    // Dark smoked glass circular recess inside the titanium reactor rings for maximum legibility
    const dishGrad = ctx.createRadialGradient(0, 0, 8, 0, 0, ringR + 6);
    dishGrad.addColorStop(0, isFever ? "rgba(38, 10, 44, 0.84)" : "rgba(6, 12, 22, 0.82)");
    dishGrad.addColorStop(0.82, "rgba(5, 9, 17, 0.72)");
    dishGrad.addColorStop(1, "rgba(5, 9, 17, 0)");
    ctx.fillStyle = dishGrad;
    ctx.beginPath();
    ctx.arc(0, 0, ringR + 6, 0, Math.PI * 2);
    ctx.fill();

    // Recessed progress track ring
    ctx.strokeStyle = "rgba(148, 163, 184, 0.2)";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, ringR, 0, Math.PI * 2);
    ctx.stroke();

    // Luminous progress arc toward next level
    if (progress > 0.002) {
      ctx.save();
      ctx.strokeStyle = isFever ? "#f472b6" : state.isBossLevel ? "#f43f5e" : "#38bdf8";
      ctx.shadowColor = ctx.strokeStyle;
      ctx.shadowBlur = 14;
      ctx.lineWidth = 6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(0, 0, ringR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
      ctx.stroke();
      ctx.restore();
    }

    // Subtle inner hairline reticle
    ctx.strokeStyle = "rgba(148, 163, 184, 0.12)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, ringR - 11, 0, Math.PI * 2);
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    // Top Label: Level & Target
    ctx.font = "700 11px 'JetBrains Mono', monospace";
    ctx.fillStyle = state.isBossLevel ? "#fda4af" : "rgba(186, 230, 253, 0.78)";
    const lvlTxt = state.isBossLevel
      ? `JEFE ${state.level} · META ${state.targetScore.toLocaleString("es-ES")}`
      : `NIVEL ${state.level} · META ${state.targetScore.toLocaleString("es-ES")}`;
    ctx.fillText(lvlTxt, 0, -54);

    // HUGE Center Score Number with punchy hit pop!
    const scoreStr = Math.floor(state.totalScore || 0).toLocaleString("es-ES");
    const scoreFontSize = scoreStr.length >= 8 ? 34 : scoreStr.length >= 6 ? 42 : scoreStr.length >= 4 ? 52 : 62;
    ctx.save();
    ctx.translate(0, -6);
    ctx.scale(pop, pop);
    ctx.font = `800 ${scoreFontSize}px 'Space Grotesk', sans-serif`;
    ctx.shadowColor = isFever ? "rgba(244, 114, 182, 0.75)" : "rgba(56, 189, 248, 0.65)";
    ctx.shadowBlur = 18;
    ctx.fillStyle = "#f8fafc";
    ctx.fillText(scoreStr, 0, 0);
    ctx.restore();

    // BIG Multiplier Readout right beneath the huge score
    const multVal = state.multiplier || 1.0;
    const multColor = isFever ? "#f472b6" : multVal >= 4 ? "#fbbf24" : "#34d399";
    ctx.save();
    ctx.font = "800 28px 'JetBrains Mono', monospace";
    ctx.shadowColor = multColor;
    ctx.shadowBlur = 14;
    ctx.fillStyle = multColor;
    ctx.fillText(`×${multVal.toFixed(1)}`, 0, 40);
    ctx.restore();

    // Combo / Overdrive Status Line at bottom of reactor
    ctx.font = "700 12px 'JetBrains Mono', monospace";
    if (isFever) {
      ctx.fillStyle = "#fde047";
      ctx.fillText(`🔥 OVERDRIVE ×2 · ${state.overdriveTimer.toFixed(1)}s`, 0, 68);
    } else if (state.combo > 0) {
      ctx.fillStyle = state.combo >= 10 ? "#fbbf24" : "#7dd3fc";
      ctx.fillText(`COMBO ${state.combo}`, 0, 68);
    } else if (state.bouncers.length === 0) {
      ctx.fillStyle = "rgba(148, 163, 184, 0.72)";
      ctx.fillText("PALAS: +1 PT", 0, 68);
    } else {
      ctx.fillStyle = "rgba(148, 163, 184, 0.55)";
      ctx.fillText(`${state.bouncers.filter((b) => b.alive).length} BUMPERS`, 0, 68);
    }

    ctx.restore();
  }

  _drawEmergencyShield(ctx, state) {
    const pulse = 0.72 + Math.sin(state.time * 7) * 0.25;
    const y = 782;
    ctx.save();
    // Side laser emitter nozzles
    this._drawHexBolt(ctx, 152, y, 5.5);
    this._drawHexBolt(ctx, 348, y, 5.5);

    ctx.strokeStyle = `rgba(56, 189, 248, ${pulse})`;
    ctx.shadowColor = "#38bdf8";
    ctx.shadowBlur = 18;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(156, y);
    ctx.lineTo(344, y);
    ctx.stroke();

    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(158, y);
    ctx.lineTo(342, y);
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.fillStyle = "#bae6fd";
    ctx.font = "700 10px 'JetBrains Mono', monospace";
    ctx.textAlign = "center";
    ctx.fillText(`BARRERA LÁSER ×${state.shieldCharges}`, 250, y + 16);
    ctx.restore();
  }

  _drawPortal(ctx, p, time) {
    ctx.save();
    ctx.translate(p.x, p.y);
    const spin = time * 3.0 + p.phase;
    const r = p.radius;

    // Recessed machined steel ring bolted into floor
    const housingGrad = ctx.createLinearGradient(-r, -r, r, r);
    housingGrad.addColorStop(0, "#94a3b8");
    housingGrad.addColorStop(0.5, "#1e293b");
    housingGrad.addColorStop(1, "#475569");
    ctx.fillStyle = housingGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r + 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Inner dark pit
    ctx.fillStyle = "#04060d";
    ctx.beginPath();
    ctx.arc(0, 0, r + 0.5, 0, Math.PI * 2);
    ctx.fill();

    // Volumetric glow aura
    const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 1.35);
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(0.32, p.color);
    grad.addColorStop(0.72, "rgba(15, 23, 42, 0.3)");
    grad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.35, 0, Math.PI * 2);
    ctx.fill();

    // Swirling vortex coils
    ctx.save();
    ctx.rotate(spin);
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 3; i++) {
      ctx.rotate((Math.PI * 2) / 3);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.78, 0, 1.4);
      ctx.stroke();
    }
    ctx.restore();

    // Tiny bolts around emitter flange
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      this._drawHexBolt(ctx, Math.cos(a) * (r + 2.5), Math.sin(a) * (r + 2.5), 2);
    }

    ctx.restore();
  }

  _drawSlingshots(ctx, state) {
    SLINGSHOTS.forEach((sling, idx) => {
      const flash = state.slingshotStates[idx]?.flash || 0;
      const pts = sling.points;

      ctx.save();
      // Cast shadow on carbon playfield
      ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
      ctx.beginPath();
      ctx.moveTo(pts[0].x + 5, pts[0].y + 8);
      ctx.lineTo(pts[1].x + 5, pts[1].y + 8);
      ctx.lineTo(pts[2].x + 5, pts[2].y + 8);
      ctx.closePath();
      ctx.fill();

      // Cast-titanium machined housing plate
      const plateGrad = ctx.createLinearGradient(pts[0].x, pts[0].y, pts[2].x, pts[1].y);
      plateGrad.addColorStop(0, flash > 0.1 ? "#fef08a" : "#64748b");
      plateGrad.addColorStop(0.45, flash > 0.1 ? "#f59e0b" : "#273344");
      plateGrad.addColorStop(1, "#0f172a");

      ctx.fillStyle = plateGrad;
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 2;
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      ctx.lineTo(pts[1].x, pts[1].y);
      ctx.lineTo(pts[2].x, pts[2].y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Stretched illuminated elastomer rubber sling band around perimeter
      ctx.strokeStyle = flash > 0.1 ? "#ffffff" : "#f59e0b";
      ctx.shadowColor = "#f59e0b";
      ctx.shadowBlur = flash > 0.1 ? 22 : 10;
      ctx.lineWidth = flash > 0.1 ? 6 : 4;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      ctx.lineTo(pts[1].x, pts[1].y);
      ctx.stroke();
      ctx.shadowBlur = 0;

      // 3 Gleaming Chrome Mounting Posts at triangle vertices
      for (const p of pts) {
        this._drawHexBolt(ctx, p.x, p.y, 4.8);
      }
      ctx.restore();
    });
  }

  _drawBouncer(ctx, b, state) {
    const def = BOUNCER_TYPES[b.type] || BOUNCER_TYPES.standard;
    const isBoss = b.type === "boss";
    const flash = b.hitFlash;
    const spawnScale = b.spawnAnim > 0 ? 1 + Math.sin(b.spawnAnim * Math.PI) * 0.45 : 1;
    const sx = (1 + b.squash * 0.2) * spawnScale;
    const sy = (1 - b.squash * 0.16) * spawnScale;
    const r = b.radius;

    ctx.save();
    ctx.translate(b.x, b.y);

    // 1. Soft multi-layered shadow cast onto carbon-titanium deck
    const shGrad = ctx.createRadialGradient(5, 9, r * 0.2, 5, 9, r * 1.48);
    shGrad.addColorStop(0, "rgba(0, 0, 0, 0.78)");
    shGrad.addColorStop(0.65, "rgba(0, 0, 0, 0.35)");
    shGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = shGrad;
    ctx.beginPath();
    ctx.ellipse(5, 9, r * 1.42 * sx, r * 1.32 * sy, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.scale(sx, sy);

    // 2. Machined Stainless-Steel Pop-Bumper Skirt Ring (kicks outward on impact!)
    const skirtR = r + 4.5 + flash * 3.2;
    const skirtGrad = ctx.createLinearGradient(-skirtR, -skirtR, skirtR, skirtR);
    skirtGrad.addColorStop(0, "#e2e8f0");
    skirtGrad.addColorStop(0.32, "#64748b");
    skirtGrad.addColorStop(0.65, "#1e293b");
    skirtGrad.addColorStop(1, "#94a3b8");
    ctx.fillStyle = skirtGrad;
    ctx.beginPath();
    ctx.arc(0, 0, skirtR, 0, Math.PI * 2);
    ctx.fill();

    // Recessed dark channel between skirt and LED diffuser ring
    ctx.fillStyle = "#080c14";
    ctx.beginPath();
    ctx.arc(0, 0, r + 1.2, 0, Math.PI * 2);
    ctx.fill();

    // 3. Glowing internal LED diffuser ring
    ctx.save();
    ctx.strokeStyle = flash > 0.2 ? "#ffffff" : def.color;
    ctx.shadowColor = def.color;
    ctx.shadowBlur = 10 + flash * 20;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(0, 0, r - 0.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 4. Translucent Polycarbonate Colored Dome Cap (semi-realistic PBR dome!)
    const domeGrad = ctx.createRadialGradient(-r * 0.32, -r * 0.35, r * 0.06, 0, 0, r - 1.5);
    domeGrad.addColorStop(0, flash > 0.2 ? "#ffffff" : def.rim);
    domeGrad.addColorStop(0.36, def.color);
    domeGrad.addColorStop(0.78, def.glow);
    domeGrad.addColorStop(1, "#070b14");
    ctx.fillStyle = domeGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r - 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Machined metallic inner cap bezel (real pinball pop-bumper wafer cap!)
    ctx.strokeStyle = "rgba(255, 255, 255, 0.32)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.68, 0, Math.PI * 2);
    ctx.stroke();

    // 5. Crisp Emblem / Boss Turbine Detail
    this._drawBouncerEmblem(ctx, b, def, state.time);

    // 6. Curved Glass Specular Crescent Highlight
    const specG = ctx.createLinearGradient(-r * 0.6, -r * 0.7, r * 0.2, r * 0.1);
    specG.addColorStop(0, "rgba(255, 255, 255, 0.56)");
    specG.addColorStop(0.55, "rgba(255, 255, 255, 0.08)");
    specG.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = specG;
    ctx.beginPath();
    ctx.ellipse(-r * 0.24, -r * 0.32, r * 0.48, r * 0.26, -0.52, 0, Math.PI * 2);
    ctx.fill();

    // 4 tiny machined screws on the steel skirt flange (for non-boss or boss armor)
    const boltCount = isBoss ? 6 : 3;
    for (let i = 0; i < boltCount; i++) {
      const a = (i * Math.PI * 2) / boltCount + Math.PI / 6;
      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.arc(Math.cos(a) * (r + 2.8), Math.sin(a) * (r + 2.8), 1.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // 7. Charge pips for Prism & Bomb
    if (b.maxCharges > 0 && !isBoss) {
      const pipR = r + 9.5;
      for (let i = 0; i < b.maxCharges; i++) {
        const a = -Math.PI / 2 + (i - (b.maxCharges - 1) / 2) * 0.55;
        const px = Math.cos(a) * pipR;
        const py = Math.sin(a) * pipR;
        const filled = i < b.charges;
        ctx.fillStyle = filled ? "#ffffff" : "rgba(10, 16, 28, 0.92)";
        ctx.strokeStyle = def.color;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(px, py, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // 8. Boss Reactor Core HP Ring
    if (isBoss && b.maxHp > 0) {
      const hpRatio = Math.max(0, b.hp / b.maxHp);
      ctx.strokeStyle = "rgba(10, 15, 26, 0.88)";
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(0, 0, r + 12, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = hpRatio > 0.35 ? "#f43f5e" : "#fbbf24";
      ctx.shadowColor = ctx.strokeStyle;
      ctx.shadowBlur = 14;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, r + 12, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * hpRatio);
      ctx.stroke();
      ctx.shadowBlur = 0;

      ctx.fillStyle = "#ffffff";
      ctx.font = "800 13px 'JetBrains Mono', monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`HP ${Math.ceil(b.hp)}`, 0, 1);
    }

    ctx.restore();
  }

  _drawBouncerEmblem(ctx, b, def, time) {
    const r = b.radius;
    ctx.save();
    ctx.strokeStyle = "#ffffff";
    ctx.fillStyle = "#ffffff";
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    switch (b.type) {
      case "standard":
        ctx.globalAlpha = 0.82;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
        ctx.stroke();
        break;
      case "turbo":
        for (const oy of [-4, 4]) {
          ctx.beginPath();
          ctx.moveTo(-6.5, oy + 3);
          ctx.lineTo(0, oy - 4);
          ctx.lineTo(6.5, oy + 3);
          ctx.stroke();
        }
        break;
      case "multiplier":
        ctx.font = "800 16px 'Space Grotesk', sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("×", 0, 1);
        break;
      case "prism":
        ctx.rotate(time * 0.9);
        ctx.beginPath();
        for (let i = 0; i < 3; i++) {
          const a = -Math.PI / 2 + (i * Math.PI * 2) / 3;
          const x = Math.cos(a) * (r * 0.46);
          const y = Math.sin(a) * (r * 0.46);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.stroke();
        break;
      case "tesla":
        ctx.beginPath();
        ctx.moveTo(2, -8.5);
        ctx.lineTo(-4.5, 1);
        ctx.lineTo(0, 1);
        ctx.lineTo(-2, 8.5);
        ctx.lineTo(4.5, -1);
        ctx.lineTo(0, -1);
        ctx.closePath();
        ctx.fill();
        break;
      case "bomb":
        ctx.beginPath();
        ctx.arc(0, 1, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(0, -4.5);
        ctx.lineTo(4, -9.5);
        ctx.stroke();
        if (b.charges >= b.maxCharges - 1) {
          ctx.strokeStyle = "#fef08a";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.64 + Math.sin(time * 18) * 1.8, 0, Math.PI * 2);
          ctx.stroke();
        }
        break;
      case "coin":
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.46, 0, Math.PI * 2);
        ctx.stroke();
        ctx.font = "800 13px 'JetBrains Mono', monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("$", 0, 1);
        break;
      case "boss":
        // Spinning industrial turbine blades
        ctx.save();
        ctx.rotate(-time * 1.1);
        ctx.strokeStyle = "rgba(255, 228, 230, 0.55)";
        ctx.lineWidth = 2.4;
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * 16, Math.sin(a) * 16);
          ctx.lineTo(Math.cos(a + 0.22) * (r * 0.78), Math.sin(a + 0.22) * (r * 0.78));
          ctx.stroke();
        }
        ctx.restore();
        break;
    }

    ctx.restore();
  }

  _drawFlipper(ctx, f, state) {
    const tip = getFlipperTip(f);
    const angle = Math.atan2(tip.y - f.py, tip.x - f.px);
    const len = f.length;
    const r1 = TABLE.flipperRadiusBase;
    const r2 = TABLE.flipperRadiusTip;
    const isFever = state.overdriveTimer > 0;

    ctx.save();

    // 1. Directional Soft Drop Shadow on Carbon Deck
    ctx.save();
    ctx.translate(f.px + 5, f.py + 9);
    ctx.rotate(angle);
    ctx.fillStyle = "rgba(0, 0, 0, 0.68)";
    this._traceFlipperCapsule(ctx, len, r1 + 1, r2 + 1);
    ctx.fill();
    ctx.restore();

    // 2. Physical Forged Flipper Paddle
    ctx.translate(f.px, f.py);
    ctx.rotate(angle);

    // Outer vulcanized rubber bumper ring with neon LED trim
    ctx.shadowColor = f.flash > 0.1 ? "#ffffff" : isFever ? "#f472b6" : "#38bdf8";
    ctx.shadowBlur = f.flash > 0.1 ? 20 : 8;
    ctx.fillStyle = f.flash > 0.1 ? "#ffffff" : isFever ? "#f472b6" : "#38bdf8";
    this._traceFlipperCapsule(ctx, len, r1 + 2, r2 + 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Dark textured elastomer collar
    ctx.fillStyle = "#111827";
    this._traceFlipperCapsule(ctx, len, r1 + 0.4, r2 + 0.4);
    ctx.fill();

    // Forged brushed stainless-steel paddle plate
    const metalGrad = ctx.createLinearGradient(0, -r1, 0, r1);
    metalGrad.addColorStop(0, "#f8fafc");
    metalGrad.addColorStop(0.32, "#cbd5e1");
    metalGrad.addColorStop(0.62, "#475569");
    metalGrad.addColorStop(1, "#1e293b");
    ctx.fillStyle = metalGrad;
    this._traceFlipperCapsule(ctx, len - 1, r1 - 2.2, r2 - 2.0);
    ctx.fill();

    // Machined central recessed groove with subtle LED strip
    ctx.strokeStyle = isFever ? "#fde047" : "#7dd3fc";
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(15, 0);
    ctx.lineTo(len - 9, 0);
    ctx.stroke();

    // Machined steel pivot bushing & hex bolt
    this._drawHexBolt(ctx, 0, 0, 7.2);

    ctx.restore();
  }

  _traceFlipperCapsule(ctx, len, r1, r2) {
    ctx.beginPath();
    ctx.arc(0, 0, r1, Math.PI / 2, -Math.PI / 2, false);
    ctx.lineTo(len, -r2);
    ctx.arc(len, 0, r2, -Math.PI / 2, Math.PI / 2, false);
    ctx.closePath();
  }

  _drawAimVisuals(ctx, state) {
    const lx = TABLE.launchX;
    const ly = TABLE.launchY;
    const ballDef = BALL_MAP[state.selectedBallId] || BALL_MAP.chrome;

    ctx.save();
    // Recessed titanium launch dock socket
    const dockGrad = ctx.createRadialGradient(lx, ly, 4, lx, ly, 24);
    dockGrad.addColorStop(0, "rgba(56, 189, 248, 0.25)");
    dockGrad.addColorStop(0.75, "rgba(15, 23, 42, 0.85)");
    dockGrad.addColorStop(1, "rgba(148, 163, 184, 0.35)");
    ctx.fillStyle = dockGrad;
    ctx.beginPath();
    ctx.arc(lx, ly, 23, 0, Math.PI * 2);
    ctx.fill();

    const padPulse = 0.65 + Math.sin(state.time * 4.5) * 0.25;
    ctx.strokeStyle = `rgba(56, 189, 248, ${padPulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(lx, ly, 23, 0, Math.PI * 2);
    ctx.stroke();

    if (state.aim.active && state.aim.trajectory) {
      const { points, bouncePoints } = state.aim.trajectory;
      const power = state.aim.power;

      ctx.save();
      ctx.lineWidth = 2.6;
      ctx.lineCap = "round";
      ctx.setLineDash([5, 9]);
      ctx.lineDashOffset = -state.time * 48;
      ctx.strokeStyle = power > 0.82 ? "#fbbf24" : "#38bdf8";
      ctx.shadowColor = ctx.strokeStyle;
      ctx.shadowBlur = 10;

      ctx.beginPath();
      for (let i = 0; i < points.length; i++) {
        if (i === 0) ctx.moveTo(points[i].x, points[i].y);
        else ctx.lineTo(points[i].x, points[i].y);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      for (const bp of bouncePoints) {
        ctx.strokeStyle = bp.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(bp.x, bp.y, 8, 0, Math.PI * 2);
        ctx.stroke();
      }

      const pullDist = 26 + power * 68;
      const pullX = lx - Math.cos(state.aim.angle) * pullDist;
      const pullY = ly - Math.sin(state.aim.angle) * pullDist;

      ctx.strokeStyle = `rgba(251, 191, 36, ${0.45 + power * 0.5})`;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(pullX, pullY);
      ctx.stroke();

      this._drawHexBolt(ctx, pullX, pullY, 6.5);

      ctx.fillStyle = "rgba(6, 11, 20, 0.9)";
      ctx.strokeStyle = power > 0.82 ? "#fbbf24" : "#38bdf8";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(lx - 34, ly + 28, 68, 22, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#f8fafc";
      ctx.font = "700 11px 'JetBrains Mono', monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`${Math.round(power * 100)}%`, lx, ly + 39);
      ctx.restore();
    } else {
      ctx.fillStyle = "rgba(241, 245, 249, 0.88)";
      ctx.font = "700 11.5px 'Space Grotesk', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("ARRASTRA Y SUELTA PARA LANZAR", lx, ly - 32);
    }

    drawRealisticBall(ctx, lx, ly, TABLE.ballRadius, ballDef.id, state.time * 1.4, {
      time: state.time,
      selectedGlow: true
    });

    ctx.restore();
  }

  _drawBall(ctx, ball, state) {
    const def = BALL_MAP[ball.typeId] || BALL_MAP.chrome;
    const speed = Math.hypot(ball.vx, ball.vy);

    // Luminous combo-reactive metallic motion trail
    if (ball.trail && ball.trail.length > 1) {
      ctx.save();
      const trailColor =
        state.overdriveTimer > 0
          ? "#f472b6"
          : state.combo >= 15
          ? "#fbbf24"
          : state.combo >= 8
          ? "#c084fc"
          : def.trailColor;

      ctx.lineCap = "round";
      for (let i = 1; i < ball.trail.length; i++) {
        const p0 = ball.trail[i - 1];
        const p1 = ball.trail[i];
        const frac = i / ball.trail.length;
        ctx.strokeStyle = trailColor;
        ctx.globalAlpha = frac * (ball.isMini ? 0.38 : 0.55);
        ctx.lineWidth = ball.radius * 1.45 * frac;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    drawRealisticBall(ctx, ball.x, ball.y, ball.radius, ball.typeId, ball.spin || 0, {
      novaCharge: ball.novaCharge || 0,
      speed,
      vx: ball.vx,
      vy: ball.vy,
      time: state.time
    });
  }

  _drawEffectsUnderBalls(ctx, state) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    for (const ring of state.shockwaves) {
      const progress = 1 - ring.life / ring.maxLife;
      const radius = ring.startR + (ring.endR - ring.startR) * progress;
      ctx.strokeStyle = ring.color;
      ctx.globalAlpha = Math.max(0, (1 - progress) * 0.85);
      ctx.lineWidth = Math.max(1.2, ring.lineWidth * (1 - progress));
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  _drawParticlesAndBolts(ctx, state) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    for (const bolt of state.bolts) {
      const alpha = Math.max(0, bolt.life / bolt.maxLife);
      ctx.strokeStyle = bolt.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 3.2;
      ctx.shadowColor = bolt.color;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      for (let i = 0; i < bolt.points.length; i++) {
        const pt = bolt.points[i];
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();

      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.shadowBlur = 0;

    // Velocity-stretched glowing hot-metal spark streaks
    for (const p of state.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      const tailX = p.x - p.vx * 0.022;
      const tailY = p.y - p.vy * 0.022;

      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(1.2, p.size * 0.9 * alpha);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();

      // White-hot spark tip
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(0.8, p.size * 0.45 * alpha), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  _drawFloatingTexts(ctx, state) {
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    for (const ft of state.floatingTexts) {
      const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.45);
      const popScale = ft.life > ft.maxLife * 0.82 ? 1.22 : 1.0;
      ctx.save();
      ctx.translate(ft.x, ft.y);
      ctx.scale(popScale, popScale);
      ctx.globalAlpha = alpha;
      ctx.font = `800 ${ft.size}px 'Space Grotesk', sans-serif`;
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = "rgba(4, 7, 13, 0.92)";
      ctx.strokeText(ft.text, 0, 0);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, 0, 0);
      ctx.restore();
    }

    ctx.restore();
  }

  _drawCabinetGlassSheen(ctx, state) {
    ctx.save();
    ctx.beginPath();
    this._tracePlayfieldPath(ctx, -2, false);
    ctx.clip();

    // Subtle realistic angled tempered glass reflection across the machine
    const sheen = ctx.createLinearGradient(0, 0, TABLE.width, TABLE.height * 0.72);
    sheen.addColorStop(0, "rgba(255, 255, 255, 0.045)");
    sheen.addColorStop(0.28, "rgba(255, 255, 255, 0.015)");
    sheen.addColorStop(0.45, "rgba(255, 255, 255, 0)");
    sheen.addColorStop(0.68, "rgba(186, 230, 253, 0.025)");
    sheen.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, TABLE.width, TABLE.height);

    // Overdrive fever border glow
    if (state.overdriveTimer > 0) {
      const pulse = 0.24 + Math.sin(state.time * 12) * 0.1;
      ctx.strokeStyle = `rgba(244, 114, 182, ${pulse})`;
      ctx.lineWidth = 10;
      ctx.beginPath();
      this._tracePlayfieldPath(ctx, -5, true);
      ctx.stroke();
    }

    ctx.restore();
  }
}
