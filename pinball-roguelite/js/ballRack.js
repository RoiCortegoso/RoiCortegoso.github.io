// NOVA PINBALL — Live Interactive 6-Ball Horizontal Illuminated Table Rack

import { BALL_TYPES } from "./config.js";
import { drawRealisticBall } from "./renderer.js";

export class BallShowcaseRack {
  constructor(canvas, onSelectBall) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.onSelectBall = onSelectBall;

    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = 600;
    this.height = 148;

    this.selectedIndex = 0;
    this.hoveredIndex = -1;
    this.spotlightX = 0; // Smoothly lerped horizontal beam position
    this.unlockedSet = new Set(["chrome"]);
    this.equippedId = "chrome";
    this.time = 0;
    this.active = true;
    this.rafId = null;

    this._bindEvents();
    this.resize();
    this._startLoop();
  }

  setData(unlockedList, equippedId, previewId = null) {
    this.unlockedSet = new Set(unlockedList || ["chrome"]);
    this.equippedId = equippedId || "chrome";
    const targetId = previewId || this.equippedId;
    const idx = BALL_TYPES.findIndex((b) => b.id === targetId);
    if (idx !== -1) {
      this.selectedIndex = idx;
      if (this.spotlightX === 0) {
        this.spotlightX = this._getSlotX(idx);
      }
    }
  }

  setActive(active) {
    this.active = Boolean(active);
    if (this.active) this.resize();
  }

  resize() {
    if (!this.canvas || !this.canvas.parentElement) return;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width < 40) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.floor(rect.width);
    this.height = Math.floor(rect.height);
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    if (this.spotlightX === 0) {
      this.spotlightX = this._getSlotX(this.selectedIndex);
    }
  }

  _getSlotX(index) {
    const padX = Math.max(26, this.width * 0.085);
    const usable = this.width - padX * 2;
    return padX + (usable / (BALL_TYPES.length - 1)) * index;
  }

  _hitTestSlot(clientX) {
    const rect = this.canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < BALL_TYPES.length; i++) {
      const d = Math.abs(x - this._getSlotX(i));
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  _bindEvents() {
    window.addEventListener("resize", () => this.resize());

    this.canvas.addEventListener("pointermove", (e) => {
      this.hoveredIndex = this._hitTestSlot(e.clientX);
    });

    this.canvas.addEventListener("pointerleave", () => {
      this.hoveredIndex = -1;
    });

    this.canvas.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      const idx = this._hitTestSlot(e.clientX);
      this.selectedIndex = idx;
      const ball = BALL_TYPES[idx];
      if (this.onSelectBall && ball) {
        this.onSelectBall(ball.id);
      }
    });
  }

  _startLoop() {
    let last = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (this.active) {
        this.time += dt;
        const targetX = this._getSlotX(this.selectedIndex);
        this.spotlightX += (targetX - this.spotlightX) * Math.min(1, dt * 11);
        this._render();
      }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  _render() {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    if (w < 40 || h < 40) return;

    const selectedBall = BALL_TYPES[this.selectedIndex] || BALL_TYPES[0];
    const compact = w < 440;
    const sphereR = Math.min(compact ? 19 : 25, (w / 6) * 0.34);
    const trayY = h * 0.49;

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // 1. Brushed Dark Titanium / Carbon Recessed Tray Bed
    const bedGrad = ctx.createLinearGradient(0, 0, 0, h);
    bedGrad.addColorStop(0, "#0b1019");
    bedGrad.addColorStop(0.35, "#151d2b");
    bedGrad.addColorStop(0.75, "#101622");
    bedGrad.addColorStop(1, "#080b11");
    ctx.fillStyle = bedGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle horizontal brushed-metal micro grain lines
    ctx.strokeStyle = "rgba(255, 255, 255, 0.025)";
    ctx.lineWidth = 1;
    for (let y = 4; y < h; y += 5) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Horizontal machined rail groove connecting all 6 sockets on the table
    const grooveGrad = ctx.createLinearGradient(0, trayY - 12, 0, trayY + 14);
    grooveGrad.addColorStop(0, "rgba(0, 0, 0, 0.65)");
    grooveGrad.addColorStop(0.5, "rgba(30, 41, 59, 0.4)");
    grooveGrad.addColorStop(1, "rgba(255, 255, 255, 0.08)");
    ctx.fillStyle = grooveGrad;
    ctx.fillRect(14, trayY - 9, w - 28, 18);

    // 2. Volumetric Overhead Studio Spotlight Beam focused on selected ball!
    const sx = this.spotlightX;
    ctx.save();
    ctx.globalCompositeOperation = "screen";

    // Overhead light cone
    const coneGrad = ctx.createLinearGradient(sx, 0, sx, h * 0.92);
    coneGrad.addColorStop(0, "rgba(255, 255, 255, 0.28)");
    coneGrad.addColorStop(0.35, `${selectedBall.colorSecondary}44`);
    coneGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = coneGrad;
    ctx.beginPath();
    ctx.moveTo(sx - sphereR * 0.85, 0);
    ctx.lineTo(sx + sphereR * 0.85, 0);
    ctx.lineTo(sx + sphereR * 2.55, h);
    ctx.lineTo(sx - sphereR * 2.55, h);
    ctx.closePath();
    ctx.fill();

    // Bright colored light pool spilled onto the brushed metal table around selected cradle
    const poolGrad = ctx.createRadialGradient(sx, trayY + 2, 4, sx, trayY + 2, sphereR * 2.9);
    poolGrad.addColorStop(0, `${selectedBall.colorPrimary}55`);
    poolGrad.addColorStop(0.5, `${selectedBall.colorSecondary}24`);
    poolGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = poolGrad;
    ctx.beginPath();
    ctx.ellipse(sx, trayY + 4, sphereR * 2.9, sphereR * 1.65, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Top overhead LED emitter lamp fixture sliding with the spotlight
    ctx.save();
    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = selectedBall.colorPrimary;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.roundRect(sx - 18, 2, 36, 4, 2);
    ctx.fill();
    ctx.restore();

    // 3. Render all 6 machined cradles & semi-realistic spheres side by side
    for (let i = 0; i < BALL_TYPES.length; i++) {
      const b = BALL_TYPES[i];
      const cx = this._getSlotX(i);
      const isSelected = i === this.selectedIndex;
      const isHovered = i === this.hoveredIndex;
      const isUnlocked = this.unlockedSet.has(b.id);
      const isEquipped = b.id === this.equippedId;
      const cradleR = sphereR + (compact ? 6 : 8);

      // Recessed machined aluminum cradle bezel
      const rimG = ctx.createLinearGradient(cx - cradleR, trayY - cradleR, cx + cradleR, trayY + cradleR);
      rimG.addColorStop(0, isSelected ? "#e2e8f0" : "#475569");
      rimG.addColorStop(0.5, "#111827");
      rimG.addColorStop(1, isSelected ? "#94a3b8" : "#334155");
      ctx.fillStyle = rimG;
      ctx.beginPath();
      ctx.arc(cx, trayY, cradleR + 2.5, 0, Math.PI * 2);
      ctx.fill();

      // Dark sunken socket well
      ctx.fillStyle = "#060910";
      ctx.beginPath();
      ctx.arc(cx, trayY, cradleR - 1, 0, Math.PI * 2);
      ctx.fill();

      // Illuminated LED cradle collar ring (bright when selected, subtle when hovered)
      if (isSelected || isHovered) {
        ctx.save();
        ctx.strokeStyle = isSelected ? b.colorPrimary : "rgba(148, 163, 184, 0.55)";
        ctx.shadowColor = b.colorSecondary;
        ctx.shadowBlur = isSelected ? 16 : 6;
        ctx.lineWidth = isSelected ? 2.6 : 1.5;
        ctx.beginPath();
        ctx.arc(cx, trayY, cradleR - 1.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Soft contact shadow inside the socket
      const lift = isSelected ? Math.sin(this.time * 3.2) * 1.8 + 3.0 : 0;
      const shG = ctx.createRadialGradient(cx + 2, trayY + 5, 2, cx + 2, trayY + 5, sphereR * 1.05);
      shG.addColorStop(0, "rgba(0, 0, 0, 0.85)");
      shG.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = shG;
      ctx.beginPath();
      ctx.ellipse(cx + 2, trayY + 5, sphereR * 0.95, sphereR * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();

      // The Semi-Realistic 3D Sphere resting on the table!
      const drawR = isSelected ? sphereR * 1.08 : sphereR * 0.94;
      const spin = this.time * (isSelected ? 1.15 : 0.25) + i * 1.1;
      const dim = isSelected ? 0 : isUnlocked ? 0.34 : 0.56;

      drawRealisticBall(ctx, cx, trayY - lift, drawR, b.id, spin, {
        time: this.time,
        dim,
        skipShadow: true,
        selectedGlow: isSelected
      });

      // Subtle lock badge overlay on locked spheres (clean & legible)
      if (!isUnlocked) {
        ctx.save();
        ctx.fillStyle = "rgba(6, 10, 18, 0.72)";
        ctx.strokeStyle = isSelected ? "#fbbf24" : "rgba(251, 191, 36, 0.5)";
        ctx.lineWidth = 1.2;
        const bw = compact ? 38 : 48;
        ctx.beginPath();
        ctx.roundRect(cx - bw / 2, trayY + drawR - 11, bw, 15, 5);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#fbbf24";
        ctx.font = `700 ${compact ? 8.5 : 9.5}px 'JetBrains Mono', monospace`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(`🔒${b.cost}`, cx, trayY + drawR - 3.2);
        ctx.restore();
      } else if (isEquipped) {
        // Tiny emerald status LED embedded right below socket rim
        ctx.save();
        ctx.fillStyle = "#10b981";
        ctx.shadowColor = "#10b981";
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(cx, trayY + cradleR + 7, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Etched metallic nameplate label underneath each socket
      ctx.save();
      ctx.fillStyle = isSelected ? "#f8fafc" : isUnlocked ? "#94a3b8" : "#64748b";
      ctx.font = `${isSelected ? 800 : 600} ${compact ? 9.5 : 11}px 'Space Grotesk', sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const label = compact && b.name.length > 8 ? b.name.slice(0, 7) + "." : b.name;
      ctx.fillText(label.toUpperCase(), cx, h - (compact ? 14 : 16));
      ctx.restore();
    }

    // 4. Inner recessed metallic tray bevel border + corner rivets
    ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, w - 2, h - 2);

    ctx.restore();
  }
}
