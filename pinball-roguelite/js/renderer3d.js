// NOVA PINBALL 3D — True 3D Tilted Perspective Space Cadet WebGL Renderer (Three.js + 60 FPS)

import * as THREE from "../vendor/three.module.min.js";
import { TABLE, TABLE_WALLS, SLINGSHOTS, BOUNCER_TYPES, BALL_MAP, formatScore, formatMult } from "./config.js";

const SCALE = 0.02; // 500x820 logical table -> 10.0 x 16.4 Three.js world units

function toWorldX(tx) {
  return (tx - TABLE.width * 0.5) * SCALE;
}

function toWorldZ(ty) {
  return (ty - TABLE.height * 0.5) * SCALE;
}

function toTableX(wx) {
  return wx / SCALE + TABLE.width * 0.5;
}

function toTableY(wz) {
  return wz / SCALE + TABLE.height * 0.5;
}

// Create classic 3D Pinball: Space Cadet painted radial starburst bumper cap textures
function createBumperCapTexture(type) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  const cx = 128;
  const cy = 128;
  const def = BOUNCER_TYPES[type] || BOUNCER_TYPES.standard;

  // Glossy white/colored cap base
  ctx.fillStyle = type === "standard" ? "#f8fafc" : "#0f172a";
  ctx.fillRect(0, 0, 256, 256);

  // Classic Space Cadet 10-point painted radial starburst wedges
  const rays = type === "boss" ? 12 : 10;
  for (let i = 0; i < rays; i++) {
    const a0 = (i / rays) * Math.PI * 2;
    const a1 = ((i + 0.5) / rays) * Math.PI * 2;
    ctx.fillStyle = i % 2 === 0 ? def.color : type === "standard" ? "#ffffff" : def.rim;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, 126, a0, a1);
    ctx.closePath();
    ctx.fill();
  }

  // Outer painted rim collar
  ctx.strokeStyle = def.color;
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.arc(cx, cy, 114, 0, Math.PI * 2);
  ctx.stroke();

  // Inner metallic medallion center
  const medGrad = ctx.createRadialGradient(cx - 16, cy - 16, 4, cx, cy, 58);
  medGrad.addColorStop(0, "#ffffff");
  medGrad.addColorStop(0.55, def.color);
  medGrad.addColorStop(1, def.glow);
  ctx.fillStyle = medGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 56, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 5;
  ctx.stroke();

  // Crisp centered icon/glyph
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 54px 'Space Grotesk', sans-serif";
  const glyphMap = {
    standard: "★",
    turbo: "»",
    multiplier: "×",
    prism: "◆",
    tesla: "⚡",
    bomb: "✸",
    coin: "$",
    boss: "☢"
  };
  ctx.fillText(glyphMap[type] || "★", cx, cy + 3);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Procedural high-craft ball sphere surface texture per unlockable ball
function createBallTexture(typeId) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext("2d");
  const def = BALL_MAP[typeId] || BALL_MAP.chrome;

  if (typeId === "chrome") {
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.32, "#cbd5e1");
    g.addColorStop(0.5, "#334155");
    g.addColorStop(0.68, "#94a3b8");
    g.addColorStop(1, "#e2e8f0");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 128);
  } else if (typeId === "tungsten") {
    ctx.fillStyle = "#334155";
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, 64); ctx.lineTo(256, 64);
    ctx.moveTo(64, 0); ctx.lineTo(64, 128);
    ctx.moveTo(192, 0); ctx.lineTo(192, 128);
    ctx.stroke();
  } else if (typeId === "plasma") {
    const g = ctx.createLinearGradient(0, 0, 256, 128);
    g.addColorStop(0, "#6b21a8");
    g.addColorStop(0.5, "#c084fc");
    g.addColorStop(1, "#0284c7");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = "#f5d0fe";
    ctx.lineWidth = 5;
    for (let y = 24; y < 120; y += 28) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(85, y - 16, 170, y + 16, 256, y);
      ctx.stroke();
    }
  } else if (typeId === "volt") {
    ctx.fillStyle = "#1d4ed8";
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = "#e0f2fe";
    ctx.lineWidth = 4;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(0, 20 + i * 18);
      for (let x = 24; x <= 256; x += 28) {
        ctx.lineTo(x, 20 + i * 18 + (Math.random() - 0.5) * 18);
      }
      ctx.stroke();
    }
  } else if (typeId === "hyper") {
    ctx.fillStyle = "#16a34a";
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = "#f43f5e";
    ctx.fillRect(0, 48, 256, 32);
    ctx.fillStyle = "#dcfce7";
    ctx.fillRect(0, 58, 256, 10);
  } else {
    // Nova molten solar alloy
    const g = ctx.createLinearGradient(0, 0, 256, 128);
    g.addColorStop(0, "#ea580c");
    g.addColorStop(0.5, "#fde047");
    g.addColorStop(1, "#b91c1c");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 128);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// Create Space Cadet electric blue slingshot top plate texture
function createSlingshotTexture() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#0b1430";
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = "#38bdf8";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(12, 16);
  ctx.lineTo(54, 48);
  ctx.lineTo(36, 70);
  ctx.lineTo(96, 112);
  ctx.stroke();
  ctx.strokeStyle = "#f43f5e";
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 120, 120);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class PinballRenderer3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.fxCanvas = document.getElementById("fxOverlayCanvas");
    this.fxCtx = this.fxCanvas ? this.fxCanvas.getContext("2d") : null;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.cssW = 500;
    this.cssH = 720;

    // 1. WebGLRenderer
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: "high-performance"
    });
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // 2. Scene & Tilted 3D Space Cadet Camera
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x04060c);

    this.camera = new THREE.PerspectiveCamera(41, 1, 0.5, 90);
    this.baseCamPos = new THREE.Vector3(0, 16.5, 11.8);
    this.camTarget = new THREE.Vector3(0, -0.1, 0.35);

    this.raycaster = new THREE.Raycaster();
    this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

    // 3. Cached textures & materials
    this.bumperCapTextures = {};
    for (const key of Object.keys(BOUNCER_TYPES)) {
      this.bumperCapTextures[key] = createBumperCapTexture(key);
    }
    this.ballTextures = {};
    for (const b of Object.values(BALL_MAP)) {
      this.ballTextures[b.id] = createBallTexture(b.id);
    }

    // 4. Build static 3D Space Cadet Pinball Cabinet
    this._setupLights();
    this._buildCabinet();
    this._buildCenterHudPlane();
    this._buildFlippers3D();
    this._buildSlingshots3D();
    this._buildShield3D();
    this._buildAimVisuals3D();
    this._buildPlacementGhost3D();
    this._buildDynamicPools();

    this.bouncerMeshes = new Map();
    this.portalMeshes = new Map();
    this.ballMeshes = [];
    this.lastHudKey = "";

    this.resize();
  }

  _setupLights() {
    // Rich Space Cadet arcade cabinet lighting: cool overhead dome + warm front apron fill + cosmic violet rim
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x1e1b4b, 1.05);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffffff, 1.9);
    key.position.set(4.5, 18, 8.5);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 4;
    key.shadow.camera.far = 36;
    key.shadow.camera.left = -7;
    key.shadow.camera.right = 7;
    key.shadow.camera.top = 10;
    key.shadow.camera.bottom = -10;
    key.shadow.bias = -0.001;
    this.scene.add(key);

    // Subtle cosmic violet/cyan rim lights for glossy metallic reflections
    const rimLeft = new THREE.PointLight(0xa855f7, 8, 22);
    rimLeft.position.set(-6.2, 4.5, -2.5);
    this.scene.add(rimLeft);

    const rimRight = new THREE.PointLight(0x38bdf8, 8, 22);
    rimRight.position.set(6.2, 4.5, 2.5);
    this.scene.add(rimRight);

    // Reactive flash light that jumps to hitting bumpers & explosions!
    this.flashLight = new THREE.PointLight(0x38bdf8, 0, 12);
    this.flashLight.position.set(0, 1.6, 0);
    this.scene.add(this.flashLight);

    // Overdrive fever ambient point light
    this.overdriveLight = new THREE.PointLight(0xf472b6, 0, 26);
    this.overdriveLight.position.set(0, 6.5, -1);
    this.scene.add(this.overdriveLight);
  }

  _buildCabinet() {
    this.cabinetGroup = new THREE.Group();
    this.scene.add(this.cabinetGroup);

    // 1. Space Cadet Painted Cosmic Playfield Deck
    const loader = new THREE.TextureLoader();
    const deckTex = loader.load("./assets/space-cadet-playfield.webp");
    deckTex.colorSpace = THREE.SRGBColorSpace;
    deckTex.anisotropy = 8;

    const deckGeo = new THREE.PlaneGeometry(TABLE.width * SCALE, TABLE.height * SCALE);
    const deckMat = new THREE.MeshStandardMaterial({
      map: deckTex,
      roughness: 0.36,
      metalness: 0.14
    });
    const deckMesh = new THREE.Mesh(deckGeo, deckMat);
    deckMesh.rotation.x = -Math.PI / 2;
    deckMesh.receiveShadow = true;
    this.cabinetGroup.add(deckMesh);

    // 2. Raised 3D Metallic Cabinet Box Sidewalls (authentic tilted Space Cadet cabinet depth!)
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x3b4454,
      metalness: 0.82,
      roughness: 0.28
    });
    const darkSteelMat = new THREE.MeshStandardMaterial({
      color: 0x161b26,
      metalness: 0.78,
      roughness: 0.34
    });
    const crimsonTrimMat = new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      metalness: 0.55,
      roughness: 0.3,
      emissive: 0x450a0a,
      emissiveIntensity: 0.45
    });
    const purpleAccentMat = new THREE.MeshStandardMaterial({
      color: 0x7e22ce,
      metalness: 0.42,
      roughness: 0.26,
      emissive: 0x3b0764,
      emissiveIntensity: 0.55
    });

    const w = TABLE.width * SCALE;
    const h = TABLE.height * SCALE;
    const wallH = 0.74;
    const wallT = 0.38;

    // Outer left, right, top cabinet housing walls
    const leftBox = new THREE.Mesh(new THREE.BoxGeometry(wallT, wallH, h + wallT), steelMat);
    leftBox.position.set(-w * 0.5 - wallT * 0.4, wallH * 0.45, 0);
    leftBox.castShadow = true;
    leftBox.receiveShadow = true;
    this.cabinetGroup.add(leftBox);

    const rightBox = new THREE.Mesh(new THREE.BoxGeometry(wallT, wallH, h + wallT), steelMat);
    rightBox.position.set(w * 0.5 + wallT * 0.4, wallH * 0.45, 0);
    rightBox.castShadow = true;
    rightBox.receiveShadow = true;
    this.cabinetGroup.add(rightBox);

    const topBox = new THREE.Mesh(new THREE.BoxGeometry(w + wallT * 2, wallH, wallT), steelMat);
    topBox.position.set(0, wallH * 0.45, -h * 0.5 - wallT * 0.35);
    topBox.castShadow = true;
    this.cabinetGroup.add(topBox);

    // Inner curved 3D Space Cadet Top Arch Rail + Side Walls matching exact physics geometry!
    const archPts = [];
    const segs = 36;
    for (let i = 0; i <= segs; i++) {
      const a = Math.PI - (i / segs) * Math.PI; // Left (PI) -> Top (PI/2) -> Right (0)
      const tx = TABLE.archCenterX + Math.cos(a) * TABLE.archRadius;
      const ty = TABLE.archCenterY - Math.sin(a) * TABLE.archRadius;
      archPts.push(new THREE.Vector3(toWorldX(tx), 0.24, toWorldZ(ty)));
    }
    const archCurve = new THREE.CatmullRomCurve3(archPts);
    const archRail = new THREE.Mesh(new THREE.TubeGeometry(archCurve, 44, 0.14, 12, false), crimsonTrimMat);
    archRail.castShadow = true;
    this.cabinetGroup.add(archRail);

    // Gleaming chrome top wire rail hovering slightly above the crimson arch
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.94,
      roughness: 0.14
    });
    const wirePts = archPts.map((p) => new THREE.Vector3(p.x, 0.44, p.z));
    const wireArch = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wirePts), 40, 0.055, 8, false),
      chromeMat
    );
    this.cabinetGroup.add(wireArch);

    // Decorative iconic Space Cadet purple sculpted side ramp cowling along upper-left outer rim (purely outside playfield wall!)
    const cowlingPts = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const ty = 250 + t * 230;
      const tx = 13 + Math.sin(t * Math.PI) * -5;
      cowlingPts.push(new THREE.Vector3(toWorldX(tx), 0.36 + Math.sin(t * Math.PI) * 0.18, toWorldZ(ty)));
    }
    const purpleCowling = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cowlingPts), 24, 0.22, 10, false),
      purpleAccentMat
    );
    this.cabinetGroup.add(purpleCowling);

    // 3D Static Walls & Lower Funnel Guide Rails (exact physics match!)
    for (const seg of TABLE_WALLS) {
      const x1 = toWorldX(seg.x1);
      const z1 = toWorldZ(seg.y1);
      const x2 = toWorldX(seg.x2);
      const z2 = toWorldZ(seg.y2);
      const len = Math.hypot(x2 - x1, z2 - z1);
      const ang = Math.atan2(z2 - z1, x2 - x1);

      const railGeo = new THREE.BoxGeometry(len, seg.type === "guide" ? 0.34 : 0.42, 0.16);
      const railMesh = new THREE.Mesh(railGeo, seg.type === "guide" ? chromeMat : darkSteelMat);
      railMesh.position.set((x1 + x2) * 0.5, seg.type === "guide" ? 0.18 : 0.22, (z1 + z2) * 0.5);
      railMesh.rotation.y = -ang;
      railMesh.castShadow = true;
      railMesh.receiveShadow = true;
      this.cabinetGroup.add(railMesh);

      if (seg.type === "guide") {
        // Red Space Cadet neon trim stripe on top of funnel guide
        const trimMesh = new THREE.Mesh(new THREE.BoxGeometry(len, 0.06, 0.08), crimsonTrimMat);
        trimMesh.position.set((x1 + x2) * 0.5, 0.37, (z1 + z2) * 0.5);
        trimMesh.rotation.y = -ang;
        this.cabinetGroup.add(trimMesh);
      }
    }

    // Drain bay glowing red trough recessed under bottom flippers
    const drainMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 1.8),
      new THREE.MeshBasicMaterial({ color: 0x4c0519, transparent: true, opacity: 0.72 })
    );
    drainMesh.rotation.x = -Math.PI / 2;
    drainMesh.position.set(0, 0.008, toWorldZ(782));
    this.cabinetGroup.add(drainMesh);
  }

  // HUGE Crisp 3D-Projected Center Score, Multiplier, Combo & Mission Ring Display!
  _buildCenterHudPlane() {
    this.hudCanvas = document.createElement("canvas");
    this.hudCanvas.width = 512;
    this.hudCanvas.height = 512;
    this.hudCtx = this.hudCanvas.getContext("2d");

    this.hudTexture = new THREE.CanvasTexture(this.hudCanvas);
    this.hudTexture.colorSpace = THREE.SRGBColorSpace;
    this.hudTexture.anisotropy = 4;

    const hudGeo = new THREE.CircleGeometry(2.24, 64);
    const hudMat = new THREE.MeshBasicMaterial({
      map: this.hudTexture,
      transparent: true,
      depthWrite: false
    });
    this.centerHudMesh = new THREE.Mesh(hudGeo, hudMat);
    this.centerHudMesh.rotation.x = -Math.PI / 2;
    this.centerHudMesh.position.set(toWorldX(250), 0.022, toWorldZ(408));
    this.scene.add(this.centerHudMesh);
  }

  _updateCenterHud(state) {
    const scoreStr = formatScore(state.totalScore || 0);
    const targetStr = formatScore(state.targetScore || 5);
    const multStr = formatMult(state.multiplier || 1.0);
    const odActive = state.overdriveTimer > 0;
    const odSec = odActive ? state.overdriveTimer.toFixed(1) : "0";
    const bumperCount = state.bouncers.filter((b) => b.alive).length;
    const popBucket = Math.round((state.scorePop || 0) * 12);

    const key = `${scoreStr}|${targetStr}|${multStr}|${state.combo}|${state.level}|${odSec}|${bumperCount}|${popBucket}`;
    if (key === this.lastHudKey) return;
    this.lastHudKey = key;

    const ctx = this.hudCtx;
    const cx = 256;
    const cy = 256;
    ctx.clearRect(0, 0, 512, 512);

    const span = Math.max(1, state.targetScore - (state.prevTargetScore || 0));
    const progress = Math.max(0, Math.min(1, (state.totalScore - (state.prevTargetScore || 0)) / span));

    // Smoked cosmic glass circular backdrop matching Space Cadet central blue mission circle
    const bg = ctx.createRadialGradient(cx, cy, 18, cx, cy, 246);
    bg.addColorStop(0, odActive ? "rgba(68, 12, 68, 0.88)" : "rgba(7, 22, 46, 0.86)");
    bg.addColorStop(0.75, "rgba(6, 14, 30, 0.78)");
    bg.addColorStop(0.94, "rgba(6, 14, 30, 0.2)");
    bg.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(cx, cy, 246, 0, Math.PI * 2);
    ctx.fill();

    // 16 Classic Space Cadet Mission Ring Lamp Bulbs around perimeter lighting up with level progress!
    const lampCount = 16;
    const litLamps = Math.round(progress * lampCount);
    for (let i = 0; i < lampCount; i++) {
      const a = -Math.PI / 2 + (i / lampCount) * Math.PI * 2;
      const lx = cx + Math.cos(a) * 218;
      const ly = cy + Math.sin(a) * 218;
      const isLit = i < litLamps || odActive;

      ctx.save();
      ctx.beginPath();
      ctx.arc(lx, ly, 10.5, 0, Math.PI * 2);
      if (isLit) {
        ctx.fillStyle = odActive ? "#f472b6" : i % 2 === 0 ? "#fbbf24" : "#38bdf8";
        ctx.shadowColor = ctx.fillStyle;
        ctx.shadowBlur = 16;
      } else {
        ctx.fillStyle = "rgba(30, 41, 59, 0.72)";
      }
      ctx.fill();
      ctx.strokeStyle = isLit ? "#ffffff" : "rgba(148, 163, 184, 0.35)";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    }

    // Inner glowing progress ring arc
    ctx.strokeStyle = "rgba(56, 189, 248, 0.22)";
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(cx, cy, 192, 0, Math.PI * 2);
    ctx.stroke();

    if (progress > 0.002) {
      ctx.save();
      ctx.strokeStyle = odActive ? "#f472b6" : state.isBossLevel ? "#f43f5e" : "#38bdf8";
      ctx.shadowColor = ctx.strokeStyle;
      ctx.shadowBlur = 18;
      ctx.lineWidth = 10;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(cx, cy, 192, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
      ctx.stroke();
      ctx.restore();
    }

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    // Level & Target Header
    ctx.font = "800 24px 'JetBrains Mono', monospace";
    ctx.fillStyle = state.isBossLevel ? "#fda4af" : "#7dd3fc";
    const topLabel = state.isBossLevel ? `JEFE ${state.level} · META ${targetStr}` : `NIVEL ${state.level} · META ${targetStr}`;
    ctx.fillText(topLabel, cx, cy - 110);

    // HUGE Center Score Number with punchy hit-pop
    const pop = 1 + (state.scorePop || 0) * 0.14;
    const fSize = scoreStr.length >= 8 ? 78 : scoreStr.length >= 6 ? 94 : scoreStr.length >= 4 ? 114 : 132;
    ctx.save();
    ctx.translate(cx, cy - 16);
    ctx.scale(pop, pop);
    ctx.font = `900 ${fSize}px 'Space Grotesk', sans-serif`;
    ctx.shadowColor = odActive ? "rgba(244, 114, 182, 0.9)" : "rgba(56, 189, 248, 0.85)";
    ctx.shadowBlur = 28;
    ctx.fillStyle = "#ffffff";
    ctx.fillText(scoreStr, 0, 0);
    ctx.restore();

    // BIG Glowing Multiplier Readout
    const multVal = state.multiplier || 1.0;
    const multColor = odActive ? "#f472b6" : multVal >= 10 ? "#fde047" : multVal >= 3 ? "#fbbf24" : "#34d399";
    ctx.save();
    ctx.font = "900 62px 'JetBrains Mono', monospace";
    ctx.shadowColor = multColor;
    ctx.shadowBlur = 22;
    ctx.fillStyle = multColor;
    ctx.fillText(multStr, cx, cy + 78);
    ctx.restore();

    // Combo / Overdrive Footer
    ctx.font = "800 25px 'JetBrains Mono', monospace";
    if (odActive) {
      ctx.fillStyle = "#fde047";
      ctx.fillText(`OVERDRIVE ×${state.overdriveMultiplier || 2} · ${odSec}s`, cx, cy + 136);
    } else if (state.combo > 0) {
      ctx.fillStyle = state.combo >= 10 ? "#fbbf24" : "#bae6fd";
      ctx.fillText(`COMBO ${state.combo}`, cx, cy + 136);
    } else if (bumperCount === 0) {
      ctx.fillStyle = "rgba(186, 230, 253, 0.82)";
      ctx.fillText("PALAS: +1 PT", cx, cy + 136);
    } else {
      ctx.fillStyle = "rgba(148, 163, 184, 0.8)";
      ctx.fillText(`${bumperCount} BUMPERS`, cx, cy + 136);
    }

    this.hudTexture.needsUpdate = true;
  }

  // Authentic Space Cadet Tapered White/Red 3D Flippers
  _buildFlippers3D() {
    this.flipperMeshes = {
      left: this._createFlipperGroup("left"),
      right: this._createFlipperGroup("right")
    };
    this.scene.add(this.flipperMeshes.left.pivot);
    this.scene.add(this.flipperMeshes.right.pivot);
  }

  _createFlipperGroup() {
    const pivot = new THREE.Group();
    const len = TABLE.flipperBaseLength * SCALE;
    const r1 = TABLE.flipperRadiusBase * SCALE;
    const r2 = TABLE.flipperRadiusTip * SCALE;

    // 2D Tapered Capsule Shape extruded into 3D flipper bat
    const shape = new THREE.Shape();
    shape.absarc(0, 0, r1, Math.PI / 2, -Math.PI / 2, false);
    shape.lineTo(len, -r2);
    shape.absarc(len, 0, r2, -Math.PI / 2, Math.PI / 2, false);
    shape.closePath();

    const bodyGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.28,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.03,
      bevelSegments: 3
    });
    bodyGeo.rotateX(Math.PI / 2);

    // Classic Space Cadet glossy ivory-silver bat with glowing crimson rubber outline!
    const batMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      metalness: 0.35,
      roughness: 0.22
    });
    const batMesh = new THREE.Mesh(bodyGeo, batMat);
    batMesh.position.y = 0.34;
    batMesh.castShadow = true;
    batMesh.receiveShadow = true;
    pivot.add(batMesh);

    // Red Space Cadet rubber bumper edge around flipper perimeter
    const rubberGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.055,
      bevelSegments: 2
    });
    rubberGeo.rotateX(Math.PI / 2);
    const rubberMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0x7f1d1d,
      emissiveIntensity: 0.55,
      roughness: 0.4,
      metalness: 0.1
    });
    const rubberMesh = new THREE.Mesh(rubberGeo, rubberMat);
    rubberMesh.position.y = 0.24;
    pivot.add(rubberMesh);

    // Chrome pivot bushing cap
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(r1 * 0.62, r1 * 0.68, 0.14, 18),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.92, roughness: 0.15 })
    );
    cap.position.y = 0.4;
    pivot.add(cap);

    return { pivot, batMat, rubberMat, baseLen: TABLE.flipperBaseLength };
  }

  _buildSlingshots3D() {
    this.slingshotGroup = new THREE.Group();
    this.slingshotGroup.visible = false;
    this.scene.add(this.slingshotGroup);

    const slingTex = createSlingshotTexture();
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.94, roughness: 0.14 });
    this.slingBandMats = [];

    for (const sl of SLINGSHOTS) {
      const pts = sl.points;
      const shape = new THREE.Shape();
      shape.moveTo(toWorldX(pts[0].x), -toWorldZ(pts[0].y));
      shape.lineTo(toWorldX(pts[1].x), -toWorldZ(pts[1].y));
      shape.lineTo(toWorldX(pts[2].x), -toWorldZ(pts[2].y));
      shape.closePath();

      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.34,
        bevelEnabled: true,
        bevelThickness: 0.04,
        bevelSize: 0.03,
        bevelSegments: 2
      });
      geo.rotateX(-Math.PI / 2);

      const mat = new THREE.MeshStandardMaterial({
        map: slingTex,
        color: 0x93c5fd,
        emissive: 0x1e3a8a,
        emissiveIntensity: 0.45,
        roughness: 0.28,
        metalness: 0.35
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.y = 0.02;
      mesh.castShadow = true;
      this.slingshotGroup.add(mesh);

      // Active elastic neon face beam
      const p0 = new THREE.Vector3(toWorldX(pts[0].x), 0.24, toWorldZ(pts[0].y));
      const p1 = new THREE.Vector3(toWorldX(pts[1].x), 0.24, toWorldZ(pts[1].y));
      const bandMat = new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xd97706,
        emissiveIntensity: 0.85,
        roughness: 0.3
      });
      this.slingBandMats.push(bandMat);
      const band = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.LineCurve3(p0, p1), 4, 0.075, 8, false),
        bandMat
      );
      this.slingshotGroup.add(band);

      // 3 Chrome mounting posts
      for (const p of pts) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.5, 14), chromeMat);
        post.position.set(toWorldX(p.x), 0.26, toWorldZ(p.y));
        post.castShadow = true;
        this.slingshotGroup.add(post);
      }
    }
  }

  _buildShield3D() {
    const geo = new THREE.CylinderGeometry(0.06, 0.06, 3.85, 12);
    geo.rotateZ(Math.PI / 2);
    this.shieldMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.8,
      transparent: true,
      opacity: 0.9
    });
    this.shieldMesh = new THREE.Mesh(geo, this.shieldMat);
    this.shieldMesh.position.set(0, 0.24, toWorldZ(782));
    this.shieldMesh.visible = false;
    this.scene.add(this.shieldMesh);
  }

  _buildAimVisuals3D() {
    this.aimGroup = new THREE.Group();
    this.scene.add(this.aimGroup);

    // Glowing launch dock ring on the playfield
    const dockRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.46, 0.045, 12, 32),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 1.2
      })
    );
    dockRing.rotation.x = Math.PI / 2;
    dockRing.position.set(toWorldX(TABLE.launchX), 0.06, toWorldZ(TABLE.launchY));
    this.aimGroup.add(dockRing);
    this.aimDockRing = dockRing;

    // Preview idle ball sitting on the launch dock
    this.aimBallMesh = new THREE.Mesh(
      new THREE.SphereGeometry(TABLE.ballRadius * SCALE, 28, 20),
      new THREE.MeshStandardMaterial({
        map: this.ballTextures.chrome,
        metalness: 0.85,
        roughness: 0.16
      })
    );
    this.aimBallMesh.position.set(toWorldX(TABLE.launchX), TABLE.ballRadius * SCALE, toWorldZ(TABLE.launchY));
    this.aimBallMesh.castShadow = true;
    this.aimGroup.add(this.aimBallMesh);

    // Predictive 3D dotted trajectory line
    this.aimLineGeo = new THREE.BufferGeometry();
    this.aimLineMat = new THREE.LineDashedMaterial({
      color: 0x38bdf8,
      dashSize: 0.28,
      gapSize: 0.2,
      linewidth: 2
    });
    this.aimLine = new THREE.Line(this.aimLineGeo, this.aimLineMat);
    this.aimGroup.add(this.aimLine);

    // Pullback slingshot rod
    this.pullGeo = new THREE.BufferGeometry();
    this.pullMat = new THREE.LineBasicMaterial({ color: 0xfbbf24 });
    this.pullLine = new THREE.Line(this.pullGeo, this.pullMat);
    this.aimGroup.add(this.pullLine);

    // Bounce ring markers pool
    this.bounceRings = [];
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(
        new THREE.TorusGeometry(0.22, 0.035, 8, 24),
        new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
      );
      m.rotation.x = Math.PI / 2;
      m.visible = false;
      this.aimGroup.add(m);
      this.bounceRings.push(m);
    }
  }

  _buildPlacementGhost3D() {
    this.placeGroup = new THREE.Group();
    this.placeGroup.visible = false;
    this.scene.add(this.placeGroup);

    // 1. Holographic 3D Bumper Ghost
    this.ghostBumperGroup = new THREE.Group();
    const r = 22 * SCALE;
    this.ghostStemMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: 1.2,
      transparent: true,
      opacity: 0.62
    });
    const ghostStem = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.72, r * 0.85, 0.44, 20), this.ghostStemMat);
    ghostStem.position.y = 0.24;
    this.ghostBumperGroup.add(ghostStem);

    this.ghostCapMat = new THREE.MeshStandardMaterial({
      map: this.bumperCapTextures.standard,
      color: 0xffffff,
      emissive: 0x10b981,
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.86
    });
    const ghostCap = new THREE.Mesh(
      new THREE.CylinderGeometry(r, r * 1.05, 0.18, 28),
      [this.ghostStemMat, this.ghostCapMat, this.ghostStemMat]
    );
    ghostCap.position.y = 0.54;
    this.ghostBumperGroup.add(ghostCap);
    this.placeGroup.add(this.ghostBumperGroup);

    // 2. Holographic 3D Portal Ghost
    this.ghostPortalMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.5,
      transparent: true,
      opacity: 0.82
    });
    this.ghostPortalMesh = new THREE.Mesh(new THREE.TorusGeometry(21 * SCALE, 0.095, 12, 32), this.ghostPortalMat);
    this.ghostPortalMesh.rotation.x = Math.PI / 2;
    this.ghostPortalMesh.position.y = 0.14;
    this.ghostPortalMesh.visible = false;
    this.placeGroup.add(this.ghostPortalMesh);

    // 3. Base Validation Halo Ring (Green = Valid, Red = Invalid)
    this.ghostHaloMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    this.ghostHaloMesh = new THREE.Mesh(new THREE.RingGeometry(0.56, 0.74, 36), this.ghostHaloMat);
    this.ghostHaloMesh.rotation.x = -Math.PI / 2;
    this.ghostHaloMesh.position.y = 0.04;
    this.placeGroup.add(this.ghostHaloMesh);

    // 4. Tactical Effect Radius Ring (shows Tesla chain reach or Bomb explosion radius!)
    this.ghostEffectRingMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.ghostEffectRing = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.0, 48), this.ghostEffectRingMat);
    this.ghostEffectRing.rotation.x = -Math.PI / 2;
    this.ghostEffectRing.position.y = 0.035;
    this.ghostEffectRing.visible = false;
    this.placeGroup.add(this.ghostEffectRing);
  }

  _buildDynamicPools() {
    // 3D Shockwave expanding rings pool
    this.shockwavePool = [];
    const ringGeo = new THREE.RingGeometry(0.84, 1.0, 36);
    ringGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      m.visible = false;
      this.scene.add(m);
      this.shockwavePool.push(m);
    }

    // 3D Electric lightning bolts pool
    this.boltPool = [];
    for (let i = 0; i < 14; i++) {
      const line = new THREE.Line(
        new THREE.BufferGeometry(),
        new THREE.LineBasicMaterial({
          color: 0x7dd3fc,
          transparent: true,
          opacity: 1,
          blending: THREE.AdditiveBlending
        })
      );
      line.visible = false;
      this.scene.add(line);
      this.boltPool.push(line);
    }

    // 3D Glowing Spark Particles (Instanced / Points buffer for 60 FPS!)
    const maxP = 280;
    this.sparkPositions = new Float32Array(maxP * 3);
    this.sparkColors = new Float32Array(maxP * 3);
    this.sparkGeo = new THREE.BufferGeometry();
    this.sparkGeo.setAttribute("position", new THREE.BufferAttribute(this.sparkPositions, 3));
    this.sparkGeo.setAttribute("color", new THREE.BufferAttribute(this.sparkColors, 3));
    const sparkMat = new THREE.PointsMaterial({
      size: 0.24,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.sparkPoints = new THREE.Points(this.sparkGeo, sparkMat);
    this.scene.add(this.sparkPoints);
  }

  // Create a true 3D Space Cadet Mushroom Pop-Bumper (or Armored Boss Core)
  _createBouncer3D(b) {
    const group = new THREE.Group();
    const def = BOUNCER_TYPES[b.type] || BOUNCER_TYPES.standard;
    const r = b.radius * SCALE;
    const isBoss = b.type === "boss";

    // 1. Gleaming chrome base skirt ring
    const skirt = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 1.06, r * 1.15, 0.12, 24),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.16 })
    );
    skirt.position.y = 0.06;
    skirt.castShadow = true;
    group.add(skirt);

    // 2. Illuminated translucent glowing stem under mushroom cap
    const stemMat = new THREE.MeshStandardMaterial({
      color: def.color,
      emissive: def.color,
      emissiveIntensity: 0.75,
      roughness: 0.25,
      metalness: 0.15
    });
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.68, r * 0.78, isBoss ? 0.56 : 0.42, 20),
      stemMat
    );
    stem.position.y = isBoss ? 0.34 : 0.28;
    stem.castShadow = true;
    group.add(stem);

    // 3. Classic Painted Starburst 3D Mushroom Cap!
    const capSideMat = new THREE.MeshStandardMaterial({
      color: def.color,
      roughness: 0.26,
      metalness: 0.35
    });
    const capTopMat = new THREE.MeshStandardMaterial({
      map: this.bumperCapTextures[b.type] || this.bumperCapTextures.standard,
      roughness: 0.22,
      metalness: 0.22,
      emissive: def.color,
      emissiveIntensity: 0.18
    });
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.98, r * 1.04, isBoss ? 0.26 : 0.18, 28),
      [capSideMat, capTopMat, capSideMat]
    );
    cap.position.y = isBoss ? 0.66 : 0.52;
    cap.castShadow = true;
    cap.receiveShadow = true;
    group.add(cap);

    // Boss rotating orbital armor ring
    let armorRing = null;
    if (isBoss) {
      armorRing = new THREE.Mesh(
        new THREE.TorusGeometry(r * 1.18, 0.08, 10, 28),
        new THREE.MeshStandardMaterial({
          color: 0xfbbf24,
          emissive: 0x9a3412,
          emissiveIntensity: 0.7,
          metalness: 0.85,
          roughness: 0.2
        })
      );
      armorRing.rotation.x = Math.PI / 2;
      armorRing.position.y = 0.56;
      group.add(armorRing);
    }

    group.position.set(toWorldX(b.x), 0, toWorldZ(b.y));
    this.scene.add(group);
    return { group, stemMat, capTopMat, cap, armorRing };
  }

  _createPortal3D(p) {
    const group = new THREE.Group();
    const r = p.radius * SCALE;
    const color = new THREE.Color(p.color);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(r, 0.085, 12, 32),
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 1.5,
        metalness: 0.7,
        roughness: 0.2
      })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.08;
    group.add(ring);

    const core = new THREE.Mesh(
      new THREE.CircleGeometry(r * 0.85, 24),
      new THREE.MeshBasicMaterial({ color: 0x050712 })
    );
    core.rotation.x = -Math.PI / 2;
    core.position.y = 0.03;
    group.add(core);

    group.position.set(toWorldX(p.x), 0, toWorldZ(p.y));
    this.scene.add(group);
    return { group, ring };
  }

  resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    this.cssW = Math.max(240, Math.floor(rect.width));
    this.cssH = Math.max(320, Math.floor(rect.height));

    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(this.cssW, this.cssH, false);

    if (this.fxCanvas) {
      this.fxCanvas.width = Math.floor(this.cssW * this.dpr);
      this.fxCanvas.height = Math.floor(this.cssH * this.dpr);
    }

    const aspect = this.cssW / this.cssH;
    this.camera.aspect = aspect;

    // Auto-fit tilted 3D Space Cadet camera distance cleanly for BOTH narrow mobile and wide desktop!
    const fitBoost = aspect < 0.68 ? 0.68 / aspect : 1.0;
    const clampedBoost = Math.min(1.28, Math.max(0.96, fitBoost));
    this.baseCamPos.set(0, 16.4 * clampedBoost, 10.9 * clampedBoost);
    this.camTarget.set(0, -0.25, 0.2);

    this.camera.position.copy(this.baseCamPos);
    this.camera.lookAt(this.camTarget);
    this.camera.updateProjectionMatrix();
  }

  // Pixel-exact 3D Raycast from screen pointer to tilted Y=0 playfield plane!
  clientToTable(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);
    const hit = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(this.groundPlane, hit)) {
      return { x: toTableX(hit.x), y: toTableY(hit.z) };
    }
    return { x: TABLE.width * 0.5, y: TABLE.height * 0.5 };
  }

  _projectToOverlay(tx, ty, worldY = 0.6) {
    const v = new THREE.Vector3(toWorldX(tx), worldY, toWorldZ(ty));
    v.project(this.camera);
    return {
      x: (v.x * 0.5 + 0.5) * this.cssW,
      y: (-v.y * 0.5 + 0.5) * this.cssH
    };
  }

  render(state) {
    // 1. Camera shake & nudge jolt in 3D space
    const shakeAmt = (state.shakeIntensity || 0) * 0.025;
    const sx = (Math.random() * 2 - 1) * shakeAmt + (state.nudgeOffsetX || 0) * 0.02;
    const sz = (Math.random() * 2 - 1) * shakeAmt + (state.nudgeOffsetY || 0) * 0.02;
    this.camera.position.set(this.baseCamPos.x + sx, this.baseCamPos.y, this.baseCamPos.z + sz);
    this.camera.lookAt(this.camTarget.x + sx * 0.4, this.camTarget.y, this.camTarget.z + sz * 0.4);

    // 2. Overdrive ambient cabinet glow
    if (state.overdriveTimer > 0) {
      this.overdriveLight.intensity = 10 + Math.sin(state.time * 12) * 3.5;
    } else {
      this.overdriveLight.intensity = 0;
    }

    // 3. Update HUGE Center Space Cadet Mission Ring HUD
    this._updateCenterHud(state);

    // 4. Sync 3D Flippers
    this._syncFlipper3D(this.flipperMeshes.left, state.flippers.left, state);
    this._syncFlipper3D(this.flipperMeshes.right, state.flippers.right, state);

    // 5. Sync 3D Slingshots (visible once installed via Draft)
    this.slingshotGroup.visible = Boolean(state.slingshotsInstalled);
    if (state.slingshotsInstalled) {
      for (let i = 0; i < this.slingBandMats.length; i++) {
        const fl = state.slingshotStates[i]?.flash || 0;
        this.slingBandMats[i].emissiveIntensity = 0.8 + fl * 3.0;
      }
    }

    // 6. Sync Bottom Laser Shield
    this.shieldMesh.visible = state.shieldCharges > 0;
    if (this.shieldMesh.visible) {
      this.shieldMat.emissiveIntensity = 1.6 + Math.sin(state.time * 8) * 0.5;
    }

    // 7. Sync 3D Bouncers & Boss Core
    this._syncBouncers3D(state);

    // 8. Sync 3D Portals
    this._syncPortals3D(state);

    // 9. Sync 3D Aiming Visuals & Manual 3D Placement Ghost
    this._syncAim3D(state);
    this._syncPlacement3D(state);

    // 10. Sync 3D Balls & Trails
    this._syncBalls3D(state);

    // 11. Sync 3D Shockwaves, Lightning Bolts & Sparks
    this._syncEffects3D(state);

    // 12. Render 3D WebGL Scene
    this.renderer.render(this.scene, this.camera);

    // 13. Render crisp 2D Overlay Popups (+1, +250, +1.4M!, Aim %, Boss HP) projected from 3D!
    this._renderOverlay2D(state);
  }

  _syncFlipper3D(entry, f, state) {
    entry.pivot.position.set(toWorldX(f.px), 0, toWorldZ(f.py));
    entry.pivot.rotation.y = -f.angle;
    const lenRatio = f.length / entry.baseLen;
    entry.pivot.scale.set(lenRatio, 1, 1);
    const glow = (f.flash || 0) * 2.2 + (state.overdriveTimer > 0 ? 0.8 : 0.45);
    entry.rubberMat.emissiveIntensity = glow;
  }

  _syncBouncers3D(state) {
    const aliveIds = new Set();
    let maxFlash = 0;
    let flashSource = null;

    for (const b of state.bouncers) {
      if (!b.alive) continue;
      aliveIds.add(b.id);

      let entry = this.bouncerMeshes.get(b.id);
      if (!entry) {
        entry = this._createBouncer3D(b);
        this.bouncerMeshes.set(b.id, entry);
      }

      entry.group.position.set(toWorldX(b.x), 0, toWorldZ(b.y));
      const spawnScale = b.spawnAnim > 0 ? 1 + Math.sin(b.spawnAnim * Math.PI) * 0.5 : 1;
      const sx = (1 + b.squash * 0.22) * spawnScale;
      const sy = (1 - b.squash * 0.18) * spawnScale;
      entry.group.scale.set(sx, sy, sx);

      entry.stemMat.emissiveIntensity = 0.75 + b.hitFlash * 3.8;
      entry.capTopMat.emissiveIntensity = 0.16 + b.hitFlash * 1.4;

      if (b.type === "prism" || b.type === "boss") {
        entry.cap.rotation.y = state.time * (b.type === "boss" ? 1.1 : 0.8);
      }
      if (entry.armorRing) {
        entry.armorRing.rotation.z = -state.time * 1.5;
      }

      if (b.hitFlash > maxFlash) {
        maxFlash = b.hitFlash;
        flashSource = b;
      }
    }

    // Remove dead/cleared bouncers
    for (const [id, entry] of this.bouncerMeshes.entries()) {
      if (!aliveIds.has(id)) {
        this.scene.remove(entry.group);
        this.bouncerMeshes.delete(id);
      }
    }

    // Move dynamic 3D PointLight to brightest hitting bumper
    if (flashSource && maxFlash > 0.05) {
      const def = BOUNCER_TYPES[flashSource.type] || BOUNCER_TYPES.standard;
      this.flashLight.color.set(def.color);
      this.flashLight.position.set(toWorldX(flashSource.x), 1.4, toWorldZ(flashSource.y));
      this.flashLight.intensity = maxFlash * 12;
    } else {
      this.flashLight.intensity = 0;
    }
  }

  _syncPortals3D(state) {
    const activeIds = new Set();
    for (const p of state.portals) {
      activeIds.add(p.id);
      let entry = this.portalMeshes.get(p.id);
      if (!entry) {
        entry = this._createPortal3D(p);
        this.portalMeshes.set(p.id, entry);
      }
      entry.ring.rotation.z = state.time * 3.0 + p.phase;
    }
    for (const [id, entry] of this.portalMeshes.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(entry.group);
        this.portalMeshes.delete(id);
      }
    }
  }

  _syncAim3D(state) {
    const aiming = state.phase === "aiming";
    this.aimGroup.visible = aiming;
    if (!aiming) return;

    const ballDef = BALL_MAP[state.selectedBallId] || BALL_MAP.chrome;
    if (this.aimBallMesh.material.map !== this.ballTextures[ballDef.id]) {
      this.aimBallMesh.material.map = this.ballTextures[ballDef.id];
      this.aimBallMesh.material.needsUpdate = true;
    }
    this.aimBallMesh.rotation.y = state.time * 1.4;
    this.aimDockRing.scale.setScalar(1 + Math.sin(state.time * 5) * 0.06);

    if (state.aim.active && state.aim.trajectory) {
      const { points, bouncePoints } = state.aim.trajectory;
      const linePts = points.map((p) => new THREE.Vector3(toWorldX(p.x), 0.16, toWorldZ(p.y)));
      this.aimLineGeo.setFromPoints(linePts);
      this.aimLine.computeLineDistances();
      this.aimLineMat.color.set(state.aim.power > 0.82 ? 0xfbbf24 : 0x38bdf8);
      this.aimLine.visible = true;

      // Pullback elastic line
      const pullDist = 26 + state.aim.power * 68;
      const px = TABLE.launchX - Math.cos(state.aim.angle) * pullDist;
      const py = TABLE.launchY - Math.sin(state.aim.angle) * pullDist;
      this.pullGeo.setFromPoints([
        new THREE.Vector3(toWorldX(TABLE.launchX), 0.18, toWorldZ(TABLE.launchY)),
        new THREE.Vector3(toWorldX(px), 0.18, toWorldZ(py))
      ]);
      this.pullLine.visible = true;

      for (let i = 0; i < this.bounceRings.length; i++) {
        const bp = bouncePoints[i];
        const ring = this.bounceRings[i];
        if (bp) {
          ring.visible = true;
          ring.position.set(toWorldX(bp.x), 0.15, toWorldZ(bp.y));
          ring.material.color.set(bp.color || "#fbbf24");
        } else {
          ring.visible = false;
        }
      }
    } else {
      this.aimLine.visible = false;
      this.pullLine.visible = false;
      for (const r of this.bounceRings) r.visible = false;
    }
  }

  _syncBalls3D(state) {
    // Expand pool if multiball spawns extra spheres
    while (this.ballMeshes.length < state.balls.length) {
      const mat = new THREE.MeshStandardMaterial({
        map: this.ballTextures.chrome,
        metalness: 0.86,
        roughness: 0.16
      });
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 26, 18), mat);
      mesh.castShadow = true;

      // Glowing 3D trail line per ball
      const trailMat = new THREE.LineBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending
      });
      const trail = new THREE.Line(new THREE.BufferGeometry(), trailMat);

      this.scene.add(mesh);
      this.scene.add(trail);
      this.ballMeshes.push({ mesh, mat, trail, trailMat });
    }

    for (let i = 0; i < this.ballMeshes.length; i++) {
      const entry = this.ballMeshes[i];
      const ball = state.balls[i];
      if (!ball) {
        entry.mesh.visible = false;
        entry.trail.visible = false;
        continue;
      }

      const def = BALL_MAP[ball.typeId] || BALL_MAP.chrome;
      const wr = ball.radius * SCALE;

      entry.mesh.visible = true;
      entry.mesh.scale.setScalar(wr);
      entry.mesh.position.set(toWorldX(ball.x), wr + 0.01, toWorldZ(ball.y));

      // True 3D rolling rotation proportional to velocity!
      entry.mesh.rotation.x += ball.vy * 0.0008;
      entry.mesh.rotation.z -= ball.vx * 0.0008;

      if (entry.mat.map !== this.ballTextures[def.id]) {
        entry.mat.map = this.ballTextures[def.id];
        entry.mat.needsUpdate = true;
      }

      // Emissive intensity for glowing energy spheres (Nova/Plasma/Volt)
      if (ball.typeId === "nova") {
        entry.mat.emissive.set(ball.novaCharge > 55 ? 0xfde047 : 0xea580c);
        entry.mat.emissiveIntensity = 0.35 + (ball.novaCharge / 100) * 1.4;
      } else if (ball.typeId === "plasma" || ball.typeId === "volt") {
        entry.mat.emissive.set(def.colorSecondary);
        entry.mat.emissiveIntensity = 0.4;
      } else {
        entry.mat.emissive.set(0x000000);
        entry.mat.emissiveIntensity = 0;
      }

      // Sync 3D combo-colored motion trail
      if (ball.trail && ball.trail.length > 1) {
        const tPts = ball.trail.map((p) => new THREE.Vector3(toWorldX(p.x), wr, toWorldZ(p.y)));
        entry.trail.geometry.setFromPoints(tPts);
        const trailCol =
          state.overdriveTimer > 0
            ? 0xf472b6
            : state.combo >= 15
            ? 0xfbbf24
            : state.combo >= 8
            ? 0xc084fc
            : def.trailColor;
        entry.trailMat.color.set(trailCol);
        entry.trail.visible = true;
      } else {
        entry.trail.visible = false;
      }
    }
  }

  _syncEffects3D(state) {
    // 1. Expanding 3D Shockwave Rings
    for (let i = 0; i < this.shockwavePool.length; i++) {
      const m = this.shockwavePool[i];
      const r = state.shockwaves[i];
      if (!r) {
        m.visible = false;
        continue;
      }
      const p = 1 - r.life / r.maxLife;
      const rad = (r.startR + (r.endR - r.startR) * p) * SCALE;
      m.visible = true;
      m.position.set(toWorldX(r.x), 0.14, toWorldZ(r.y));
      m.scale.setScalar(Math.max(0.05, rad));
      m.material.color.set(r.color);
      m.material.opacity = Math.max(0, (1 - p) * 0.85);
    }

    // 2. Jagged 3D Electric Lightning Arcs
    for (let i = 0; i < this.boltPool.length; i++) {
      const line = this.boltPool[i];
      const b = state.bolts[i];
      if (!b) {
        line.visible = false;
        continue;
      }
      const pts = b.points.map((pt) => new THREE.Vector3(toWorldX(pt.x), 0.56, toWorldZ(pt.y)));
      line.geometry.setFromPoints(pts);
      line.material.color.set(b.color);
      line.material.opacity = Math.max(0, b.life / b.maxLife);
      line.visible = true;
    }

    // 3. 3D Spark Particles Buffer
    const maxP = this.sparkPositions.length / 3;
    const count = Math.min(maxP, state.particles.length);
    const tmpCol = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const p = state.particles[i];
      const alpha = Math.max(0, p.life / p.maxLife);
      this.sparkPositions[i * 3] = toWorldX(p.x);
      this.sparkPositions[i * 3 + 1] = 0.25 + alpha * 0.55;
      this.sparkPositions[i * 3 + 2] = toWorldZ(p.y);

      tmpCol.set(p.color);
      this.sparkColors[i * 3] = tmpCol.r * alpha;
      this.sparkColors[i * 3 + 1] = tmpCol.g * alpha;
      this.sparkColors[i * 3 + 2] = tmpCol.b * alpha;
    }
    this.sparkGeo.setDrawRange(0, count);
    this.sparkGeo.attributes.position.needsUpdate = true;
    this.sparkGeo.attributes.color.needsUpdate = true;
  }

  _syncPlacement3D(state) {
    const placing = state.phase === "placing" && state.placement && state.placement.active;
    this.placeGroup.visible = placing;
    if (!placing) return;

    const pl = state.placement;
    const item = pl.queue[pl.index];
    if (!item) {
      this.placeGroup.visible = false;
      return;
    }

    const wx = toWorldX(pl.x);
    const wz = toWorldZ(pl.y);
    const bob = Math.sin(state.time * 6.5) * 0.08 + 0.08;
    const okColor = pl.valid ? 0x10b981 : 0xf43f5e;

    this.placeGroup.position.set(wx, 0, wz);
    this.ghostHaloMat.color.setHex(okColor);
    const haloPulse = 1 + Math.sin(state.time * 8) * 0.08;
    this.ghostHaloMesh.scale.setScalar((pl.radius / 22) * haloPulse);

    if (item.kind === "portal") {
      this.ghostBumperGroup.visible = false;
      this.ghostPortalMesh.visible = true;
      this.ghostPortalMesh.position.y = 0.14 + bob * 0.5;
      this.ghostPortalMesh.rotation.z = state.time * 3.5;
      this.ghostPortalMat.color.set(pl.valid ? item.color : "#f43f5e");
      this.ghostPortalMat.emissive.set(pl.valid ? item.color : "#f43f5e");
    } else {
      this.ghostPortalMesh.visible = false;
      this.ghostBumperGroup.visible = true;
      this.ghostBumperGroup.position.y = bob;
      const rScale = pl.radius / 22;
      this.ghostBumperGroup.scale.set(rScale, 1, rScale);

      const tex = this.bumperCapTextures[item.type] || this.bumperCapTextures.standard;
      if (this.ghostCapMat.map !== tex) {
        this.ghostCapMat.map = tex;
        this.ghostCapMat.needsUpdate = true;
      }
      const defColor = BOUNCER_TYPES[item.type]?.color || "#38bdf8";
      this.ghostStemMat.color.set(pl.valid ? defColor : "#f43f5e");
      this.ghostStemMat.emissive.setHex(okColor);
      this.ghostCapMat.emissive.setHex(okColor);
    }

    if (pl.effectRadius > 0) {
      this.ghostEffectRing.visible = true;
      this.ghostEffectRing.scale.setScalar(pl.effectRadius * SCALE);
      this.ghostEffectRingMat.color.set(pl.valid ? (BOUNCER_TYPES[item.type]?.color || "#38bdf8") : "#f43f5e");
    } else {
      this.ghostEffectRing.visible = false;
    }
  }

  _renderOverlay2D(state) {
    if (!this.fxCtx) return;
    const ctx = this.fxCtx;
    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.cssW, this.cssH);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    // Idle launch instruction projected cleanly above launch dock
    if (state.phase === "aiming" && !state.aim.active) {
      const pos = this._projectToOverlay(TABLE.launchX, TABLE.launchY - 46, 0.35);
      ctx.font = "800 12px 'Space Grotesk', sans-serif";
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = "rgba(4, 7, 13, 0.9)";
      ctx.strokeText("ARRASTRA Y SUELTA PARA LANZAR", pos.x, pos.y);
      ctx.fillStyle = "#e0f2fe";
      ctx.fillText("ARRASTRA Y SUELTA PARA LANZAR", pos.x, pos.y);
    } else if (state.phase === "aiming" && state.aim.active) {
      const pos = this._projectToOverlay(TABLE.launchX, TABLE.launchY + 38, 0.3);
      ctx.fillStyle = "rgba(6, 11, 20, 0.88)";
      ctx.strokeStyle = state.aim.power > 0.82 ? "#fbbf24" : "#38bdf8";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(pos.x - 32, pos.y - 11, 64, 22, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.font = "800 11px 'JetBrains Mono', monospace";
      ctx.fillText(`${Math.round(state.aim.power * 100)}%`, pos.x, pos.y);
    }

    // Placement Mode overlay: frozen live ball markers + invalid placement tooltip!
    if (state.phase === "placing" && state.placement && state.placement.active) {
      for (const ball of state.balls) {
        const bp = this._projectToOverlay(ball.x, ball.y, 0.35);
        ctx.save();
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(bp.x, bp.y, 16, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = "800 9px 'JetBrains Mono', monospace";
        ctx.fillStyle = "#bae6fd";
        ctx.fillText("EN VUELO", bp.x, bp.y - 23);
        ctx.restore();
      }

      const pl = state.placement;
      const gp = this._projectToOverlay(pl.x, pl.y, 0.85);
      if (!pl.valid && pl.reason) {
        ctx.save();
        ctx.font = "800 11px 'Space Grotesk', sans-serif";
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = "rgba(15, 4, 8, 0.95)";
        ctx.strokeText(`✕ ${pl.reason}`, gp.x, gp.y - 22);
        ctx.fillStyle = "#fda4af";
        ctx.fillText(`✕ ${pl.reason}`, gp.x, gp.y - 22);
        ctx.restore();
      } else if (pl.effectRadius > 0) {
        ctx.save();
        ctx.font = "800 10px 'JetBrains Mono', monospace";
        ctx.lineWidth = 3;
        ctx.strokeStyle = "rgba(4, 7, 14, 0.9)";
        const radTxt = pl.queue[pl.index]?.type === "tesla" ? "ALCANCE RAYO" : "RADIO EXPLOSIÓN";
        ctx.strokeText(radTxt, gp.x, gp.y - 24);
        ctx.fillStyle = "#7dd3fc";
        ctx.fillText(radTxt, gp.x, gp.y - 24);
        ctx.restore();
      }
    }

    // Charge Pips projected crisply above Prism & Bomb 3D Bumpers (1/3, 2/3!)
    for (const b of state.bouncers) {
      if (!b.alive || b.maxCharges <= 0 || b.type === "boss") continue;
      const pos = this._projectToOverlay(b.x, b.y, 0.78);
      const def = BOUNCER_TYPES[b.type] || BOUNCER_TYPES.standard;
      const spacing = 10;
      const startX = pos.x - ((b.maxCharges - 1) * spacing) * 0.5;
      for (let i = 0; i < b.maxCharges; i++) {
        const px = startX + i * spacing;
        const py = pos.y - 16;
        const filled = i < b.charges;
        ctx.beginPath();
        ctx.arc(px, py, 3.6, 0, Math.PI * 2);
        ctx.fillStyle = filled ? "#ffffff" : "rgba(6, 10, 18, 0.85)";
        ctx.fill();
        ctx.strokeStyle = filled ? def.color : "rgba(148, 163, 184, 0.55)";
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    }

    // Boss HP label projected over Boss Core
    if (state.boss && state.boss.alive) {
      const pos = this._projectToOverlay(state.boss.x, state.boss.y, 0.9);
      ctx.font = "800 12px 'JetBrains Mono', monospace";
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = "rgba(4, 7, 13, 0.95)";
      const hpTxt = `JEFE HP ${Math.ceil(state.boss.hp)}`;
      ctx.strokeText(hpTxt, pos.x, pos.y);
      ctx.fillStyle = "#fde047";
      ctx.fillText(hpTxt, pos.x, pos.y);
    }

    // Floating score & combo popups projected from 3D world space!
    for (const ft of state.floatingTexts) {
      const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.45);
      const popScale = ft.life > ft.maxLife * 0.8 ? 1.24 : 1.0;
      const pos = this._projectToOverlay(ft.x, ft.y, 0.65);

      ctx.save();
      ctx.translate(pos.x, pos.y);
      ctx.scale(popScale, popScale);
      ctx.globalAlpha = alpha;
      ctx.font = `900 ${ft.size}px 'Space Grotesk', sans-serif`;
      ctx.lineWidth = 3.8;
      ctx.strokeStyle = "rgba(3, 6, 14, 0.94)";
      ctx.strokeText(ft.text, 0, 0);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, 0, 0);
      ctx.restore();
    }

    ctx.restore();
  }
}
