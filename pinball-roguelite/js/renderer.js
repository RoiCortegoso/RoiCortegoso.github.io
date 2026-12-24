// NOVA PINBALL — High-Craft 2.5D Faux-3D Canvas Renderer (60 FPS Mobile & Desktop)

import { TABLE, TABLE_WALLS, SLINGSHOTS, BOUNCER_TYPES, BALL_MAP } from "./config.js";
import { getFlipperTip } from "./physics.js";

export class PinballRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false });
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.scale = 1;
    this.offsetX = 0;
    this.offsetY = 0;
    this.bgCache = null;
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

  // Convert screen client coordinates -> logical table coordinates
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

    // Outer ambient cabinet surround
    const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.35, 30, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
    if (state.overdriveTimer > 0) {
      bgGrad.addColorStop(0, "#1c0e2e");
      bgGrad.addColorStop(1, "#05070e");
    } else {
      bgGrad.addColorStop(0, "#0d1628");
      bgGrad.addColorStop(1, "#04070d");
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Apply table scale + screen shake + subtle nudge offset
    const shakeX = (Math.random() * 2 - 1) * state.shakeIntensity + state.nudgeOffsetX;
    const shakeY = (Math.random() * 2 - 1) * state.shakeIntensity + state.nudgeOffsetY;

    ctx.translate(this.offsetX + shakeX * this.scale, this.offsetY + shakeY * this.scale);
    ctx.scale(this.scale, this.scale);

    // 1. 2.5D Table Playfield Floor, Depth Bezel & Reactive Circuitry
    this._drawCabinetBase(ctx, state);

    // 2. Bottom Emergency Shield (if active)
    if (state.shieldCharges > 0) {
      this._drawEmergencyShield(ctx, state);
    }

    // 3. Portals (floor level swirling vortexes)
    for (const p of state.portals) {
      this._drawPortal(ctx, p, state.time);
    }

    // 4. Aiming Slingshot Line & Power Ring (when aiming)
    if (state.phase === "aiming") {
      this._drawAimVisuals(ctx, state);
    }

    // 5. Slingshots (3D raised bumpers)
    this._drawSlingshots(ctx, state);

    // 6. Bouncers & Boss Core (with drop shadows, squash & stretch, icons, charge pips)
    for (const b of state.bouncers) {
      if (b.alive) this._drawBouncer(ctx, b, state);
    }

    // 7. Flippers (3D metallic paddles with glowing rubber rims)
    this._drawFlipper(ctx, state.flippers.left, state);
    this._drawFlipper(ctx, state.flippers.right, state);

    // 8. Shockwaves & Electric Arcs (additive glow)
    this._drawEffectsUnderBalls(ctx, state);

    // 9. Balls (dynamic lifted shadows, combo trails, 3D specular rotating spheres)
    for (const ball of state.balls) {
      this._drawBall(ctx, ball, state);
    }

    // 10. Particles & Lightning Bolts
    this._drawParticlesAndBolts(ctx, state);

    // 11. Floating Score & Combo Popups
    this._drawFloatingTexts(ctx, state);

    // 12. Subtle Overdrive / Fever Edge Glow Frame
    if (state.overdriveTimer > 0) {
      this._drawOverdriveOverlay(ctx, state);
    }

    ctx.restore();
  }

  _drawCabinetBase(ctx, state) {
    const t = state.time;
    const isFever = state.overdriveTimer > 0;
    const comboPulse = Math.min(1, state.combo / 25);

    // Outer recessed 3D cabinet shell shadow
    ctx.save();
    ctx.beginPath();
    this._tracePlayfieldPath(ctx, 0);
    ctx.shadowColor = isFever ? "rgba(232, 121, 249, 0.35)" : "rgba(56, 189, 248, 0.22)";
    ctx.shadowBlur = 28;
    ctx.fillStyle = "#080e1a";
    ctx.fill();
    ctx.restore();

    // Clip inside the metallic playfield cavity
    ctx.save();
    ctx.beginPath();
    this._tracePlayfieldPath(ctx, 0);
    ctx.clip();

    // Recessed playfield metallic floor gradient (gives 2.5D depth tilt)
    const floorGrad = ctx.createLinearGradient(0, 20, 0, TABLE.height);
    if (isFever) {
      floorGrad.addColorStop(0, "#190c2b");
      floorGrad.addColorStop(0.5, "#110d24");
      floorGrad.addColorStop(1, "#070914");
    } else {
      floorGrad.addColorStop(0, "#0f1a2e");
      floorGrad.addColorStop(0.52, "#0b1322");
      floorGrad.addColorStop(1, "#060b14");
    }
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, 0, TABLE.width, TABLE.height);

    // Subtle perspective grid lines converging slightly toward top for 2.5D depth feel
    ctx.strokeStyle = isFever
      ? `rgba(232, 121, 249, ${0.09 + Math.sin(t * 7) * 0.03})`
      : `rgba(86, 180, 211, ${0.055 + comboPulse * 0.05})`;
    ctx.lineWidth = 1;

    // Perspective vertical lanes
    for (let i = -4; i <= 4; i++) {
      const topX = 250 + i * 44;
      const botX = 250 + i * 62;
      ctx.beginPath();
      ctx.moveTo(topX, 20);
      ctx.lineTo(botX, TABLE.height);
      ctx.stroke();
    }
    // Horizontal depth bars spaced slightly wider toward bottom
    for (let y = 70; y < TABLE.height; y += 54) {
      ctx.beginPath();
      ctx.moveTo(18, y);
      ctx.lineTo(TABLE.width - 18, y);
      ctx.stroke();
    }

    // Center table neon emblem & combo halo on floor
    const haloR = 128 + comboPulse * 35 + Math.sin(t * 2.5) * 6;
    const haloGrad = ctx.createRadialGradient(250, 310, 12, 250, 310, haloR);
    if (isFever) {
      haloGrad.addColorStop(0, "rgba(244, 63, 94, 0.24)");
      haloGrad.addColorStop(0.55, "rgba(192, 132, 252, 0.10)");
      haloGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
    } else {
      haloGrad.addColorStop(0, `rgba(56, 189, 248, ${0.09 + comboPulse * 0.11})`);
      haloGrad.addColorStop(0.6, "rgba(14, 165, 233, 0.03)");
      haloGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
    }
    ctx.fillStyle = haloGrad;
    ctx.beginPath();
    ctx.arc(250, 310, haloR, 0, Math.PI * 2);
    ctx.fill();

    // Subtle concentric targeting reticle etched into table floor
    ctx.strokeStyle = isFever ? "rgba(251, 191, 36, 0.14)" : "rgba(148, 163, 184, 0.08)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(250, 310, 96, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(250, 310, 164, 0, Math.PI * 2);
    ctx.stroke();

    // Drain danger zone glow at bottom center
    const drainGrad = ctx.createLinearGradient(0, 742, 0, TABLE.height);
    drainGrad.addColorStop(0, "rgba(244, 63, 94, 0)");
    drainGrad.addColorStop(1, "rgba(244, 63, 94, 0.22)");
    ctx.fillStyle = drainGrad;
    ctx.fillRect(150, 742, 200, 80);

    // Inner ambient rim drop shadow (makes the playfield feel recessed inside metallic rails!)
    ctx.strokeStyle = "rgba(0, 0, 0, 0.65)";
    ctx.lineWidth = 18;
    ctx.beginPath();
    this._tracePlayfieldPath(ctx, -4);
    ctx.stroke();

    ctx.restore();

    // 3D Beveled Metallic Outer Rail Frame (open at bottom drain chute)
    const railGrad = ctx.createLinearGradient(0, 0, TABLE.width, TABLE.height);
    railGrad.addColorStop(0, "#64748b");
    railGrad.addColorStop(0.25, "#cbd5e1");
    railGrad.addColorStop(0.5, "#334155");
    railGrad.addColorStop(0.8, "#94a3b8");
    railGrad.addColorStop(1, "#1e293b");

    ctx.lineWidth = 8;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = railGrad;
    ctx.beginPath();
    this._tracePlayfieldPath(ctx, 2, true);
    ctx.stroke();

    // Inner neon trim LED strip along the rail
    ctx.save();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = isFever ? "#f472b6" : state.combo >= 8 ? "#fbbf24" : "#38bdf8";
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = isFever ? 14 : 9;
    ctx.beginPath();
    this._tracePlayfieldPath(ctx, -1.5, true);
    ctx.stroke();
    ctx.restore();

    // Draw lower guide rails cleanly as metallic beveled bars
    for (const w of TABLE_WALLS) {
      if (w.type !== "guide") continue;
      // Drop shadow
      ctx.strokeStyle = "rgba(0,0,0,0.6)";
      ctx.lineWidth = 11;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(w.x1 + 3, w.y1 + 5);
      ctx.lineTo(w.x2 + 3, w.y2 + 5);
      ctx.stroke();

      // Brushed metal bar
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(w.x1, w.y1);
      ctx.lineTo(w.x2, w.y2);
      ctx.stroke();

      // Top specular rim
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(w.x1, w.y1 - 1.5);
      ctx.lineTo(w.x2, w.y2 - 1.5);
      ctx.stroke();
    }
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

  _drawEmergencyShield(ctx, state) {
    const pulse = 0.72 + Math.sin(state.time * 7) * 0.25;
    const y = 782;
    ctx.save();
    ctx.strokeStyle = `rgba(56, 189, 248, ${pulse})`;
    ctx.shadowColor = "#38bdf8";
    ctx.shadowBlur = 16;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(156, y);
    ctx.lineTo(344, y);
    ctx.stroke();

    ctx.strokeStyle = "#e0f2fe";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(160, y);
    ctx.lineTo(340, y);
    ctx.stroke();

    ctx.fillStyle = "#e0f2fe";
    ctx.font = "700 10px 'JetBrains Mono', monospace";
    ctx.textAlign = "center";
    ctx.fillText(`ESCUDO x${state.shieldCharges}`, 250, y + 16);
    ctx.restore();
  }

  _drawPortal(ctx, p, time) {
    ctx.save();
    ctx.translate(p.x, p.y);
    const spin = time * 3.2 + p.phase;

    // Outer glow aura
    const grad = ctx.createRadialGradient(0, 0, 3, 0, 0, p.radius * 1.45);
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(0.35, p.color);
    grad.addColorStop(0.75, "rgba(15, 23, 42, 0.6)");
    grad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius * 1.45, 0, Math.PI * 2);
    ctx.fill();

    // Swirling vortex arcs
    ctx.rotate(spin);
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 2.6;
    for (let i = 0; i < 3; i++) {
      ctx.rotate((Math.PI * 2) / 3);
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 0.82, 0, 1.35);
      ctx.stroke();
    }

    // Dark event-horizon center
    ctx.fillStyle = "#060913";
    ctx.beginPath();
    ctx.arc(0, 0, p.radius * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawSlingshots(ctx, state) {
    SLINGSHOTS.forEach((sling, idx) => {
      const flash = state.slingshotStates[idx]?.flash || 0;
      const pts = sling.points;

      ctx.save();
      // 3D drop shadow
      ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
      ctx.beginPath();
      ctx.moveTo(pts[0].x + 5, pts[0].y + 7);
      ctx.lineTo(pts[1].x + 5, pts[1].y + 7);
      ctx.lineTo(pts[2].x + 5, pts[2].y + 7);
      ctx.closePath();
      ctx.fill();

      // Metallic beveled triangular body
      const bodyGrad = ctx.createLinearGradient(pts[0].x, pts[0].y, pts[1].x, pts[1].y);
      bodyGrad.addColorStop(0, flash > 0.1 ? "#fef08a" : "#334155");
      bodyGrad.addColorStop(1, flash > 0.1 ? "#f59e0b" : "#1e293b");
      ctx.fillStyle = bodyGrad;
      ctx.strokeStyle = flash > 0.1 ? "#ffffff" : "#64748b";
      ctx.lineWidth = 2.5;
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      ctx.lineTo(pts[1].x, pts[1].y);
      ctx.lineTo(pts[2].x, pts[2].y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Active elastic neon edge
      ctx.strokeStyle = flash > 0.1 ? "#ffffff" : "#f59e0b";
      ctx.shadowColor = "#f59e0b";
      ctx.shadowBlur = flash > 0.1 ? 20 : 10;
      ctx.lineWidth = flash > 0.1 ? 5.5 : 3.5;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      ctx.lineTo(pts[1].x, pts[1].y);
      ctx.stroke();
      ctx.restore();
    });
  }

  _drawBouncer(ctx, b, state) {
    const def = BOUNCER_TYPES[b.type] || BOUNCER_TYPES.standard;
    const isBoss = b.type === "boss";
    const flash = b.hitFlash;
    const sx = 1 + b.squash * 0.22;
    const sy = 1 - b.squash * 0.18;
    const r = b.radius;

    ctx.save();
    ctx.translate(b.x, b.y);

    // 1. Soft directional drop shadow (2.5D height)
    ctx.fillStyle = "rgba(0, 0, 0, 0.56)";
    ctx.beginPath();
    ctx.ellipse(5, 8, r * 1.04 * sx, r * 0.98 * sy, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.scale(sx, sy);

    // 2. Reactive neon floor halo under the bouncer
    const glowAlpha = 0.22 + flash * 0.65 + Math.sin(state.time * 3 + b.pulsePhase) * 0.06;
    const halo = ctx.createRadialGradient(0, 0, r * 0.4, 0, 0, r * (1.75 + flash * 0.45));
    halo.addColorStop(0, def.color);
    halo.addColorStop(1, "rgba(0,0,0,0)");
    ctx.globalAlpha = Math.min(0.95, glowAlpha);
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, r * (1.75 + flash * 0.45), 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // 3. Raised metallic collar ring (3D bezel)
    const rimGrad = ctx.createLinearGradient(-r, -r, r, r);
    rimGrad.addColorStop(0, "#e2e8f0");
    rimGrad.addColorStop(0.45, "#475569");
    rimGrad.addColorStop(1, "#0f172a");
    ctx.fillStyle = rimGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r + 2.5, 0, Math.PI * 2);
    ctx.fill();

    // 4. Illuminated dome body with top-left specular 3D gradient
    const domeGrad = ctx.createRadialGradient(-r * 0.34, -r * 0.36, r * 0.08, 0, 0, r);
    domeGrad.addColorStop(0, flash > 0.2 ? "#ffffff" : def.rim);
    domeGrad.addColorStop(0.42, def.color);
    domeGrad.addColorStop(0.88, def.glow);
    domeGrad.addColorStop(1, "#0b1120");
    ctx.fillStyle = domeGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r - 1.5, 0, Math.PI * 2);
    ctx.fill();

    // 5. Distinct geometric silhouette / emblem per bouncer type
    this._drawBouncerEmblem(ctx, b, def, state.time);

    // 6. Specular glass reflection highlight on upper-left dome
    ctx.fillStyle = "rgba(255, 255, 255, 0.36)";
    ctx.beginPath();
    ctx.ellipse(-r * 0.3, -r * 0.34, r * 0.34, r * 0.18, -0.55, 0, Math.PI * 2);
    ctx.fill();

    // 7. Charge pips for Prism & Bomb bouncers
    if (b.maxCharges > 0 && !isBoss) {
      const pipR = r + 7;
      for (let i = 0; i < b.maxCharges; i++) {
        const a = -Math.PI / 2 + (i - (b.maxCharges - 1) / 2) * 0.58;
        const px = Math.cos(a) * pipR;
        const py = Math.sin(a) * pipR;
        const filled = i < b.charges;
        ctx.fillStyle = filled ? "#ffffff" : "rgba(15, 23, 42, 0.85)";
        ctx.strokeStyle = def.color;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(px, py, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // 8. Boss Core HP ring & numeric bar
    if (isBoss && b.maxHp > 0) {
      const hpRatio = Math.max(0, b.hp / b.maxHp);
      ctx.strokeStyle = "rgba(15, 23, 42, 0.8)";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, 0, r + 9, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = hpRatio > 0.35 ? "#f43f5e" : "#fbbf24";
      ctx.shadowColor = ctx.strokeStyle;
      ctx.shadowBlur = 12;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, r + 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * hpRatio);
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
        ctx.globalAlpha = 0.72;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
        ctx.stroke();
        break;

      case "turbo":
        // Double upward chevron
        for (const oy of [-4, 4]) {
          ctx.beginPath();
          ctx.moveTo(-7, oy + 3);
          ctx.lineTo(0, oy - 4);
          ctx.lineTo(7, oy + 3);
          ctx.stroke();
        }
        break;

      case "multiplier":
        // Crisp X multiplier badge
        ctx.font = "800 16px 'Space Grotesk', sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("×", 0, 1);
        break;

      case "prism":
        // Rotating crystal triangle
        ctx.rotate(time * 0.9);
        ctx.beginPath();
        for (let i = 0; i < 3; i++) {
          const a = -Math.PI / 2 + (i * Math.PI * 2) / 3;
          const x = Math.cos(a) * (r * 0.5);
          const y = Math.sin(a) * (r * 0.5);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.stroke();
        break;

      case "tesla":
        // Electric lightning bolt
        ctx.beginPath();
        ctx.moveTo(2, -9);
        ctx.lineTo(-5, 1);
        ctx.lineTo(0, 1);
        ctx.lineTo(-2, 9);
        ctx.lineTo(5, -1);
        ctx.lineTo(0, -1);
        ctx.closePath();
        ctx.fill();
        break;

      case "bomb":
        // Hazard core + warning pulse when at 2 charges
        ctx.beginPath();
        ctx.arc(0, 1, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(0, -5);
        ctx.lineTo(4, -10);
        ctx.stroke();
        if (b.charges >= b.maxCharges - 1) {
          ctx.strokeStyle = "#fef08a";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.72 + Math.sin(time * 18) * 2, 0, Math.PI * 2);
          ctx.stroke();
        }
        break;

      case "coin":
        // Golden coin ring + vertical bar
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.48, 0, Math.PI * 2);
        ctx.stroke();
        ctx.font = "800 13px 'JetBrains Mono', monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("$", 0, 1);
        break;

      case "boss":
        // Rotating outer hexagonal shield pattern
        ctx.rotate(-time * 0.6);
        ctx.globalAlpha = 0.4;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3;
          const x = Math.cos(a) * (r * 0.72);
          const y = Math.sin(a) * (r * 0.72);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.stroke();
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

    // 1. Directional Drop Shadow
    ctx.save();
    ctx.translate(f.px + 4, f.py + 8);
    ctx.rotate(angle);
    ctx.fillStyle = "rgba(0, 0, 0, 0.58)";
    this._traceFlipperCapsule(ctx, len, r1, r2);
    ctx.fill();
    ctx.restore();

    // 2. Main 3D Tapered Metallic Paddle
    ctx.translate(f.px, f.py);
    ctx.rotate(angle);

    // Outer neon rubber edge
    ctx.shadowColor = f.flash > 0.1 ? "#ffffff" : isFever ? "#f472b6" : "#38bdf8";
    ctx.shadowBlur = f.flash > 0.1 ? 18 : 9;
    ctx.fillStyle = f.flash > 0.1 ? "#ffffff" : isFever ? "#f472b6" : "#38bdf8";
    this._traceFlipperCapsule(ctx, len, r1 + 1.5, r2 + 1.5);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Brushed titanium inner body
    const bodyGrad = ctx.createLinearGradient(0, -r1, 0, r1);
    bodyGrad.addColorStop(0, "#f8fafc");
    bodyGrad.addColorStop(0.42, "#94a3b8");
    bodyGrad.addColorStop(1, "#1e293b");
    ctx.fillStyle = bodyGrad;
    this._traceFlipperCapsule(ctx, len, r1 - 1.5, r2 - 1.5);
    ctx.fill();

    // Center recessed neon energy stripe
    ctx.strokeStyle = isFever ? "#fde047" : "#bae6fd";
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(len - 8, 0);
    ctx.stroke();

    // Pivot mechanical bolt cap
    const boltGrad = ctx.createRadialGradient(-2, -2, 1, 0, 0, 7);
    boltGrad.addColorStop(0, "#ffffff");
    boltGrad.addColorStop(0.5, "#64748b");
    boltGrad.addColorStop(1, "#0f172a");
    ctx.fillStyle = boltGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
    ctx.fill();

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

    // Launch pad glowing dock
    ctx.save();
    const padPulse = 0.65 + Math.sin(state.time * 4.5) * 0.25;
    ctx.strokeStyle = `rgba(56, 189, 248, ${padPulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(lx, ly, 22, 0, Math.PI * 2);
    ctx.stroke();

    // Draw trajectory if dragging or auto-aiming
    if (state.aim.active && state.aim.trajectory) {
      const { points, bouncePoints } = state.aim.trajectory;
      const power = state.aim.power;

      // Dotted glowing trajectory line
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

      // Bounce impact indicator rings
      for (const bp of bouncePoints) {
        ctx.strokeStyle = bp.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(bp.x, bp.y, 8, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Slingshot elastic pullback band & power readout
      const pullDist = 26 + power * 68;
      const pullX = lx - Math.cos(state.aim.angle) * pullDist;
      const pullY = ly - Math.sin(state.aim.angle) * pullDist;

      ctx.strokeStyle = `rgba(251, 191, 36, ${0.4 + power * 0.5})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(pullX, pullY);
      ctx.stroke();

      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      ctx.arc(pullX, pullY, 6, 0, Math.PI * 2);
      ctx.fill();

      // Power percentage pill
      ctx.fillStyle = "rgba(6, 11, 20, 0.85)";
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
      // Friendly floating prompt above launch pad when idle
      ctx.fillStyle = "rgba(241, 245, 249, 0.85)";
      ctx.font = "600 12px 'Space Grotesk', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("ARRASTRA Y SUELTA PARA LANZAR", lx, ly - 32);
    }

    // Draw idle ready ball resting on the launch pad
    this._drawBall(
      ctx,
      {
        x: lx,
        y: ly,
        vx: 0,
        vy: 0,
        radius: TABLE.ballRadius,
        typeId: ballDef.id,
        spin: state.time * 1.4,
        isMini: false,
        novaCharge: 0,
        trail: []
      },
      state
    );

    ctx.restore();
  }

  _drawBall(ctx, ball, state) {
    const def = BALL_MAP[ball.typeId] || BALL_MAP.chrome;
    const speed = Math.hypot(ball.vx, ball.vy);
    const speedRatio = Math.min(1, speed / 950);
    const r = ball.radius;

    // 1. Luminous Combo-Reactive Trail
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
        ctx.globalAlpha = frac * (ball.isMini ? 0.42 : 0.62);
        ctx.lineWidth = r * 1.55 * frac;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2. Dynamic 2.5D Shadow (separates further from sphere as simulated speed/lift rises!)
    const shadowOffsetX = 4 + speedRatio * 7;
    const shadowOffsetY = 6 + speedRatio * 9;
    ctx.save();
    ctx.fillStyle = `rgba(0, 0, 0, ${0.52 - speedRatio * 0.14})`;
    ctx.beginPath();
    ctx.ellipse(
      ball.x + shadowOffsetX,
      ball.y + shadowOffsetY,
      r * (0.98 - speedRatio * 0.12),
      r * (0.86 - speedRatio * 0.1),
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.restore();

    // 3. 3D Sphere Body with Specular Reflection & Rotating Surface Markings
    ctx.save();
    ctx.translate(ball.x, ball.y);

    // Subtle squash along velocity vector for Hyper-Goma or extreme speed
    if (ball.typeId === "hyper" && speed > 420) {
      const ang = Math.atan2(ball.vy, ball.vx);
      const stretch = 1 + Math.min(0.16, (speed - 420) / 3600);
      ctx.rotate(ang);
      ctx.scale(stretch, 1 / stretch);
      ctx.rotate(-ang);
    }

    // Outer glow for energized balls
    if (ball.typeId === "nova" || ball.typeId === "plasma" || ball.typeId === "volt" || state.overdriveTimer > 0) {
      ctx.shadowColor = ball.typeId === "nova" && ball.novaCharge > 60 ? "#fef08a" : def.colorSecondary;
      ctx.shadowBlur = ball.typeId === "nova" ? 10 + (ball.novaCharge / 100) * 18 : 12;
    }

    // Multi-stop 3D sphere shading gradient
    const sphereGrad = ctx.createRadialGradient(-r * 0.36, -r * 0.38, r * 0.06, 0, 0, r * 1.05);
    if (ball.typeId === "nova" && ball.novaCharge > 50) {
      sphereGrad.addColorStop(0, "#ffffff");
      sphereGrad.addColorStop(0.35, "#fef08a");
      sphereGrad.addColorStop(0.75, "#f97316");
      sphereGrad.addColorStop(1, "#7c2d12");
    } else {
      sphereGrad.addColorStop(0, def.colorCore);
      sphereGrad.addColorStop(0.35, def.colorPrimary);
      sphereGrad.addColorStop(0.78, def.colorSecondary);
      sphereGrad.addColorStop(1, "#090f1d");
    }

    ctx.fillStyle = sphereGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Visual rotation band / core detail inside clipped sphere
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r - 0.5, 0, Math.PI * 2);
    ctx.clip();
    ctx.rotate(ball.spin || 0);

    if (ball.typeId === "chrome") {
      // Liquid chrome horizon reflection stripe
      ctx.strokeStyle = "rgba(255, 255, 255, 0.42)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.58, 0.2, 2.2);
      ctx.stroke();
    } else if (ball.typeId === "tungsten") {
      // Heavy forged seams + glowing heat center
      ctx.strokeStyle = "rgba(245, 158, 11, 0.65)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-r, 0);
      ctx.lineTo(r, 0);
      ctx.moveTo(0, -r);
      ctx.lineTo(0, r);
      ctx.stroke();
    } else if (ball.typeId === "volt") {
      // Internal crackling electric filament
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-r * 0.7, -2);
      ctx.lineTo(-2, 3);
      ctx.lineTo(3, -3);
      ctx.lineTo(r * 0.7, 2);
      ctx.stroke();
    } else if (ball.typeId === "plasma") {
      ctx.strokeStyle = "rgba(245, 208, 254, 0.75)";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.7, r * 0.34, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (ball.typeId === "hyper") {
      ctx.strokeStyle = "rgba(244, 63, 94, 0.75)";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.55, 0, Math.PI);
      ctx.stroke();
    } else if (ball.typeId === "nova") {
      ctx.fillStyle = `rgba(255, 255, 255, ${0.35 + (ball.novaCharge || 0) / 160})`;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Top-left crisp specular highlight dot (3D marble/chrome sheen)
    ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
    ctx.beginPath();
    ctx.ellipse(-r * 0.34, -r * 0.36, r * 0.28, r * 0.16, -0.65, 0, Math.PI * 2);
    ctx.fill();

    // Nova Charge Ring indicator around Nova ball
    if (ball.typeId === "nova" && (ball.novaCharge || 0) > 0) {
      ctx.strokeStyle = "#fef08a";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, r + 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, ball.novaCharge / 100));
      ctx.stroke();
    }

    ctx.restore();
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

    // Jagged electric lightning arcs (Voltio, Tesla, Tormenta x5)
    for (const bolt of state.bolts) {
      const alpha = Math.max(0, bolt.life / bolt.maxLife);
      ctx.strokeStyle = bolt.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 3.2;
      ctx.shadowColor = bolt.color;
      ctx.shadowBlur = 12;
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

    // Gravity sparks & explosion particles
    for (const p of state.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(0.8, p.size * alpha), 0, Math.PI * 2);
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
      ctx.strokeStyle = "rgba(4, 7, 13, 0.88)";
      ctx.strokeText(ft.text, 0, 0);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, 0, 0);
      ctx.restore();
    }

    ctx.restore();
  }

  _drawOverdriveOverlay(ctx, state) {
    const pulse = 0.22 + Math.sin(state.time * 12) * 0.1;
    ctx.save();
    ctx.strokeStyle = `rgba(244, 114, 182, ${pulse})`;
    ctx.lineWidth = 10;
    ctx.beginPath();
    this._tracePlayfieldPath(ctx, -5);
    ctx.stroke();
    ctx.restore();
  }
}
