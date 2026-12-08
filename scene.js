import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";

const canvas = document.getElementById("aero-canvas");
const pitchEl = document.getElementById("tele-pitch");
const rollEl = document.getElementById("tele-roll");
const yawEl = document.getElementById("tele-yaw");

if (canvas) {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: "high-performance"
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x06090f, 0.042);

  const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 120);
  camera.position.set(0, 0.6, 10.5);

  // Lighting: cool orbital key + warm aerospace amber rim + crisp sky fill
  const ambient = new THREE.AmbientLight(0xcbd5e1, 0.55);
  scene.add(ambient);

  const keyLight = new THREE.DirectionalLight(0xe2f1ff, 2.2);
  keyLight.position.set(6, 8, 7);
  scene.add(keyLight);

  const amberRim = new THREE.PointLight(0xe8a848, 9, 24);
  amberRim.position.set(-5.5, -2.5, 4);
  scene.add(amberRim);

  const skyRim = new THREE.PointLight(0x56b4d3, 8, 24);
  skyRim.position.set(5, 3, -4);
  scene.add(skyRim);

  // Root assembly positioned right on desktop, centered subtly on mobile
  const root = new THREE.Group();
  scene.add(root);

  function updateRootLayout() {
    const w = window.innerWidth;
    if (w > 960) {
      root.position.set(2.85, 0.15, 0);
      root.scale.setScalar(1.0);
    } else if (w > 640) {
      root.position.set(1.4, 0.4, -0.8);
      root.scale.setScalar(0.84);
    } else {
      root.position.set(0, 1.35, -1.6);
      root.scale.setScalar(0.72);
    }
  }
  updateRootLayout();

  // Materials
  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x162032,
    metalness: 0.72,
    roughness: 0.28
  });
  const titaniumMat = new THREE.MeshStandardMaterial({
    color: 0xd8e1ec,
    metalness: 0.88,
    roughness: 0.2
  });
  const amberMat = new THREE.MeshStandardMaterial({
    color: 0xe8a848,
    metalness: 0.65,
    roughness: 0.25,
    emissive: 0x5c3405,
    emissiveIntensity: 0.45
  });
  const skyWireMat = new THREE.MeshBasicMaterial({
    color: 0x56b4d3,
    transparent: true,
    opacity: 0.34,
    wireframe: true
  });
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    metalness: 0.85,
    roughness: 0.25
  });

  // 1. Sleek 3D Autonomous Quad-UAS / Aerospace Core
  const craftGroup = new THREE.Group();
  root.add(craftGroup);

  // Central octagonal fuselage
  const coreGeo = new THREE.OctahedronGeometry(0.82, 1);
  coreGeo.scale(1.15, 0.42, 1.38);
  const coreMesh = new THREE.Mesh(coreGeo, carbonMat);
  craftGroup.add(coreMesh);

  // Subtle wireframe aerodynamic shell over core
  const shellGeo = new THREE.OctahedronGeometry(0.92, 1);
  shellGeo.scale(1.18, 0.48, 1.42);
  const shellMesh = new THREE.Mesh(shellGeo, skyWireMat);
  craftGroup.add(shellMesh);

  // Forward optical sensor / camera lens dome
  const noseGeo = new THREE.CylinderGeometry(0.18, 0.24, 0.32, 24);
  noseGeo.rotateX(Math.PI / 2);
  const noseMesh = new THREE.Mesh(noseGeo, titaniumMat);
  noseMesh.position.set(0, -0.02, 1.05);
  craftGroup.add(noseMesh);

  const lensGeo = new THREE.SphereGeometry(0.14, 20, 20);
  const lensMesh = new THREE.Mesh(lensGeo, amberMat);
  lensMesh.position.set(0, -0.02, 1.18);
  craftGroup.add(lensMesh);

  // 4 carbon arms + brushless motor bells + spinning 3D rotor discs
  const rotors = [];
  const armAngles = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];

  armAngles.forEach((angle, idx) => {
    const armLen = 1.95;
    const armGroup = new THREE.Group();
    armGroup.rotation.y = angle;

    const strutGeo = new THREE.BoxGeometry(0.11, 0.06, armLen);
    const strut = new THREE.Mesh(strutGeo, carbonMat);
    strut.position.set(0, 0, armLen * 0.5);
    armGroup.add(strut);

    // Motor bell at tip
    const motorGeo = new THREE.CylinderGeometry(0.17, 0.19, 0.24, 20);
    const motor = new THREE.Mesh(motorGeo, titaniumMat);
    motor.position.set(0, 0.08, armLen);
    armGroup.add(motor);

    // Accent ring on motor
    const collarGeo = new THREE.TorusGeometry(0.18, 0.022, 10, 24);
    collarGeo.rotateX(Math.PI / 2);
    const collar = new THREE.Mesh(collarGeo, idx < 2 ? amberMat : ringMat);
    collar.position.set(0, 0.16, armLen);
    armGroup.add(collar);

    // Spinning rotor assembly (2 blades + translucent prop-blur ring)
    const rotorPivot = new THREE.Group();
    rotorPivot.position.set(0, 0.23, armLen);

    const bladeGeo = new THREE.BoxGeometry(1.18, 0.014, 0.09);
    const blade = new THREE.Mesh(bladeGeo, titaniumMat);
    rotorPivot.add(blade);

    const propDiscGeo = new THREE.RingGeometry(0.16, 0.62, 32);
    propDiscGeo.rotateX(-Math.PI / 2);
    const propDiscMat = new THREE.MeshBasicMaterial({
      color: idx < 2 ? 0xe8a848 : 0x56b4d3,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide
    });
    const propDisc = new THREE.Mesh(propDiscGeo, propDiscMat);
    rotorPivot.add(propDisc);

    armGroup.add(rotorPivot);
    rotors.push({ pivot: rotorPivot, dir: idx % 2 === 0 ? 1 : -1 });

    craftGroup.add(armGroup);
  });

  // 2. Concentric 3D Orbital / Attitude Gyroscope Rings around the craft
  const outerRingGeo = new THREE.TorusGeometry(3.25, 0.022, 16, 120);
  const outerRing = new THREE.Mesh(outerRingGeo, ringMat);
  outerRing.rotation.x = Math.PI * 0.36;
  root.add(outerRing);

  const midRingGeo = new THREE.TorusGeometry(2.75, 0.016, 16, 100);
  const midRing = new THREE.Mesh(midRingGeo, amberMat);
  midRing.rotation.x = Math.PI * 0.56;
  midRing.rotation.y = Math.PI * 0.2;
  root.add(midRing);

  // Orbiting telemetry beacon nodes on the outer ring
  const beaconGeo = new THREE.SphereGeometry(0.085, 16, 16);
  const beaconA = new THREE.Mesh(beaconGeo, amberMat);
  beaconA.position.set(3.25, 0, 0);
  outerRing.add(beaconA);

  const beaconB = new THREE.Mesh(
    new THREE.SphereGeometry(0.07, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0x56b4d3 })
  );
  beaconB.position.set(-2.75, 0, 0);
  midRing.add(beaconB);

  // 3. Subtle 3D Starfield / High-altitude telemetry particles
  const starCount = 460;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    starPositions[i * 3] = (Math.random() - 0.5) * 34;
    starPositions[i * 3 + 1] = (Math.random() - 0.5) * 24;
    starPositions[i * 3 + 2] = (Math.random() - 0.5) * 22 - 4;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xcbd5e1,
    size: 0.045,
    transparent: true,
    opacity: 0.55
  });
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

  // Pointer & Scroll interaction state
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  let scrollProgress = 0;

  window.addEventListener("pointermove", (e) => {
    pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });

  window.addEventListener("scroll", () => {
    const maxScroll = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
    scrollProgress = Math.min(Math.max(window.scrollY / maxScroll, 0), 1);
  }, { passive: true });

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    updateRootLayout();
  });

  const clock = new THREE.Clock();
  let lastHudUpdate = 0;

  function animate() {
    requestAnimationFrame(animate);
    const t = clock.getElapsedTime();
    const speed = reducedMotion ? 0.15 : 1;

    // Smooth pointer damping
    pointer.x += (pointer.tx - pointer.x) * 0.05;
    pointer.y += (pointer.ty - pointer.y) * 0.05;

    // Craft hover + attitude banking
    craftGroup.position.y = Math.sin(t * 1.3 * speed) * 0.18;
    const targetPitch = 0.24 + pointer.y * 0.28 + scrollProgress * 0.35;
    const targetRoll = -pointer.x * 0.32 + Math.sin(t * 0.8 * speed) * 0.06;
    const targetYaw = t * 0.22 * speed + pointer.x * 0.45 + scrollProgress * 1.4;

    craftGroup.rotation.x += (targetPitch - craftGroup.rotation.x) * 0.08;
    craftGroup.rotation.z += (targetRoll - craftGroup.rotation.z) * 0.08;
    craftGroup.rotation.y = targetYaw;

    // Spin rotors
    for (const r of rotors) {
      r.pivot.rotation.y += 0.36 * r.dir * speed;
    }

    // Gyroscope rings orbital precession
    outerRing.rotation.z = t * 0.16 * speed;
    outerRing.rotation.y = pointer.x * 0.25 + scrollProgress * 0.8;
    midRing.rotation.z = -t * 0.24 * speed;
    midRing.rotation.x = Math.PI * 0.56 + pointer.y * 0.2;

    // Subtle star drift
    stars.rotation.y = t * 0.015 * speed + pointer.x * 0.04;
    stars.rotation.x = scrollProgress * 0.18;

    // Update live telemetry HUD ~12fps
    if (t - lastHudUpdate > 0.08) {
      lastHudUpdate = t;
      const deg = (rad) => `${((rad * 180) / Math.PI).toFixed(1)}°`;
      if (pitchEl) pitchEl.textContent = deg(craftGroup.rotation.x);
      if (rollEl) rollEl.textContent = deg(craftGroup.rotation.z);
      if (yawEl) yawEl.textContent = `${((((craftGroup.rotation.y * 180) / Math.PI) % 360) + 360) % 360 | 0}°`;
    }

    renderer.render(scene, camera);
  }

  animate();
}
