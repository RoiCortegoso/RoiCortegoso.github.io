// NOVA PINBALL — Core Configuration, Balls, Bouncers, Build-Your-Board Upgrades & Constants

export const SAVE_KEY = "nova_pinball_save_v1";
export const SAVE_SCHEMA_VERSION = 1;

// Logical Playfield Coordinates (aspect ratio ~500x820, scales cleanly to mobile & desktop)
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
  leftRestAngle: 0.42,      // radians below horizontal (pointing down-right)
  leftActiveAngle: -0.56,   // radians above horizontal (pointing up-right)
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

// Static side guide walls & rails around lower funnel
export const TABLE_WALLS = [
  { x1: 22, y1: 598, x2: 142, y2: 730, type: "guide" },
  { x1: 478, y1: 598, x2: 358, y2: 730, type: "guide" },
  { x1: 22, y1: 250, x2: 22, y2: 598, type: "wall" },
  { x1: 478, y1: 250, x2: 478, y2: 598, type: "wall" }
];

// Triangular neon slingshots (installed dynamically via Roguelite Draft!)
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

export const BALL_TYPES = [
  {
    id: "chrome",
    name: "Cromo",
    subtitle: "Equilibrada",
    cost: 0,
    colorPrimary: "#e2e8f0",
    colorSecondary: "#56b4d3",
    colorCore: "#ffffff",
    trailColor: "#56b4d3",
    mass: 1.0,
    gravityScale: 1.0,
    restitution: 0.96,
    scoreMult: 1.0,
    extraAimBounce: 1,
    description: "Esfera de titanio cromado. Control preciso, rebote limpio y +1 rebote extra en la línea predictiva.",
    stats: { control: 90, peso: 55, rebote: 72, poder: 60 }
  },
  {
    id: "tungsten",
    name: "Tungsteno",
    subtitle: "Pesada · Onda de choque",
    cost: 150,
    colorPrimary: "#64748b",
    colorSecondary: "#f59e0b",
    colorCore: "#fef08a",
    trailColor: "#f59e0b",
    mass: 1.48,
    gravityScale: 1.24,
    restitution: 0.89,
    scoreMult: 1.35,
    shockwaveRadius: 110,
    shockwaveSpeedThreshold: 470,
    description: "Núcleo hiperdenso. +35% puntos por impacto y genera ondas de choque sísmicas al golpear a alta velocidad.",
    stats: { control: 65, peso: 100, rebote: 62, poder: 92 }
  },
  {
    id: "plasma",
    name: "Plasma",
    subtitle: "Divisora · Clones",
    cost: 300,
    colorPrimary: "#c084fc",
    colorSecondary: "#38bdf8",
    colorCore: "#f5d0fe",
    trailColor: "#c084fc",
    mass: 0.92,
    gravityScale: 0.95,
    restitution: 0.98,
    scoreMult: 1.0,
    splitEvery: 7,
    cloneDuration: 9.5,
    description: "Cada 7 rebotes se divide soltando una mini-bola clon de plasma que también puntúa y activa bouncers.",
    stats: { control: 80, peso: 48, rebote: 78, poder: 85 }
  },
  {
    id: "volt",
    name: "Voltio",
    subtitle: "Eléctrica · Arcos",
    cost: 500,
    colorPrimary: "#38bdf8",
    colorSecondary: "#818cf8",
    colorCore: "#e0f2fe",
    trailColor: "#38bdf8",
    mass: 0.96,
    gravityScale: 0.98,
    restitution: 0.98,
    scoreMult: 1.05,
    arcRange: 175,
    arcTargets: 2,
    description: "Al impactar cualquier bouncer dispara arcos eléctricos que golpean automáticamente a 1–2 bouncers cercanos.",
    stats: { control: 82, peso: 52, rebote: 76, poder: 90 }
  },
  {
    id: "hyper",
    name: "Hiper-Goma",
    subtitle: "Cinética · Aceleración",
    cost: 750,
    colorPrimary: "#4ade80",
    colorSecondary: "#f43f5e",
    colorCore: "#dcfce7",
    trailColor: "#4ade80",
    mass: 0.88,
    gravityScale: 0.93,
    restitution: 1.11,
    scoreMult: 1.0,
    speedGainPerHit: 1.045,
    multGainPerHit: 0.14,
    description: "Restitución extrema. Cada rebote consecutivo acelera la bola y añade +0.14x al multiplicador activo.",
    stats: { control: 68, peso: 42, rebote: 100, poder: 88 }
  },
  {
    id: "nova",
    name: "Nova",
    subtitle: "Explosiva · Supernova",
    cost: 1100,
    colorPrimary: "#fb923c",
    colorSecondary: "#ef4444",
    colorCore: "#fff7ed",
    trailColor: "#fb923c",
    mass: 1.12,
    gravityScale: 1.04,
    restitution: 0.99,
    scoreMult: 1.15,
    chargePerHit: 11,
    detonateRadius: 190,
    description: "Acumula carga térmica con cada golpe. Al 100% detona una Supernova que activa todo a su alrededor con x2.5 puntos.",
    stats: { control: 76, peso: 72, rebote: 80, poder: 100 }
  }
];

export const BALL_MAP = Object.fromEntries(BALL_TYPES.map((b) => [b.id, b]));

// Balanced scoring curve starting from +1 flipper point -> scaling wildly as you build your board!
export const BOUNCER_TYPES = {
  standard: {
    id: "standard",
    name: "Estándar",
    baseScore: 8,
    restitution: 1.08,
    minKick: 380,
    color: "#38bdf8",
    glow: "#0284c7",
    rim: "#bae6fd",
    radius: 22
  },
  turbo: {
    id: "turbo",
    name: "Turbo",
    baseScore: 15,
    restitution: 1.38,
    minKick: 680,
    comboBonus: 2,
    color: "#f43f5e",
    glow: "#be123c",
    rim: "#fecdd3",
    radius: 22
  },
  multiplier: {
    id: "multiplier",
    name: "Multiplicador",
    baseScore: 10,
    restitution: 1.08,
    minKick: 400,
    multAdd: 0.5,
    color: "#10b981",
    glow: "#047857",
    rim: "#a7f3d0",
    radius: 23
  },
  prism: {
    id: "prism",
    name: "Prisma",
    baseScore: 22,
    restitution: 1.1,
    minKick: 420,
    chargesNeeded: 3,
    color: "#c084fc",
    glow: "#7e22ce",
    rim: "#f3e8ff",
    radius: 24
  },
  tesla: {
    id: "tesla",
    name: "Tesla",
    baseScore: 20,
    restitution: 1.08,
    minKick: 410,
    chainRange: 185,
    chainCount: 3,
    color: "#818cf8",
    glow: "#4338ca",
    rim: "#e0e7ff",
    radius: 23
  },
  bomb: {
    id: "bomb",
    name: "Bomba",
    baseScore: 24,
    explosionScore: 120,
    explosionRadius: 180,
    restitution: 1.12,
    minKick: 440,
    chargesNeeded: 3,
    color: "#fb923c",
    glow: "#c2410c",
    rim: "#ffedd5",
    radius: 24
  },
  coin: {
    id: "coin",
    name: "Dorado",
    baseScore: 18,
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
    baseScore: 45,
    restitution: 1.15,
    minKick: 480,
    color: "#f43f5e",
    glow: "#9f1239",
    rim: "#ffe4e6",
    radius: 40
  }
};

// Build-Your-Own-Pinball Roguelite Draft Pool (Install Bumpers + Power Synergies!)
export const ROGUELITE_UPGRADES = [
  // === BOARD BUILDER / BUMPER INSTALLERS ===
  {
    id: "add_standard_pair",
    name: "Par Estándar",
    category: "bumper",
    rarity: "common",
    icon: "🔵",
    desc: "Instala 2 Bumpers Estándar (+8 pts base cada uno) en tu tablero al instante.",
    stackable: true,
    installs: ["standard", "standard"]
  },
  {
    id: "add_turbo",
    name: "Bumper Turbo",
    category: "bumper",
    rarity: "common",
    icon: "🚀",
    desc: "Instala 1 Bumper Turbo (+15 pts base, acelera la bola y suma +2 al combo).",
    stackable: true,
    installs: ["turbo"]
  },
  {
    id: "add_multiplier",
    name: "Bumper Multiplicador",
    category: "bumper",
    rarity: "common",
    icon: "✖️",
    desc: "Instala 1 Bumper Multiplicador (+10 pts base y suma +0.5x al multiplicador en cada golpe).",
    stackable: true,
    installs: ["multiplier"]
  },
  {
    id: "add_coin",
    name: "Bumper Dorado",
    category: "bumper",
    rarity: "common",
    icon: "🪙",
    desc: "Instala 1 Bumper Dorado (+18 pts base, suelta monedas y dispara Jackpot en combo ≥ 8).",
    stackable: true,
    installs: ["coin"]
  },
  {
    id: "install_slingshots",
    name: "Slingshots Laterales",
    category: "bumper",
    rarity: "common",
    icon: "🔺",
    desc: "Monta los 2 Slingshots triangulares encima de las palas (+12 pts y rebote elástico).",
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
    desc: "Instala 1 Bumper Tesla (+20 pts) que encadena rayos a hasta 3 bumpers cercanos.",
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
    desc: "Instala 1 Bumper Bomba: al 3.er golpe explota (+120 pts) activando todo alrededor.",
    stackable: true,
    installs: ["bomb"],
    techKey: "unlockBomb",
    minLevel: 2
  },
  {
    id: "install_portals",
    name: "Portales Cuánticos",
    category: "bumper",
    rarity: "rare",
    icon: "🌀",
    desc: "Instala un par de Portales emparejados en los laterales (+25 pts y conserva velocidad).",
    stackable: false,
    specialInstall: "portals",
    techKey: "unlockPortals",
    minLevel: 2
  },
  {
    id: "add_elite_trio",
    name: "Trío de Élite",
    category: "bumper",
    rarity: "epic",
    icon: "🌟",
    desc: "Instala de golpe 1 Bumper Turbo + 1 Multiplicador + 1 Dorado en tu mesa.",
    stackable: true,
    installs: ["turbo", "multiplier", "coin"],
    minLevel: 2
  },
  {
    id: "add_orbital_mult",
    name: "Satélite Multiplicador",
    category: "bumper",
    rarity: "epic",
    icon: "🛰️",
    desc: "Instala 1 Bumper Multiplicador orbitante en torno al centro (+35 pts y +0.5x).",
    stackable: true,
    specialInstall: "orbital",
    minLevel: 2
  },

  // === POWER & SYNERGY UPGRADES ===
  {
    id: "boost_flippers",
    name: "Palas Titán",
    category: "synergy",
    rarity: "common",
    icon: "🛡️",
    desc: "Las palas suman +4 pts base extra y ganan +18% tamaño y fuerza de golpeo.",
    stackable: true
  },
  {
    id: "overclock_bumpers",
    name: "Bumpers Sobrecargados",
    category: "synergy",
    rarity: "common",
    icon: "⚙️",
    desc: "Todos tus bumpers actuales y futuros otorgan +65% puntuación base.",
    stackable: true,
    requiresBumpers: 1
  },
  {
    id: "wall_combo",
    name: "Muros Conductores",
    category: "synergy",
    rarity: "common",
    icon: "⚡",
    desc: "Rebotar en paredes y techo suma +1 al combo y +6 pts base.",
    stackable: true
  },
  {
    id: "fast_overdrive",
    name: "Reactor Overdrive",
    category: "synergy",
    rarity: "common",
    icon: "🔥",
    desc: "OVERDRIVE x2 se carga un +45% más rápido y dura +3s extra.",
    stackable: true
  },
  {
    id: "extra_ball_run",
    name: "Cargador Extra",
    category: "synergy",
    rarity: "common",
    icon: "⚪",
    desc: "+1 bola máxima al recargar en cada subida de nivel (y +1 bola ahora mismo).",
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
    desc: "Barrera láser inferior que salva 1 caída por nivel (+1 carga si se acumula).",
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
    desc: "Con multiplicador ≥ x5, cada golpe dispara un rayo en cadena automático.",
    stackable: true,
    requiresBumpers: 2
  },
  {
    id: "turbo_slings",
    name: "Slingshots Voltio",
    category: "synergy",
    rarity: "rare",
    icon: "⚡",
    desc: "Tus Slingshots dan +3 combo, x3 puntos y +18% de barra OVERDRIVE.",
    stackable: true,
    requiresSlingshots: true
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
    id: "critical_resonance",
    name: "Resonancia Crítica",
    category: "synergy",
    rarity: "epic",
    icon: "💎",
    desc: "25% de probabilidad de Crítico en cada golpe: x3 puntos y onda de choque.",
    stackable: true
  },
  {
    id: "combo_singularity",
    name: "Singularidad de Combo",
    category: "synergy",
    rarity: "epic",
    icon: "🌌",
    desc: "Cada 12 de combo suma +1.5x al multiplicador y suelta monedas extra.",
    stackable: true
  }
];

export const RARITY_META = {
  common: { label: "COMÚN", color: "#38bdf8", border: "rgba(56, 189, 248, 0.55)" },
  rare: { label: "RARA", color: "#c084fc", border: "rgba(192, 132, 252, 0.65)" },
  epic: { label: "ÉPICA", color: "#fbbf24", border: "rgba(251, 191, 36, 0.78)" }
};

// Permanent Shop Stat Upgrades
export const SHOP_STAT_UPGRADES = [
  {
    id: "scoreMult",
    name: "Multiplicador Base",
    icon: "📈",
    desc: "+15% a toda la puntuación base por nivel.",
    maxLevel: 10,
    baseCost: 45,
    costMult: 1.55,
    effectText: (lv) => `+${lv * 15}% pts`
  },
  {
    id: "coinMult",
    name: "Ganancia de Monedas",
    icon: "🪙",
    desc: "+20% más monedas al terminar cada partida y en bouncers dorados.",
    maxLevel: 8,
    baseCost: 55,
    costMult: 1.6,
    effectText: (lv) => `+${lv * 20}% monedas`
  },
  {
    id: "extraBalls",
    name: "Bolas Iniciales",
    icon: "🎱",
    desc: "+1 bola máxima al empezar y al rellenar en cada nivel (base: 3).",
    maxLevel: 3,
    baseCost: 140,
    costMult: 2.25,
    effectText: (lv) => `${3 + lv} bolas / nivel`
  },
  {
    id: "aimBounces",
    name: "Mira Predictiva",
    icon: "🎯",
    desc: "Añade rebotes adicionales y alcance a la trayectoria punteada.",
    maxLevel: 4,
    baseCost: 50,
    costMult: 1.75,
    effectText: (lv) => `${1 + lv} rebotes`
  },
  {
    id: "flipperPower",
    name: "Flippers Reforzados",
    icon: "⚡",
    desc: "+7% longitud y +8% potencia de golpeo en los flippers.",
    maxLevel: 5,
    baseCost: 65,
    costMult: 1.65,
    effectText: (lv) => `+${lv * 7}% tamaño / +${lv * 8}% fuerza`
  },
  {
    id: "draftLuck",
    name: "Suerte en el Draft",
    icon: "🍀",
    desc: "Aumenta la probabilidad de cartas Raras y Épicas al subir de nivel.",
    maxLevel: 5,
    baseCost: 75,
    costMult: 1.7,
    effectText: (lv) => `+${lv * 12}% rareza`
  }
];

// Permanent Shop Table Tech Unlocks (makes advanced bumpers available from Level 1 draft with +25% bonus!)
export const SHOP_TECH_UNLOCKS = [
  {
    id: "unlockPrism",
    bouncerType: "prism",
    name: "Bumper Prisma",
    icon: "🔮",
    cost: 80,
    desc: "Desbloquea Prisma desde el Draft de Nivel 1 y otorga +25% pts a sus golpes."
  },
  {
    id: "unlockTesla",
    bouncerType: "tesla",
    name: "Bobina Tesla",
    icon: "⚡",
    cost: 110,
    desc: "Desbloquea Tesla desde el Draft de Nivel 1 y otorga +25% pts a sus rayos."
  },
  {
    id: "unlockBomb",
    bouncerType: "bomb",
    name: "Bomba de Sobrecarga",
    icon: "💣",
    cost: 140,
    desc: "Desbloquea Bomba desde el Draft de Nivel 1 y otorga +25% daño explosivo."
  },
  {
    id: "unlockPortals",
    bouncerType: "portal",
    name: "Portales Cuánticos",
    icon: "🌀",
    cost: 180,
    desc: "Desbloquea Portales desde el Draft de Nivel 1 y duplica el bonus al teletransportar."
  }
];

export function getUpgradeCost(upg, currentLevel) {
  return Math.round(upg.baseCost * Math.pow(upg.costMult, currentLevel));
}
