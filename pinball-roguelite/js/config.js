// NOVA PINBALL 3D — Core Configuration, Rebalanced Roguelite Progression (Hard 100 pts -> Millions via Meta-Progression)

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
  gravity: 880,
  ballRadius: 11.5,
  miniBallRadius: 7.5,
  maxSpeed: 1340,
  minLaunchSpeed: 540,
  maxLaunchSpeed: 1140,
  substeps: 8,
  maxBoardBouncers: 20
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

export const SCORE_MILESTONES = [
  { score: 100, label: "100 PTS · Cadete" },
  { score: 500, label: "500 PTS · Piloto" },
  { score: 2500, label: "2.5K · Capitán" },
  { score: 15000, label: "15K · Comandante" },
  { score: 100000, label: "100K · Almirante" },
  { score: 1000000, label: "1M · Leyenda Orbital" },
  { score: 10000000, label: "10M · Dios del Pinball" }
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
    cost: 140,
    colorPrimary: "#94a3b8",
    colorSecondary: "#f59e0b",
    colorCore: "#fef08a",
    trailColor: "#f59e0b",
    mass: 1.48,
    gravityScale: 1.22,
    restitution: 0.9,
    scoreMult: 1.6,
    shockwaveRadius: 112,
    shockwaveSpeedThreshold: 460,
    description: "Núcleo hiperdenso. +60% puntos base y desata ondas sísmicas en impactos fuertes activando bumpers cercanos.",
    stats: { control: 65, peso: 100, rebote: 62, poder: 92 }
  },
  {
    id: "plasma",
    name: "Plasma",
    subtitle: "Divisora · Clones",
    cost: 340,
    colorPrimary: "#c084fc",
    colorSecondary: "#38bdf8",
    colorCore: "#f5d0fe",
    trailColor: "#c084fc",
    mass: 0.92,
    gravityScale: 0.95,
    restitution: 0.98,
    scoreMult: 1.4,
    splitEvery: 7,
    cloneDuration: 9.0,
    description: "Cada 7 rebotes se divide soltando un clon de plasma que también puntúa, carga Overdrive y activa bumpers.",
    stats: { control: 80, peso: 48, rebote: 78, poder: 85 }
  },
  {
    id: "volt",
    name: "Voltio",
    subtitle: "Eléctrica · Arcos",
    cost: 680,
    colorPrimary: "#38bdf8",
    colorSecondary: "#818cf8",
    colorCore: "#e0f2fe",
    trailColor: "#38bdf8",
    mass: 0.96,
    gravityScale: 0.98,
    restitution: 0.98,
    scoreMult: 1.85,
    arcRange: 185,
    arcTargets: 2,
    description: "Al golpear cualquier bumper dispara arcos eléctricos automáticos a 1–2 bumpers cercanos encadenando combos.",
    stats: { control: 82, peso: 52, rebote: 76, poder: 90 }
  },
  {
    id: "hyper",
    name: "Hiper-Goma",
    subtitle: "Cinética · Multiplicadora",
    cost: 1250,
    colorPrimary: "#4ade80",
    colorSecondary: "#f43f5e",
    colorCore: "#dcfce7",
    trailColor: "#4ade80",
    mass: 0.88,
    gravityScale: 0.93,
    restitution: 1.11,
    scoreMult: 2.2,
    speedGainPerHit: 1.045,
    multGainPerHit: 0.14,
    description: "Restitución extrema. Cada rebote acelera la bola y suma +0.14x directo al multiplicador activo.",
    stats: { control: 68, peso: 42, rebote: 100, poder: 88 }
  },
  {
    id: "nova",
    name: "Nova",
    subtitle: "Explosiva · Supernova",
    cost: 2400,
    colorPrimary: "#fb923c",
    colorSecondary: "#ef4444",
    colorCore: "#fff7ed",
    trailColor: "#fb923c",
    mass: 1.12,
    gravityScale: 1.04,
    restitution: 0.99,
    scoreMult: 3.2,
    chargePerHit: 12,
    detonateRadius: 195,
    description: "Carga energía solar en cada rebote. Al 100% detona una Supernova que activa todo alrededor con ×3 puntos.",
    stats: { control: 76, peso: 72, rebote: 80, poder: 100 }
  }
];

export const BALL_MAP = Object.fromEntries(BALL_TYPES.map((b) => [b.id, b]));

// Grounded early-game base values: Run 1 truly struggles to break 100 pts!
// With shop meta-upgrades + Mythic Protocol + smart manual bumper traps -> MILLIONS!
export const BOUNCER_TYPES = {
  standard: {
    id: "standard",
    name: "Estándar",
    baseScore: 2,
    restitution: 1.07,
    minKick: 380,
    color: "#ef4444",
    glow: "#991b1b",
    rim: "#ffffff",
    radius: 22
  },
  turbo: {
    id: "turbo",
    name: "Turbo",
    baseScore: 4,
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
    multAdd: 0.15,
    color: "#10b981",
    glow: "#047857",
    rim: "#d1fae5",
    radius: 23
  },
  prism: {
    id: "prism",
    name: "Prisma",
    baseScore: 6,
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
    baseScore: 5,
    restitution: 1.08,
    minKick: 410,
    chainRange: 175,
    chainCount: 2,
    color: "#38bdf8",
    glow: "#1d4ed8",
    rim: "#e0f2fe",
    radius: 23
  },
  bomb: {
    id: "bomb",
    name: "Bomba",
    baseScore: 6,
    explosionScore: 24,
    explosionRadius: 170,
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
    baseScore: 4,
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
    baseScore: 12,
    restitution: 1.15,
    minKick: 480,
    color: "#e11d48",
    glow: "#881337",
    rim: "#ffe4e6",
    radius: 38
  }
};

// Build-Your-Own-Pinball Draft Pool (Manual Placement for Bumpers & Portals + Meta-Gated Mythics!)
export const ROGUELITE_UPGRADES = [
  // === BOARD BUILDER / MANUAL PLACEMENT INSTALLERS ===
  {
    id: "add_standard_pair",
    name: "Par de Bumpers",
    category: "bumper",
    rarity: "common",
    icon: "🎯",
    desc: "Coloca 2 Bumpers Space Cadet (+2 pts base cada uno) donde quieras en tu mesa.",
    stackable: true,
    installs: ["standard", "standard"]
  },
  {
    id: "add_turbo",
    name: "Bumper Turbo",
    category: "bumper",
    rarity: "common",
    icon: "🚀",
    desc: "Coloca 1 Bumper Turbo (+4 pts base, dispara veloz y suma +2 al combo).",
    stackable: true,
    installs: ["turbo"]
  },
  {
    id: "add_multiplier",
    name: "Bumper Multiplicador",
    category: "bumper",
    rarity: "common",
    icon: "✖️",
    desc: "Coloca 1 Bumper Multiplicador (+2 pts base y +0.15x al multiplicador en cada toque).",
    stackable: true,
    installs: ["multiplier"]
  },
  {
    id: "add_coin",
    name: "Bumper Dorado",
    category: "bumper",
    rarity: "common",
    icon: "🪙",
    desc: "Coloca 1 Bumper Dorado (+4 pts base, suelta créditos y Jackpot en combo ≥ 10).",
    stackable: true,
    installs: ["coin"]
  },
  {
    id: "install_slingshots",
    name: "Slingshots Eléctricos",
    category: "bumper",
    rarity: "common",
    icon: "🔺",
    desc: "Monta los 2 Slingshots triangulares Space Cadet encima de las palas (+3 pts).",
    stackable: false,
    specialInstall: "slingshots"
  },
  {
    id: "add_prism",
    name: "Bumper Prisma",
    category: "bumper",
    rarity: "rare",
    icon: "🔮",
    desc: "Coloca 1 Bumper Prisma: cada 3 golpes suelta 1–2 bolas extra en pleno vuelo.",
    stackable: true,
    installs: ["prism"],
    techKey: "unlockPrism",
    minLevel: 4
  },
  {
    id: "add_tesla",
    name: "Bobina Tesla",
    category: "bumper",
    rarity: "rare",
    icon: "⚡",
    desc: "Coloca 1 Bobina Tesla (+5 pts) que encadena rayos a bumpers en su radio (175px).",
    stackable: true,
    installs: ["tesla"],
    techKey: "unlockTesla",
    minLevel: 3
  },
  {
    id: "add_bomb",
    name: "Bomba de Sobrecarga",
    category: "bumper",
    rarity: "rare",
    icon: "💣",
    desc: "Coloca 1 Bomba donde quieras: al 3.er golpe explota (+24 pts) activando su radio.",
    stackable: true,
    installs: ["bomb"],
    techKey: "unlockBomb",
    minLevel: 3
  },
  {
    id: "install_portals",
    name: "Agujeros de Gusano",
    category: "bumper",
    rarity: "rare",
    icon: "🌀",
    desc: "Coloca 2 Portales emparejados en cualquier punto del tablero (+10 pts al cruzar).",
    stackable: false,
    specialInstall: "portals",
    techKey: "unlockPortals",
    minLevel: 4
  },
  {
    id: "add_elite_trio",
    name: "Trío Galáctico",
    category: "bumper",
    rarity: "epic",
    icon: "🌟",
    desc: "Coloca a mano 1 Bumper Turbo + 1 Multiplicador + 1 Dorado en tu tablero.",
    stackable: true,
    installs: ["turbo", "multiplier", "coin"],
    minLevel: 5
  },
  {
    id: "add_orbital_mult",
    name: "Satélite Multiplicador",
    category: "bumper",
    rarity: "epic",
    icon: "🛰️",
    desc: "Instala 1 Bumper Multiplicador orbitante alrededor del reactor (+10 pts y +0.3x).",
    stackable: true,
    specialInstall: "orbital",
    minLevel: 5
  },

  // === SYNERGY & TACTICAL UPGRADES ===
  {
    id: "boost_flippers",
    name: "Palas Titán",
    category: "synergy",
    rarity: "common",
    icon: "🛡️",
    desc: "Las palas suman +2 pts base extra y ganan +14% tamaño y fuerza de golpeo.",
    stackable: true
  },
  {
    id: "overclock_bumpers",
    name: "Bumpers +45%",
    category: "synergy",
    rarity: "common",
    icon: "⚙️",
    desc: "Aumenta un +45% el valor base de todos tus bumpers actuales y futuros.",
    stackable: true,
    requiresBumpers: 1
  },
  {
    id: "wall_combo",
    name: "Muros Conductores",
    category: "synergy",
    rarity: "common",
    icon: "⚡",
    desc: "Rebotar en paredes y techo suma +1 al combo y +1 pt base.",
    stackable: true
  },
  {
    id: "fast_overdrive",
    name: "Reactor Overdrive",
    category: "synergy",
    rarity: "common",
    icon: "🔥",
    desc: "OVERDRIVE se carga un +40% más rápido y dura +2.5s extra.",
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
    name: "Amplificador ×1.35",
    category: "synergy",
    rarity: "rare",
    icon: "📈",
    desc: "Multiplica permanentemente toda tu puntuación de esta partida por ×1.35.",
    stackable: true,
    minLevel: 3
  },
  {
    id: "ghost_ball",
    name: "Bola Fantasma",
    category: "synergy",
    rarity: "rare",
    icon: "👻",
    desc: "Cada 10 rebotes invoca una mini-bola fantasma temporal (6s).",
    stackable: true,
    minLevel: 3
  },
  {
    id: "bottom_shield",
    name: "Escudo de Emergencia",
    category: "synergy",
    rarity: "rare",
    icon: "🔰",
    desc: "Barrera láser inferior que salva 1 caída por nivel (+1 carga por acumulación).",
    stackable: true,
    minLevel: 2
  },
  {
    id: "explosive_gold",
    name: "Oro Volátil",
    category: "synergy",
    rarity: "rare",
    icon: "💥",
    desc: "Los bumpers Dorados explotan al golpearlos activando bumpers cercanos.",
    stackable: false,
    requiresBumperType: "coin",
    minLevel: 3
  },
  {
    id: "chain_x5",
    name: "Tormenta ×5",
    category: "synergy",
    rarity: "rare",
    icon: "🌩️",
    desc: "Con multiplicador ≥ ×5, cada golpe directo dispara un rayo en cadena automático.",
    stackable: true,
    requiresBumpers: 2,
    minLevel: 4
  },
  {
    id: "turbo_slings",
    name: "Slingshots Voltio",
    category: "synergy",
    rarity: "rare",
    icon: "⚡",
    desc: "Tus Slingshots dan +2 combo, ×2.5 puntos y +15% de barra OVERDRIVE.",
    stackable: true,
    requiresSlingshots: true
  },

  // === LATE-GAME EPIC & MYTHIC MILLIONS ENGINE (Requires Protocolo Mítico or Deep Level!) ===
  {
    id: "compound_mult",
    name: "Multiplicador Compuesto",
    category: "synergy",
    rarity: "epic",
    icon: "♾️",
    desc: "Cada golpe a un Bumper Multiplicador MULTIPLICA tu multiplicador actual por ×1.14.",
    stackable: true,
    requiresBumperType: "multiplier",
    minLevel: 5
  },
  {
    id: "critical_resonance",
    name: "Resonancia Crítica",
    category: "synergy",
    rarity: "epic",
    icon: "💎",
    desc: "22% de probabilidad de Crítico ×3.5 en cada golpe (+×2.5 por acumulación) y onda expansiva.",
    stackable: true,
    minLevel: 4
  },
  {
    id: "chain_amp",
    name: "Cascada Eléctrica",
    category: "synergy",
    rarity: "epic",
    icon: "🔋",
    desc: "Todo daño por rayos, ondas o explosiones multiplica sus puntos por ×2.2.",
    stackable: true,
    requiresBumpers: 2,
    minLevel: 5
  },
  {
    id: "double_launch",
    name: "Doble Lanzamiento",
    category: "synergy",
    rarity: "epic",
    icon: "✨",
    desc: "Cada nueva bola que lances dispara 2 bolas simultáneas en abanico.",
    stackable: false,
    minLevel: 5
  },
  {
    id: "antimatter_core",
    name: "Reactor Antimateria",
    category: "synergy",
    rarity: "mythic",
    icon: "⚛️",
    desc: "Cada golpe DIRECTO a un bumper sube un +2.5% compuesto permanente el valor de TODOS los bumpers.",
    stackable: true,
    requiresBumpers: 2,
    minLevel: 7,
    requiresMythicProtocol: true
  },
  {
    id: "combo_singularity",
    name: "Singularidad Cuántica",
    category: "synergy",
    rarity: "mythic",
    icon: "🌌",
    desc: "Cada 12 de combo MULTIPLICA tu multiplicador activo por ×1.45 (escala a millones).",
    stackable: true,
    minLevel: 7,
    requiresMythicProtocol: true
  },
  {
    id: "overdrive_loop",
    name: "Bucle Hiper-Overdrive",
    category: "synergy",
    rarity: "mythic",
    icon: "🌠",
    desc: "Cada vez que activas OVERDRIVE, tu multiplicador permanente de partida sube ×1.8.",
    stackable: true,
    minLevel: 7,
    requiresMythicProtocol: true
  },
  {
    id: "cadet_supernova",
    name: "Supernova del Cadete",
    category: "synergy",
    rarity: "mythic",
    icon: "☄️",
    desc: "Cada 14 golpes desata una descarga orbital que activa TODOS los bumpers del tablero a ×3.5.",
    stackable: true,
    requiresBumpers: 3,
    minLevel: 8,
    requiresMythicProtocol: true
  }
];

export const RARITY_META = {
  common: { label: "COMÚN", color: "#38bdf8", border: "rgba(56, 189, 248, 0.55)" },
  rare: { label: "RARA", color: "#c084fc", border: "rgba(192, 132, 252, 0.65)" },
  epic: { label: "ÉPICA", color: "#fbbf24", border: "rgba(251, 191, 36, 0.8)" },
  mythic: { label: "MÍTICA", color: "#f43f5e", border: "rgba(244, 63, 94, 0.92)" }
};

// Permanent Meta-Progression Shop Upgrades — true multi-run power ramp from 100 pts -> Millions!
export const SHOP_STAT_UPGRADES = [
  {
    id: "scoreMult",
    name: "Potencia Base",
    icon: "📈",
    desc: "Multiplica ×1.42 exponencialmente tu puntuación base por nivel (hasta ×190).",
    maxLevel: 15,
    baseCost: 30,
    costMult: 1.65,
    effectText: (lv) => `×${Math.pow(1.42, lv).toFixed(lv >= 6 ? 1 : 2)} base`
  },
  {
    id: "multGrowth",
    name: "Motor Multiplicador",
    icon: "✖️",
    desc: "+35% de potencia a todas las subidas de multiplicador (combo y bumpers).",
    maxLevel: 12,
    baseCost: 40,
    costMult: 1.72,
    effectText: (lv) => `+${lv * 35}% escala`
  },
  {
    id: "overdriveAmp",
    name: "Núcleo Overdrive",
    icon: "🔥",
    desc: "Aumenta el multiplicador de OVERDRIVE en +1x por nivel (de ×2 hasta ×10).",
    maxLevel: 8,
    baseCost: 55,
    costMult: 1.88,
    effectText: (lv) => `Overdrive ×${2 + lv}`
  },
  {
    id: "coinMult",
    name: "Cosecha de Créditos",
    icon: "🪙",
    desc: "Multiplica ×1.34 tus monedas ganadas al final de partida y en bumpers dorados.",
    maxLevel: 10,
    baseCost: 45,
    costMult: 1.74,
    effectText: (lv) => `×${Math.pow(1.34, lv).toFixed(2)} créditos`
  },
  {
    id: "flipperPower",
    name: "Palas Hiper-Impulso",
    icon: "⚡",
    desc: "+7% tamaño/fuerza en flippers y +1 punto base extra en cada golpeo de pala.",
    maxLevel: 6,
    baseCost: 50,
    costMult: 1.78,
    effectText: (lv) => `+${lv} pt pala · +${lv * 7}%`
  },
  {
    id: "extraBalls",
    name: "Bolas por Nivel",
    icon: "🎱",
    desc: "+1 bola máxima al comenzar y al recargar en cada nivel (base: 3).",
    maxLevel: 3,
    baseCost: 130,
    costMult: 2.4,
    effectText: (lv) => `${3 + lv} bolas / nivel`
  },
  {
    id: "aimBounces",
    name: "Mira Orbital",
    icon: "🎯",
    desc: "Añade rebotes adicionales y alcance a la trayectoria predictiva 3D.",
    maxLevel: 4,
    baseCost: 45,
    costMult: 1.82,
    effectText: (lv) => `${1 + lv} rebotes`
  },
  {
    id: "draftLuck",
    name: "Suerte Cuántica",
    icon: "🍀",
    desc: "Aumenta la probabilidad de cartas Raras, Épicas y MÍTICAS al subir de nivel.",
    maxLevel: 6,
    baseCost: 65,
    costMult: 1.88,
    effectText: (lv) => `+${lv * 14}% rareza`
  }
];

export const SHOP_TECH_UNLOCKS = [
  {
    id: "unlockPrism",
    bouncerType: "prism",
    name: "Bumper Prisma",
    icon: "🔮",
    cost: 85,
    desc: "Desbloquea Prisma desde el Draft de Nivel 1 y otorga +35% pts a sus golpes."
  },
  {
    id: "unlockTesla",
    bouncerType: "tesla",
    name: "Bobina Tesla",
    icon: "⚡",
    cost: 115,
    desc: "Desbloquea Tesla desde el Draft de Nivel 1 y otorga +35% pts a sus rayos."
  },
  {
    id: "unlockBomb",
    bouncerType: "bomb",
    name: "Bomba de Sobrecarga",
    icon: "💣",
    cost: 150,
    desc: "Desbloquea Bomba desde el Draft de Nivel 1 y otorga +35% daño explosivo."
  },
  {
    id: "unlockPortals",
    bouncerType: "portal",
    name: "Agujeros de Gusano",
    icon: "🌀",
    cost: 190,
    desc: "Desbloquea Portales desde el Draft de Nivel 1 y duplica el bonus al teletransportar."
  },
  {
    id: "unlockMythic",
    bouncerType: "mythic",
    name: "Protocolo Mítico",
    icon: "⚛️",
    cost: 420,
    desc: "Desbloquea las 4 cartas MÍTICAS exponenciales en el Draft desde Nivel 4 (clave para llegar a MILLONES)."
  }
];

export function getUpgradeCost(upg, currentLevel) {
  return Math.round(upg.baseCost * Math.pow(upg.costMult, currentLevel));
}
