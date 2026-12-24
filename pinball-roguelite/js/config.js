// NOVA PINBALL — Core Configuration, Balls, Bouncers, Upgrades & Constants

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
  substeps: 8
};

// Static side guide walls & slingshots around lower funnel
export const TABLE_WALLS = [
  // Left lower funnel rail guiding smoothly onto left flipper
  { x1: 22, y1: 598, x2: 142, y2: 730, type: "guide" },
  // Right lower funnel rail guiding smoothly onto right flipper
  { x1: 478, y1: 598, x2: 358, y2: 730, type: "guide" },
  // Left vertical rail from arch tangent
  { x1: 22, y1: 250, x2: 22, y2: 598, type: "wall" },
  // Right vertical rail from arch tangent
  { x1: 478, y1: 250, x2: 478, y2: 598, type: "wall" }
];

// Triangular neon slingshots above the lower guide rails
export const SLINGSHOTS = [
  {
    id: "sling-left",
    side: "left",
    points: [
      { x: 54, y: 556 },
      { x: 116, y: 656 },
      { x: 54, y: 626 }
    ],
    // Active bouncy face is points[0] -> points[1]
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
    shockwaveRadius: 105,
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
    arcRange: 165,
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
    detonateRadius: 185,
    description: "Acumula carga térmica con cada golpe. Al 100% detona una Supernova que activa todo a su alrededor con x2.5 puntos.",
    stats: { control: 76, peso: 72, rebote: 80, poder: 100 }
  }
];

export const BALL_MAP = Object.fromEntries(BALL_TYPES.map((b) => [b.id, b]));

export const BOUNCER_TYPES = {
  standard: {
    id: "standard",
    name: "Estándar",
    baseScore: 100,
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
    baseScore: 150,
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
    baseScore: 120,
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
    baseScore: 200,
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
    baseScore: 160,
    restitution: 1.08,
    minKick: 410,
    chainRange: 175,
    chainCount: 3,
    color: "#818cf8",
    glow: "#4338ca",
    rim: "#e0e7ff",
    radius: 23
  },
  bomb: {
    id: "bomb",
    name: "Bomba",
    baseScore: 180,
    explosionScore: 650,
    explosionRadius: 175,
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
    baseScore: 220,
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
    baseScore: 320,
    restitution: 1.15,
    minKick: 480,
    color: "#f43f5e",
    glow: "#9f1239",
    rim: "#ffe4e6",
    radius: 44
  }
};

// Roguelite in-run upgrades drafted between levels
export const ROGUELITE_UPGRADES = [
  {
    id: "ghost_ball",
    name: "Bola Fantasma",
    rarity: "common",
    icon: "👻",
    desc: "Cada 10 rebotes invoca una mini-bola fantasma temporal (6.5s).",
    stackable: true
  },
  {
    id: "wall_combo",
    name: "Muros Conductores",
    rarity: "common",
    icon: "⚡",
    desc: "Los rebotes en paredes suman +1 al combo y +50 pts base.",
    stackable: true
  },
  {
    id: "big_flippers",
    name: "Flippers Titán",
    rarity: "common",
    icon: "🛡️",
    desc: "+22% tamaño y potencia de impacto en ambos flippers.",
    stackable: true
  },
  {
    id: "fast_overdrive",
    name: "Reactor Overdrive",
    rarity: "common",
    icon: "🔥",
    desc: "OVERDRIVE se carga un +45% más rápido y dura +3s extra.",
    stackable: true
  },
  {
    id: "extra_ball_run",
    name: "Cargador Extra",
    rarity: "common",
    icon: "⚪",
    desc: "+1 bola extra al empezar todos los niveles restantes de la partida.",
    stackable: true
  },
  {
    id: "magnet_mult",
    name: "Imán Cuántico",
    rarity: "common",
    icon: "🧲",
    desc: "Atracción gravitatoria sutil hacia bouncers Multiplicador y Dorados.",
    stackable: true
  },
  {
    id: "bottom_shield",
    name: "Escudo de Emergencia",
    rarity: "rare",
    icon: "🔰",
    desc: "Láser inferior que salva 1 caída de bola por nivel (+1 carga si se acumula).",
    stackable: true
  },
  {
    id: "explosive_gold",
    name: "Oro Volátil",
    rarity: "rare",
    icon: "💥",
    desc: "Los bouncers Dorados explotan al golpearlos activando todo en 145px.",
    stackable: false
  },
  {
    id: "chain_x5",
    name: "Tormenta x5",
    rarity: "rare",
    icon: "🌩️",
    desc: "Con multiplicador ≥ x5, cada impacto dispara un rayo en cadena automático.",
    stackable: true
  },
  {
    id: "turbo_slings",
    name: "Slingshots Sobrecargados",
    rarity: "rare",
    icon: "🔺",
    desc: "Los slingshots otorgan +3 combo, x3 puntos y +18% de barra OVERDRIVE.",
    stackable: true
  },
  {
    id: "portal_echo",
    name: "Eco Dimensional",
    rarity: "rare",
    icon: "🌀",
    desc: "Activar un Portal o Prisma duplica todos los puntos durante 5s.",
    stackable: true
  },
  {
    id: "seismic_nudge",
    name: "Nudge Sísmico",
    rarity: "rare",
    icon: "📳",
    desc: "Nudge recarga 45% más rápido y lanza una onda que activa bouncers cercanos.",
    stackable: true
  },
  {
    id: "double_launch",
    name: "Doble Lanzamiento",
    rarity: "epic",
    icon: "✨",
    desc: "Cada tiro lanza 2 bolas simultáneas en abanico (la secundaria es clon completo).",
    stackable: false
  },
  {
    id: "critical_resonance",
    name: "Resonancia Crítica",
    rarity: "epic",
    icon: "💎",
    desc: "25% de probabilidad de Crítico en cada golpe: x3 puntos y onda de choque.",
    stackable: true
  },
  {
    id: "fast_charge_tech",
    name: "Sobrecarga Rápida",
    rarity: "epic",
    icon: "☢️",
    desc: "Bouncers Bomba y Prisma solo requieren 2 golpes y dan +60% puntuación.",
    stackable: false
  },
  {
    id: "combo_singularity",
    name: "Singularidad de Combo",
    rarity: "epic",
    icon: "🌌",
    desc: "Cada 15 de combo otorga +1.5x de multiplicador y suelta una lluvia de monedas.",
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
    desc: "+1 bola extra al comenzar cada nivel (base: 3).",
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

// Permanent Shop Table Tech Unlocks (adds advanced bouncers into rotation from Level 1!)
export const SHOP_TECH_UNLOCKS = [
  {
    id: "unlockPrism",
    bouncerType: "prism",
    name: "Bouncer Prisma",
    icon: "🔮",
    cost: 80,
    desc: "Añade bouncers Prisma (Multibola) a la rotación desde el Nivel 1."
  },
  {
    id: "unlockTesla",
    bouncerType: "tesla",
    name: "Bobina Tesla",
    icon: "⚡",
    cost: 110,
    desc: "Añade bouncers Tesla que encadenan rayos eléctricos a bouncers cercanos."
  },
  {
    id: "unlockBomb",
    bouncerType: "bomb",
    name: "Bomba de Sobrecarga",
    icon: "💣",
    cost: 140,
    desc: "Añade bouncers Bomba que se cargan en 3 golpes y detonan en área."
  },
  {
    id: "unlockPortals",
    bouncerType: "portal",
    name: "Portales Cuánticos",
    icon: "🌀",
    cost: 180,
    desc: "Desbloquea portales emparejados que teletransportan la bola conservando velocidad."
  }
];

export function getUpgradeCost(upg, currentLevel) {
  return Math.round(upg.baseCost * Math.pow(upg.costMult, currentLevel));
}
