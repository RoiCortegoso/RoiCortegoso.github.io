// NOVA PINBALL 3D — Core Configuration, Exponential Progression (100 pts -> Millions), Balls, Bouncers & Upgrades

export const SAVE_KEY = "nova_pinball_save_v1";
export const SAVE_SCHEMA_VERSION = 1;

// Logical Playfield Coordinates (500 x 820 plane mapped onto tilted 3D Space Cadet table)
export const TABLE = {
  width: 500,
  height: 820,
  wallPad: 22,
  archCenterX: 250,
  archCenterY: 250,
  archRadius: 228,
  drainY: 838,
  launchX: 250,
  launchY: 656,
  flipperY: 734,
  leftFlipperPivot: { x: 146, y: 734 },
  rightFlipperPivot: { x: 354, y: 734 },
  flipperBaseLength: 82,
  flipperMaxLength: 96,
  flipperRadiusBase: 11,
  flipperRadiusTip: 7,
  leftRestAngle: 0.42,
  leftActiveAngle: -0.56,
  rightRestAngle: Math.PI - 0.42,
  rightActiveAngle: Math.PI + 0.56,
  gravity: 860,
  ballRadius: 11.5,
  miniBallRadius: 7.5,
  maxSpeed: 1320,
  minLaunchSpeed: 540,
  maxLaunchSpeed: 1140,
  substeps: 8,
  maxBoardBouncers: 18
};

export const TABLE_WALLS = [
  { x1: 22, y1: 598, x2: 142, y2: 730, type: "guide" },
  { x1: 478, y1: 598, x2: 358, y2: 730, type: "guide" },
  { x1: 22, y1: 250, x2: 22, y2: 598, type: "wall" },
  { x1: 478, y1: 250, x2: 478, y2: 598, type: "wall" }
];

export const SLINGSHOTS = [
  {
    id: "sling-left",
    side: "left",
    points: [
      { x: 54, y: 556 },
      { x: 116, y: 656 },
      { x: 54, y: 626 }
    ],
    activeEdge: 0,
    kickSpeed: 640
  },
  {
    id: "sling-right",
    side: "right",
    points: [
      { x: 446, y: 556 },
      { x: 384, y: 656 },
      { x: 446, y: 626 }
    ],
    activeEdge: 0,
    kickSpeed: 640
  }
];

export function formatScore(val, compactFrom = 1_000_000) {
  const n = Math.floor(Number(val) || 0);
  if (n >= 1_000_000_000_000) return `${(n / 1_000_000_000_000).toFixed(2)}T`;
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(2)}B`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n >= 100_000_000 ? 1 : 2)}M`;
  if (n >= compactFrom && n >= 10_000) return `${(n / 1_000).toFixed(n >= 100_000 ? 0 : 1)}K`;
  return n.toLocaleString("es-ES");
}

export function formatMult(val) {
  const n = Number(val) || 1;
  if (n >= 1_000_000) return `×${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 10_000) return `×${(n / 1_000).toFixed(1)}K`;
  if (n >= 100) return `×${Math.round(n)}`;
  return `×${n.toFixed(1)}`;
}

export const BALL_TYPES = [
  {
    id: "chrome",
    name: "Cromo",
    subtitle: "Equilibrada",
    cost: 0,
    colorPrimary: "#e2e8f0",
    colorSecondary: "#38bdf8",
    colorCore: "#ffffff",
    trailColor: "#38bdf8",
    mass: 1.0,
    gravityScale: 1.0,
    restitution: 0.96,
    scoreMult: 1.0,
    extraAimBounce: 1,
    description: "Esfera de acero cromado clásico Space Cadet. Control preciso, rebote limpio y +1 rebote extra en la mira.",
    stats: { control: 90, peso: 55, rebote: 72, poder: 60 }
  },
  {
    id: "tungsten",
    name: "Tungsteno",
    subtitle: "Pesada · Onda de choque",
    cost: 120,
    colorPrimary: "#94a3b8",
    colorSecondary: "#f59e0b",
    colorCore: "#fef08a",
    trailColor: "#f59e0b",
    mass: 1.48,
    gravityScale: 1.22,
    restitution: 0.9,
    scoreMult: 1.55,
    shockwaveRadius: 112,
    shockwaveSpeedThreshold: 460,
    description: "Núcleo hiperdenso. +55% puntos base y desata ondas sísmicas en impactos fuertes activando bumpers cercanos.",
    stats: { control: 65, peso: 100, rebote: 62, poder: 92 }
  },
  {
    id: "plasma",
    name: "Plasma",
    subtitle: "Divisora · Clones",
    cost: 280,
    colorPrimary: "#c084fc",
    colorSecondary: "#38bdf8",
    colorCore: "#f5d0fe",
    trailColor: "#c084fc",
    mass: 0.92,
    gravityScale: 0.95,
    restitution: 0.98,
    scoreMult: 1.25,
    splitEvery: 7,
    cloneDuration: 9.5,
    description: "Cada 7 rebotes se divide soltando un clon de plasma que también puntúa, carga Overdrive y activa bumpers.",
    stats: { control: 80, peso: 48, rebote: 78, poder: 85 }
  },
  {
    id: "volt",
    name: "Voltio",
    subtitle: "Eléctrica · Arcos",
    cost: 550,
    colorPrimary: "#38bdf8",
    colorSecondary: "#818cf8",
    colorCore: "#e0f2fe",
    trailColor: "#38bdf8",
    mass: 0.96,
    gravityScale: 0.98,
    restitution: 0.98,
    scoreMult: 1.4,
    arcRange: 185,
    arcTargets: 2,
    description: "Al golpear cualquier bumper dispara arcos eléctricos automáticos a 1–2 bumpers cercanos encadenando combos.",
    stats: { control: 82, peso: 52, rebote: 76, poder: 90 }
  },
  {
    id: "hyper",
    name: "Hiper-Goma",
    subtitle: "Cinética · Multiplicadora",
    cost: 950,
    colorPrimary: "#4ade80",
    colorSecondary: "#f43f5e",
    colorCore: "#dcfce7",
    trailColor: "#4ade80",
    mass: 0.88,
    gravityScale: 0.93,
    restitution: 1.11,
    scoreMult: 1.35,
    speedGainPerHit: 1.045,
    multGainPerHit: 0.18,
    description: "Restitución extrema. Cada rebote acelera la bola y suma +0.18x directo al multiplicador activo.",
    stats: { control: 68, peso: 42, rebote: 100, poder: 88 }
  },
  {
    id: "nova",
    name: "Nova",
    subtitle: "Explosiva · Supernova",
    cost: 1600,
    colorPrimary: "#fb923c",
    colorSecondary: "#ef4444",
    colorCore: "#fff7ed",
    trailColor: "#fb923c",
    mass: 1.12,
    gravityScale: 1.04,
    restitution: 0.99,
    scoreMult: 1.85,
    chargePerHit: 12,
    detonateRadius: 195,
    description: "Carga energía solar en cada rebote. Al 100% detona una Supernova que activa todo alrededor con ×3 puntos.",
    stats: { control: 76, peso: 72, rebote: 80, poder: 100 }
  }
];

export const BALL_MAP = Object.fromEntries(BALL_TYPES.map((b) => [b.id, b]));

// Tight early-game base values (so Run #1 makes 100 pts a genuine challenge, while multipliers rocket into MILLIONS!)
export const BOUNCER_TYPES = {
  standard: {
    id: "standard",
    name: "Estándar",
    baseScore: 3,
    restitution: 1.08,
    minKick: 380,
    color: "#ef4444", // Classic Space Cadet red/white target bumper!
    glow: "#991b1b",
    rim: "#ffffff",
    radius: 22
  },
  turbo: {
    id: "turbo",
    name: "Turbo",
    baseScore: 5,
    restitution: 1.38,
    minKick: 680,
    comboBonus: 2,
    color: "#f97316",
    glow: "#9a3412",
    rim: "#ffedd5",
    radius: 22
  },
  multiplier: {
    id: "multiplier",
    name: "Multiplicador",
    baseScore: 2,
    restitution: 1.08,
    minKick: 400,
    multAdd: 0.25,
    color: "#10b981",
    glow: "#047857",
    rim: "#d1fae5",
    radius: 23
  },
  prism: {
    id: "prism",
    name: "Prisma",
    baseScore: 8,
    restitution: 1.1,
    minKick: 420,
    chargesNeeded: 3,
    color: "#a855f7",
    glow: "#6b21a8",
    rim: "#f3e8ff",
    radius: 24
  },
  tesla: {
    id: "tesla",
    name: "Tesla",
    baseScore: 7,
    restitution: 1.08,
    minKick: 410,
    chainRange: 190,
    chainCount: 3,
    color: "#38bdf8",
    glow: "#1d4ed8",
    rim: "#e0f2fe",
    radius: 23
  },
  bomb: {
    id: "bomb",
    name: "Bomba",
    baseScore: 8,
    explosionScore: 35,
    explosionRadius: 185,
    restitution: 1.12,
    minKick: 440,
    chargesNeeded: 3,
    color: "#f43f5e",
    glow: "#881337",
    rim: "#ffe4e6",
    radius: 24
  },
  coin: {
    id: "coin",
    name: "Dorado",
    baseScore: 6,
    restitution: 1.1,
    minKick: 410,
    color: "#fbbf24",
    glow: "#b45309",
    rim: "#fef3c7",
    radius: 22
  },
  boss: {
    id: "boss",
    name: "Núcleo Jefe",
    baseScore: 15,
    restitution: 1.15,
    minKick: 480,
    color: "#e11d48",
    glow: "#881337",
    rim: "#ffe4e6",
    radius: 38
  }
};

// Build-Your-Own-Pinball Draft Pool with 4 Rarity Tiers (Común, Rara, Épica, Mítica)
export const ROGUELITE_UPGRADES = [
  // === BOARD BUILDER / BUMPER INSTALLERS ===
  {
    id: "add_standard_pair",
    name: "Par de Bumpers",
    category: "bumper",
    rarity: "common",
    icon: "🎯",
    desc: "Instala 2 Bumpers Space Cadet (+3 pts base cada uno) en tu mesa.",
    stackable: true,
    installs: ["standard", "standard"]
  },
  {
    id: "add_turbo",
    name: "Bumper Turbo",
    category: "bumper",
    rarity: "common",
    icon: "🚀",
    desc: "Instala 1 Bumper Turbo (+5 pts base, acelera la bola y suma +2 al combo).",
    stackable: true,
    installs: ["turbo"]
  },
  {
    id: "add_multiplier",
    name: "Bumper Multiplicador",
    category: "bumper",
    rarity: "common",
    icon: "✖️",
    desc: "Instala 1 Bumper Multiplicador (+2 pts base y aumenta el multiplicador activo cada golpe).",
    stackable: true,
    installs: ["multiplier"]
  },
  {
    id: "add_coin",
    name: "Bumper Dorado",
    category: "bumper",
    rarity: "common",
    icon: "🪙",
    desc: "Instala 1 Bumper Dorado (+6 pts base, genera créditos y Jackpot en combo ≥ 10).",
    stackable: true,
    installs: ["coin"]
  },
  {
    id: "install_slingshots",
    name: "Slingshots Eléctricos",
    category: "bumper",
    rarity: "common",
    icon: "🔺",
    desc: "Monta los 2 Slingshots triangulares Space Cadet encima de las palas (+4 pts).",
    stackable: false,
    specialInstall: "slingshots"
  },
  {
    id: "add_prism",
    name: "Bumper Prisma",
    category: "bumper",
    rarity: "rare",
    icon: "🔮",
    desc: "Instala 1 Bumper Prisma: cada 3 golpes suelta 1–2 bolas extra en pleno vuelo.",
    stackable: true,
    installs: ["prism"],
    techKey: "unlockPrism",
    minLevel: 2
  },
  {
    id: "add_tesla",
    name: "Bobina Tesla",
    category: "bumper",
    rarity: "rare",
    icon: "⚡",
    desc: "Instala 1 Bumper Tesla (+7 pts) que dispara rayos a hasta 3 bumpers cercanos.",
    stackable: true,
    installs: ["tesla"],
    techKey: "unlockTesla",
    minLevel: 2
  },
  {
    id: "add_bomb",
    name: "Bomba de Sobrecarga",
    category: "bumper",
    rarity: "rare",
    icon: "💣",
    desc: "Instala 1 Bumper Bomba: al 3.er golpe explota (+35 pts base) activando todo alrededor.",
    stackable: true,
    installs: ["bomb"],
    techKey: "unlockBomb",
    minLevel: 2
  },
  {
    id: "install_portals",
    name: "Agujeros de Gusano",
    category: "bumper",
    rarity: "rare",
    icon: "🌀",
    desc: "Instala un par de Portales espaciales en los laterales (+12 pts y conserva velocidad).",
    stackable: false,
    specialInstall: "portals",
    techKey: "unlockPortals",
    minLevel: 2
  },
  {
    id: "add_elite_trio",
    name: "Trío Galáctico",
    category: "bumper",
    rarity: "epic",
    icon: "🌟",
    desc: "Instala de golpe 1 Bumper Turbo + 1 Multiplicador + 1 Dorado en tu mesa.",
    stackable: true,
    installs: ["turbo", "multiplier", "coin"],
    minLevel: 3
  },
  {
    id: "add_orbital_mult",
    name: "Satélite Multiplicador",
    category: "bumper",
    rarity: "epic",
    icon: "🛰️",
    desc: "Instala 1 Bumper Multiplicador orbitante en torno al núcleo (+14 pts base y +0.5x).",
    stackable: true,
    specialInstall: "orbital",
    minLevel: 3
  },

  // === POWER & MULTIPLICATIVE SYNERGY UPGRADES ===
  {
    id: "boost_flippers",
    name: "Palas Titán",
    category: "synergy",
    rarity: "common",
    icon: "🛡️",
    desc: "Las palas suman +2 pts base extra y ganan +15% tamaño y fuerza de golpeo.",
    stackable: true
  },
  {
    id: "overclock_bumpers",
    name: "Bumpers ×1.6",
    category: "synergy",
    rarity: "common",
    icon: "⚙️",
    desc: "Multiplica ×1.6 la puntuación base de todos tus bumpers (acumulativo exponencial).",
    stackable: true,
    requiresBumpers: 1
  },
  {
    id: "wall_combo",
    name: "Muros Conductores",
    category: "synergy",
    rarity: "common",
    icon: "⚡",
    desc: "Rebotar en paredes y techo suma +1 al combo y +2 pts base.",
    stackable: true
  },
  {
    id: "fast_overdrive",
    name: "Reactor Overdrive",
    category: "synergy",
    rarity: "common",
    icon: "🔥",
    desc: "OVERDRIVE se carga un +45% más rápido y dura +3s extra.",
    stackable: true
  },
  {
    id: "extra_ball_run",
    name: "Cargador Extra",
    category: "synergy",
    rarity: "common",
    icon: "⚪",
    desc: "+1 bola máxima al recargar en cada subida de nivel.",
    stackable: true
  },
  {
    id: "global_mult_boost",
    name: "Amplificador ×1.5",
    category: "synergy",
    rarity: "rare",
    icon: "📈",
    desc: "Multiplica permanentemente toda tu puntuación de la partida por ×1.5 (compuesto).",
    stackable: true
  },
  {
    id: "ghost_ball",
    name: "Bola Fantasma",
    category: "synergy",
    rarity: "rare",
    icon: "👻",
    desc: "Cada 9 rebotes invoca una mini-bola fantasma temporal (6.5s).",
    stackable: true
  },
  {
    id: "bottom_shield",
    name: "Escudo de Emergencia",
    category: "synergy",
    rarity: "rare",
    icon: "🔰",
    desc: "Barrera láser inferior que salva 1 caída por nivel (+1 carga por acumulación).",
    stackable: true
  },
  {
    id: "explosive_gold",
    name: "Oro Volátil",
    category: "synergy",
    rarity: "rare",
    icon: "💥",
    desc: "Los bumpers Dorados explotan al golpearlos activando bumpers cercanos.",
    stackable: false,
    requiresBumperType: "coin"
  },
  {
    id: "chain_x5",
    name: "Tormenta x5",
    category: "synergy",
    rarity: "rare",
    icon: "🌩️",
    desc: "Con multiplicador ≥ ×5, cada golpe dispara un rayo en cadena automático.",
    stackable: true,
    requiresBumpers: 2
  },
  {
    id: "turbo_slings",
    name: "Slingshots Voltio",
    category: "synergy",
    rarity: "rare",
    icon: "⚡",
    desc: "Tus Slingshots dan +3 combo, ×3 puntos y +18% de barra OVERDRIVE.",
    stackable: true,
    requiresSlingshots: true
  },

  // === EXPONENTIAL EPIC & MYTHIC MILLIONS-ENGINE CARDS ===
  {
    id: "compound_mult",
    name: "Multiplicador Compuesto",
    category: "synergy",
    rarity: "epic",
    icon: "♾️",
    desc: "Cada golpe a un Bumper Multiplicador MULTIPLICA tu multiplicador actual por ×1.18.",
    stackable: true,
    requiresBumperType: "multiplier"
  },
  {
    id: "critical_resonance",
    name: "Resonancia Crítica",
    category: "synergy",
    rarity: "epic",
    icon: "💎",
    desc: "25% de probabilidad de Crítico ×4 en cada golpe (+×3 por acumulación) y onda expansiva.",
    stackable: true
  },
  {
    id: "chain_amp",
    name: "Cascada Eléctrica",
    category: "synergy",
    rarity: "epic",
    icon: "🔋",
    desc: "Todo daño por rayos, ondas o explosiones multiplica sus puntos por ×2.2.",
    stackable: true,
    requiresBumpers: 2
  },
  {
    id: "double_launch",
    name: "Doble Lanzamiento",
    category: "synergy",
    rarity: "epic",
    icon: "✨",
    desc: "Cada nueva bola que lances dispara 2 bolas simultáneas en abanico.",
    stackable: false
  },
  {
    id: "antimatter_core",
    name: "Reactor Antimateria",
    category: "synergy",
    rarity: "mythic",
    icon: "⚛️",
    desc: "Cada golpe a un bumper incrementa permanentemente un +4% compuesto el valor de TODOS los bumpers.",
    stackable: true,
    requiresBumpers: 2,
    minLevel: 3
  },
  {
    id: "combo_singularity",
    name: "Singularidad Cuántica",
    category: "synergy",
    rarity: "mythic",
    icon: "🌌",
    desc: "Cada 10 de combo MULTIPLICA tu multiplicador activo por ×1.5 (escala a millones).",
    stackable: true,
    minLevel: 3
  },
  {
    id: "overdrive_loop",
    name: "Bucle Hiper-Overdrive",
    category: "synergy",
    rarity: "mythic",
    icon: "🌠",
    desc: "Cada vez que activas OVERDRIVE, tu multiplicador permanente de partida se DUPLICA (×2).",
    stackable: true,
    minLevel: 3
  },
  {
    id: "cadet_supernova",
    name: "Supernova del Cadete",
    category: "synergy",
    rarity: "mythic",
    icon: "☄️",
    desc: "Cada 12 golpes desata una descarga orbital que activa TODOS los bumpers del tablero con ×4 puntos.",
    stackable: true,
    requiresBumpers: 3,
    minLevel: 4
  }
];

export const RARITY_META = {
  common: { label: "COMÚN", color: "#38bdf8", border: "rgba(56, 189, 248, 0.55)" },
  rare: { label: "RARA", color: "#c084fc", border: "rgba(192, 132, 252, 0.65)" },
  epic: { label: "ÉPICA", color: "#fbbf24", border: "rgba(251, 191, 36, 0.8)" },
  mythic: { label: "MÍTICA", color: "#f43f5e", border: "rgba(244, 63, 94, 0.92)" }
};

// Exponential Permanent Meta-Progression Shop Upgrades (bridges 100 pts -> Millions!)
export const SHOP_STAT_UPGRADES = [
  {
    id: "scoreMult",
    name: "Potencia Base",
    icon: "📈",
    desc: "Multiplica ×1.38 exponencialmente tu puntuación base por nivel (hasta ×125).",
    maxLevel: 15,
    baseCost: 25,
    costMult: 1.62,
    effectText: (lv) => `×${Math.pow(1.38, lv).toFixed(lv >= 6 ? 1 : 2)} base`
  },
  {
    id: "multGrowth",
    name: "Motor Multiplicador",
    icon: "✖️",
    desc: "+30% de potencia a todas las subidas de multiplicador (combo y bumpers).",
    maxLevel: 12,
    baseCost: 35,
    costMult: 1.68,
    effectText: (lv) => `+${lv * 30}% escala`
  },
  {
    id: "overdriveAmp",
    name: "Núcleo Overdrive",
    icon: "🔥",
    desc: "Aumenta el multiplicador de OVERDRIVE en +1x por nivel (de ×2 hasta ×10).",
    maxLevel: 8,
    baseCost: 50,
    costMult: 1.85,
    effectText: (lv) => `Overdrive ×${2 + lv}`
  },
  {
    id: "coinMult",
    name: "Cosecha de Créditos",
    icon: "🪙",
    desc: "Multiplica ×1.32 tus monedas ganadas al final de partida y en bumpers dorados.",
    maxLevel: 10,
    baseCost: 40,
    costMult: 1.72,
    effectText: (lv) => `×${Math.pow(1.32, lv).toFixed(2)} créditos`
  },
  {
    id: "flipperPower",
    name: "Palas Hiper-Impulso",
    icon: "⚡",
    desc: "+7% tamaño/fuerza en flippers y +1 punto base extra en cada toque de pala.",
    maxLevel: 6,
    baseCost: 45,
    costMult: 1.75,
    effectText: (lv) => `+${lv} pt pala · +${lv * 7}%`
  },
  {
    id: "extraBalls",
    name: "Bolas por Nivel",
    icon: "🎱",
    desc: "+1 bola máxima al comenzar y al recargar en cada nivel (base: 3).",
    maxLevel: 3,
    baseCost: 110,
    costMult: 2.35,
    effectText: (lv) => `${3 + lv} bolas / nivel`
  },
  {
    id: "aimBounces",
    name: "Mira Orbital",
    icon: "🎯",
    desc: "Añade rebotes adicionales y alcance a la trayectoria predictiva 3D.",
    maxLevel: 4,
    baseCost: 40,
    costMult: 1.8,
    effectText: (lv) => `${1 + lv} rebotes`
  },
  {
    id: "draftLuck",
    name: "Suerte Cuántica",
    icon: "🍀",
    desc: "Aumenta la probabilidad de cartas Raras, Épicas y MÍTICAS al subir de nivel.",
    maxLevel: 6,
    baseCost: 60,
    costMult: 1.85,
    effectText: (lv) => `+${lv * 14}% rareza`
  }
];

export const SHOP_TECH_UNLOCKS = [
  {
    id: "unlockPrism",
    bouncerType: "prism",
    name: "Bumper Prisma",
    icon: "🔮",
    cost: 75,
    desc: "Desbloquea Prisma desde el Draft de Nivel 1 y otorga +35% pts a sus golpes."
  },
  {
    id: "unlockTesla",
    bouncerType: "tesla",
    name: "Bobina Tesla",
    icon: "⚡",
    cost: 105,
    desc: "Desbloquea Tesla desde el Draft de Nivel 1 y otorga +35% pts a sus rayos."
  },
  {
    id: "unlockBomb",
    bouncerType: "bomb",
    name: "Bomba de Sobrecarga",
    icon: "💣",
    cost: 135,
    desc: "Desbloquea Bomba desde el Draft de Nivel 1 y otorga +35% daño explosivo."
  },
  {
    id: "unlockPortals",
    bouncerType: "portal",
    name: "Agujeros de Gusano",
    icon: "🌀",
    cost: 170,
    desc: "Desbloquea Portales desde el Draft de Nivel 1 y duplica el bonus al teletransportar."
  }
];

export function getUpgradeCost(upg, currentLevel) {
  return Math.round(upg.baseCost * Math.pow(upg.costMult, currentLevel));
}
