// NOVA PINBALL — Auto-Save, Export/Import JSON with Integrity Checksum & Validation

import { SAVE_KEY, SAVE_SCHEMA_VERSION, BALL_MAP, SHOP_STAT_UPGRADES, SHOP_TECH_UNLOCKS } from "./config.js";

export function createDefaultSave() {
  return {
    version: SAVE_SCHEMA_VERSION,
    coins: 0,
    selectedBall: "chrome",
    unlockedBalls: ["chrome"],
    upgrades: {
      scoreMult: 0,
      multGrowth: 0,
      overdriveAmp: 0,
      coinMult: 0,
      extraBalls: 0,
      aimBounces: 0,
      flipperPower: 0,
      draftLuck: 0
    },
    techUnlocks: {
      unlockPrism: false,
      unlockTesla: false,
      unlockBomb: false,
      unlockPortals: false,
      unlockMythic: false
    },
    stats: {
      highScore: 0,
      bestLevel: 0,
      bestCombo: 0,
      totalRuns: 0,
      totalCoinsEarned: 0,
      totalHits: 0,
      bossesDefeated: 0
    },
    settings: {
      muted: false,
      volume: 0.72
    },
    updatedAt: new Date().toISOString()
  };
}

// Deterministic FNV-1a 32-bit hash for save integrity verification
function computeChecksum(dataObj) {
  const canonical = JSON.stringify(dataObj);
  let hash = 0x811c9dc5;
  for (let i = 0; i < canonical.length; i++) {
    hash ^= canonical.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return ("00000000" + (hash >>> 0).toString(16)).slice(-8);
}

// Sanitize & normalize any loaded save object so partial/older saves never crash
export function sanitizeSaveData(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("El archivo no contiene un objeto JSON válido.");
  }

  const base = createDefaultSave();

  // Support both wrapped export envelope ({ schema, version, checksum, data }) and direct save object
  let payload = raw;
  if (raw.data && typeof raw.data === "object") {
    if (raw.schema && raw.schema !== "nova-pinball-save") {
      throw new Error("Este archivo no corresponde a una partida de Nova Pinball.");
    }
    if (raw.checksum) {
      const expected = computeChecksum(raw.data);
      if (raw.checksum !== expected) {
        throw new Error("El archivo de guardado está corrupto o ha sido modificado (checksum inválido).");
      }
    }
    payload = raw.data;
  }

  if (typeof payload.coins !== "number" && typeof payload.selectedBall !== "string" && !payload.stats) {
    throw new Error("Estructura de guardado incompatible con Nova Pinball.");
  }

  const version = Number(payload.version ?? 1);
  if (!Number.isFinite(version) || version < 1 || version > SAVE_SCHEMA_VERSION + 2) {
    throw new Error(`Versión de guardado no soportada (v${payload.version}).`);
  }

  base.version = SAVE_SCHEMA_VERSION;
  base.coins = Math.max(0, Math.floor(Number(payload.coins) || 0));

  // Unlocked balls
  const ballsSet = new Set(["chrome"]);
  if (Array.isArray(payload.unlockedBalls)) {
    for (const id of payload.unlockedBalls) {
      if (typeof id === "string" && BALL_MAP[id]) {
        ballsSet.add(id);
      }
    }
  }
  base.unlockedBalls = [...ballsSet];
  base.selectedBall = ballsSet.has(payload.selectedBall) ? payload.selectedBall : "chrome";

  // Stat upgrades clamped to valid bounds
  if (payload.upgrades && typeof payload.upgrades === "object") {
    for (const u of SHOP_STAT_UPGRADES) {
      const val = Math.floor(Number(payload.upgrades[u.id]) || 0);
      base.upgrades[u.id] = Math.max(0, Math.min(u.maxLevel, val));
    }
  }

  // Tech unlocks
  if (payload.techUnlocks && typeof payload.techUnlocks === "object") {
    for (const t of SHOP_TECH_UNLOCKS) {
      base.techUnlocks[t.id] = Boolean(payload.techUnlocks[t.id]);
    }
  }

  // Global stats
  if (payload.stats && typeof payload.stats === "object") {
    base.stats.highScore = Math.max(0, Math.floor(Number(payload.stats.highScore) || 0));
    base.stats.bestLevel = Math.max(0, Math.floor(Number(payload.stats.bestLevel) || 0));
    base.stats.bestCombo = Math.max(0, Math.floor(Number(payload.stats.bestCombo) || 0));
    base.stats.totalRuns = Math.max(0, Math.floor(Number(payload.stats.totalRuns) || 0));
    base.stats.totalCoinsEarned = Math.max(0, Math.floor(Number(payload.stats.totalCoinsEarned) || 0));
    base.stats.totalHits = Math.max(0, Math.floor(Number(payload.stats.totalHits) || 0));
    base.stats.bossesDefeated = Math.max(0, Math.floor(Number(payload.stats.bossesDefeated) || 0));
  }

  // Audio/UI settings
  if (payload.settings && typeof payload.settings === "object") {
    base.settings.muted = Boolean(payload.settings.muted);
    const vol = Number(payload.settings.volume);
    base.settings.volume = Number.isFinite(vol) ? Math.max(0, Math.min(1, vol)) : 0.72;
  }

  base.updatedAt = typeof payload.updatedAt === "string" ? payload.updatedAt : new Date().toISOString();
  return base;
}

export class SaveManager {
  constructor() {
    this.data = this.load();
  }

  load() {
    try {
      const rawStr = localStorage.getItem(SAVE_KEY);
      if (!rawStr) return createDefaultSave();
      const parsed = JSON.parse(rawStr);
      return sanitizeSaveData(parsed);
    } catch {
      return createDefaultSave();
    }
  }

  save() {
    this.data.updatedAt = new Date().toISOString();
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.data));
    } catch {
      // Ignore quota / private mode errors gracefully
    }
  }

  reset() {
    this.data = createDefaultSave();
    this.save();
    return this.data;
  }

  buildExportPayload() {
    const cleanData = sanitizeSaveData(this.data);
    cleanData.updatedAt = new Date().toISOString();
    return {
      schema: "nova-pinball-save",
      version: SAVE_SCHEMA_VERSION,
      exportedAt: cleanData.updatedAt,
      checksum: computeChecksum(cleanData),
      data: cleanData
    };
  }

  exportToFile() {
    const envelope = this.buildExportPayload();
    const json = JSON.stringify(envelope, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const dd = String(now.getDate()).padStart(2, "0");
    const filename = `pinball-save-${yyyy}-${mm}-${dd}.json`;

    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return filename;
  }

  importFromText(text) {
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error("El archivo no es un JSON válido.");
    }
    const validated = sanitizeSaveData(parsed);
    this.data = validated;
    this.save();
    return this.data;
  }
}
