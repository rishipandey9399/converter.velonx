import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const PC_MODEL_URL =
  'https://cdn.jsdelivr.net/gh/MahumSamar/crt-dive-studio-model@v1/pc.glb';

type ScreenMode = 'load' | 'logo' | 'coin';

interface KeyframeState {
  p: number;
  rotY: number;
  rotX: number;
  y: number;
  scale: number;
}

const KEYFRAMES: readonly KeyframeState[] = [
  { p: 0, rotY: -0.78, rotX: 0.16, y: 0, scale: 0.94 },
  { p: 1, rotY: -0.55, rotX: 0.2, y: 0, scale: 1.0 },
  { p: 2, rotY: 0.38, rotX: 0.12, y: 0, scale: 1.0 },
  { p: 3, rotY: -0.22, rotX: 0.42, y: -0.02, scale: 1.0 },
  { p: 4.6, rotY: -1.05, rotX: 0.18, y: 0.2, scale: 0.96 },
];

// 14x13 pixel-art gold emblem ("C" mark inside a coin/donut silhouette)
const PIXEL_EMBLEM = [
  '....RRRRRR....',
  '...RFFFFFFR...',
  '..RFHHHHHHFR..',
  '.RFHFGGGGFHFR.',
  '.RFHG....GHFR.',
  'RFHG..FF..GHFR',
  'RFHG.F..F.GHFR',
  'RFHG..FF..GHFR',
  '.RFHG....GHFR.',
  '.RFHFGGGGFHFR.',
  '..RFHHHHHHFR..',
  '...RFFFFFFR...',
  '....RRRRRR....',
];

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

function sampleKeyframes(p: number): Omit<KeyframeState, 'p'> {
  if (p <= KEYFRAMES[0].p) {
    return KEYFRAMES[0];
  }
  const last = KEYFRAMES[KEYFRAMES.length - 1];
  if (p >= last.p) {
    return last;
  }
  for (let i = 0; i < KEYFRAMES.length - 1; i++) {
    const a = KEYFRAMES[i];
    const b = KEYFRAMES[i + 1];
    if (p >= a.p && p <= b.p) {
      const s = smoothstep((p - a.p) / (b.p - a.p));
      return {
        rotY: a.rotY + (b.rotY - a.rotY) * s,
        rotX: a.rotX + (b.rotX - a.rotX) * s,
        y: a.y + (b.y - a.y) * s,
        scale: a.scale + (b.scale - a.scale) * s,
      };
    }
  }
  return last;
}

export interface RetroPcSceneController {
  setScrollProgress: (p: number) => void;
  setMotionPaused: (paused: boolean) => void;
  resize: () => void;
  dispose: () => void;
}

export interface RetroPcSceneOptions {
  reducedMotion: boolean;
  observeTarget?: HTMLElement | null;
}

export function createRetroPcScene(
  container: HTMLElement,
  options: RetroPcSceneOptions,
): RetroPcSceneController {
  let disposed = false;
  let inView = true;
  let motionPaused = false;
  let targetP = 0;

  // Scene & Renderer
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 100);
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  container.appendChild(renderer.domElement);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envTarget = pmrem.fromScene(roomEnv, 0.04);
  scene.environment = envTarget.texture;
  scene.environmentIntensity = 0.55;
  roomEnv.dispose();

  // Lights (matching PHOSPHOR spec)
  const keyLight = new THREE.DirectionalLight(0xffe1c4, 2.4);
  keyLight.position.set(-1.6, 2.4, 2.2);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xff8a3d, 2.2);
  rimLight.position.set(2.2, 1.2, -1.8);
  scene.add(rimLight);

  const fillLight = new THREE.DirectionalLight(0xff9d5c, 0.6);
  fillLight.position.set(1.5, -0.4, 2);
  scene.add(fillLight);

  const ambientLight = new THREE.AmbientLight(0x6b3a20, 0.6);
  scene.add(ambientLight);

  // PC Hierarchy: pc (YXZ rotation) -> raw (offset so model is centered)
  const pcGroup = new THREE.Group();
  pcGroup.rotation.order = 'YXZ';
  scene.add(pcGroup);

  const rawGroup = new THREE.Group();
  rawGroup.position.set(0.004, -0.2985, -0.045);
  pcGroup.add(rawGroup);

  // Live curved CRT screen
  const screenCanvas = document.createElement('canvas');
  screenCanvas.width = 640;
  screenCanvas.height = 400;
  const screenCtx = screenCanvas.getContext('2d')!;
  const screenTexture = new THREE.CanvasTexture(screenCanvas);
  screenTexture.colorSpace = THREE.SRGBColorSpace;
  screenTexture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());

  const screenGeo = new THREE.PlaneGeometry(0.43, 0.252, 24, 16);
  const v0 = -0.01;
  const posAttr = screenGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const u = posAttr.getX(i);
    const v = posAttr.getY(i);
    const zCurve = 0.0958 - 0.66 * u * u - 0.87 * (v + v0 + 0.028) ** 2 + 0.0035;
    posAttr.setY(i, v + v0);
    posAttr.setZ(i, zCurve);
  }
  posAttr.needsUpdate = true;
  screenGeo.computeVertexNormals();

  const screenMat = new THREE.MeshBasicMaterial({
    map: screenTexture,
    transparent: true,
    toneMapped: false,
  });
  const screenMesh = new THREE.Mesh(screenGeo, screenMat);
  // Placed slightly ahead of the bezel recess in raw space, tilted -0.199 rad around X
  const screenPivot = new THREE.Group();
  screenPivot.position.set(0, 0.39, 0.145);
  screenPivot.rotation.x = -0.199;
  screenPivot.add(screenMesh);
  rawGroup.add(screenPivot);

  const screenLight = new THREE.PointLight(0xff6a1a, 0.45, 1.4, 1.6);
  screenLight.position.set(0, 0.34, 0.35);
  rawGroup.add(screenLight);

  // Code-built floppy disk (0.112 x 0.0045 x 0.116)
  const floppyCanvas = document.createElement('canvas');
  floppyCanvas.width = 256;
  floppyCanvas.height = 256;
  const fCtx = floppyCanvas.getContext('2d')!;
  fCtx.fillStyle = '#1c1a19';
  fCtx.fillRect(0, 0, 256, 256);
  // Metal shutter (placed so rotating 180deg puts it toward the slot)
  fCtx.fillStyle = '#8b857c';
  fCtx.fillRect(68, 168, 120, 88);
  fCtx.fillStyle = '#2b2826';
  fCtx.fillRect(142, 184, 24, 56);
  // Orange label with cream header
  fCtx.fillStyle = '#ff8a3d';
  fCtx.fillRect(28, 18, 200, 124);
  fCtx.fillStyle = '#f2ede6';
  fCtx.fillRect(28, 18, 200, 34);
  fCtx.fillStyle = '#101010';
  fCtx.font = 'bold 20px monospace';
  fCtx.fillText('CONVERTER', 42, 42);
  fCtx.font = 'bold 18px monospace';
  fCtx.fillText('DONUT_01', 42, 86);
  fCtx.font = '500 15px monospace';
  fCtx.fillText('43+ FORMATS  OK', 42, 118);

  const floppyLabelTex = new THREE.CanvasTexture(floppyCanvas);
  floppyLabelTex.colorSpace = THREE.SRGBColorSpace;
  const floppyBodyMat = new THREE.MeshStandardMaterial({
    color: 0x1c1a19,
    roughness: 0.55,
    metalness: 0.08,
  });
  const floppyTopMat = new THREE.MeshStandardMaterial({
    map: floppyLabelTex,
    roughness: 0.45,
    metalness: 0.1,
  });
  const floppyGeo = new THREE.BoxGeometry(0.112, 0.0045, 0.116);
  const floppyMesh = new THREE.Mesh(floppyGeo, [
    floppyBodyMat,
    floppyBodyMat,
    floppyTopMat,
    floppyBodyMat,
    floppyBodyMat,
    floppyBodyMat,
  ]);
  floppyMesh.rotation.order = 'YXZ';
  rawGroup.add(floppyMesh);

  // Coin slot bezel & cutout on top of monitor
  const slotGroup = new THREE.Group();
  let slotTopY = 0.597;
  slotGroup.position.set(-0.02, slotTopY, -0.12);
  const bezelGeo = new THREE.BoxGeometry(0.11, 0.004, 0.03);
  const bezelMat = new THREE.MeshStandardMaterial({
    color: 0x8d877f,
    roughness: 0.5,
    metalness: 0.25,
  });
  const bezelMesh = new THREE.Mesh(bezelGeo, bezelMat);
  slotGroup.add(bezelMesh);

  const slitGeo = new THREE.BoxGeometry(0.092, 0.005, 0.011);
  const slitMat = new THREE.MeshBasicMaterial({ color: 0x050302 });
  const slitMesh = new THREE.Mesh(slitGeo, slitMat);
  slitMesh.position.y = 0.001;
  slotGroup.add(slitMesh);
  rawGroup.add(slotGroup);

  // Gold coin (cylinder radius 0.042, depth 0.008, standing on edge facing camera)
  const coinGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.008, 32);
  const coinMat = new THREE.MeshStandardMaterial({
    color: 0xffb347,
    metalness: 1,
    roughness: 0.28,
    emissive: 0x3a1200,
    emissiveIntensity: 0.9,
  });
  const coinMesh = new THREE.Mesh(coinGeo, coinMat);
  coinMesh.rotation.x = Math.PI / 2;
  coinMesh.visible = false;
  rawGroup.add(coinMesh);

  // Load GLB model
  let loadedModelRoot: THREE.Object3D | null = null;
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  loader.load(
    PC_MODEL_URL,
    (gltf) => {
      if (disposed) return;
      loadedModelRoot = gltf.scene;
      rawGroup.add(loadedModelRoot);
      loadedModelRoot.updateMatrixWorld(true);

      // Measure exact screen bounding front & raycast top height for coin slot
      const raycaster = new THREE.Raycaster(
        new THREE.Vector3(-0.02, 1.0, -0.12),
        new THREE.Vector3(0, -1, 0),
      );
      const hits = raycaster.intersectObject(loadedModelRoot, true);
      if (hits.length > 0) {
        slotTopY = hits[0].point.y - rawGroup.position.y;
        slotGroup.position.y = slotTopY + 0.001;
      }

      // Refine screen pivot using GLB bounds center if needed
      const box = new THREE.Box3().setFromObject(loadedModelRoot);
      const center = new THREE.Vector3();
      box.getCenter(center);
      const localCenterX = center.x - rawGroup.position.x;
      screenPivot.position.set(localCenterX, 0.372, 0.145);
      screenLight.position.set(localCenterX, 0.322, 0.35);
    },
    undefined,
    () => {
      // Non-fatal: CRT live screen, floppy & coin remain visible if network offline
    },
  );

  // CRT 24fps canvas state
  let currentMode: ScreenMode = 'load';
  let glitchStrength = 0;
  let lastDrawTime = -100;

  function drawScreen(elapsed: number, force = false): void {
    const dtDraw = elapsed - lastDrawTime;
    if (!force && dtDraw < 1 / 24) return;
    lastDrawTime = elapsed;

    const W = 640;
    const H = 400;
    const ctx = screenCtx;
    ctx.clearRect(0, 0, W, H);
    ctx.save();

    // Rounded screen clip (inset 6px, radius 46px)
    ctx.beginPath();
    ctx.roundRect(6, 6, W - 12, H - 12, 46);
    ctx.clip();

    // Radial phosphor backdrop #4a1a06 -> #120400
    const bgGrad = ctx.createRadialGradient(W * 0.5, H * 0.45, 20, W * 0.5, H * 0.5, W * 0.65);
    bgGrad.addColorStop(0, '#4a1a06');
    bgGrad.addColorStop(1, '#120400');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#ffb36b';
    ctx.shadowColor = '#ff5a10';
    ctx.shadowBlur = 14;

    if (currentMode === 'load') {
      ctx.font = '700 42px "Sometype Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('> LOAD FILE', 104, 140);
      ctx.fillText('> READY', 104, 200);

      // Blinking 24x8 block cursor
      if (Math.floor(elapsed * 2) % 2 === 0 || options.reducedMotion || motionPaused) {
        ctx.fillRect(106, 228, 24, 8);
      }

      ctx.save();
      ctx.globalAlpha = 0.7;
      ctx.font = '500 20px "Sometype Mono", monospace';
      ctx.fillText('DSK DONUT_01  43 FMT OK', 106, 318);
      ctx.restore();
    } else if (currentMode === 'logo') {
      ctx.textAlign = 'center';
      ctx.font = '700 82px "Sometype Mono", monospace';
      ctx.fillText('CONVERTER', W / 2, 205);

      ctx.save();
      ctx.globalAlpha = 0.75;
      ctx.font = '500 22px "Sometype Mono", monospace';
      ctx.fillText('100% LOCAL ENGINE  v1.0', W / 2, 252);
      ctx.restore();

      // Four slanted 22x26 bars (shear -0.5) centered at y = 300
      ctx.save();
      ctx.translate(W / 2 - 58, 286);
      ctx.transform(1, 0, -0.5, 1, 0, 0);
      for (let b = 0; b < 4; b++) {
        ctx.fillRect(b * 32, 0, 22, 26);
      }
      ctx.restore();
    } else {
      // mode === 'coin' : pixel flames + pixel emblem + WIN EXPLORER OK
      const cols = 22;
      const cell = 13;
      const flameOriginX = (W - cols * cell) / 2;
      const flameBaseY = 296;
      const staticPhase = options.reducedMotion || motionPaused ? 0 : elapsed;

      for (let i = 0; i < cols; i++) {
        const d = (i - (cols - 1) / 2) / (cols / 2);
        const hCells = Math.max(
          1,
          Math.round(
            (1 - d * d) *
              (9 +
                3 * Math.sin(9 * staticPhase + 1.7 * i) +
                2 * Math.sin(13.3 * staticPhase + 0.6 * i)),
          ),
        );
        for (let r = 0; r < hCells; r++) {
          ctx.fillStyle = r < 2 ? '#ffd27a' : r < 5 ? '#ff8a3d' : '#d8380c';
          ctx.fillRect(flameOriginX + i * cell, flameBaseY - (r + 1) * cell, cell - 1, cell - 1);
        }
      }

      // 14x13 pixel emblem (12px cells) bobbing +-2px
      const eCell = 12;
      const bob = options.reducedMotion || motionPaused ? 0 : Math.sin(elapsed * 4.5) * 2;
      const eX = (W - 14 * eCell) / 2;
      const eY = 120 + bob;
      for (let r = 0; r < PIXEL_EMBLEM.length; r++) {
        const row = PIXEL_EMBLEM[r];
        for (let c = 0; c < row.length; c++) {
          const ch = row[c];
          if (ch === '.') continue;
          ctx.fillStyle =
            ch === 'R'
              ? '#c2500e'
              : ch === 'F'
                ? '#ffb347'
                : ch === 'H'
                  ? '#fff0c9'
                  : '#d8661c';
          ctx.fillRect(eX + c * eCell, eY + r * eCell, eCell - 1, eCell - 1);
        }
      }

      ctx.fillStyle = '#ffb36b';
      ctx.textAlign = 'center';
      ctx.font = '700 26px "Sometype Mono", monospace';
      ctx.fillText('WIN  EXPLORER OK', W / 2, 352);
    }

    // Glitch bars on mode switch
    if (glitchStrength > 0.03) {
      ctx.save();
      ctx.shadowBlur = 0;
      for (let g = 0; g < 10; g++) {
        ctx.fillStyle = `rgba(255, 138, 61, ${(0.25 + Math.random() * 0.55) * glitchStrength})`;
        const gw = 40 + Math.random() * 220;
        const gx = Math.random() * (W - gw);
        const gy = Math.random() * H;
        ctx.fillRect(gx, gy, gw, 2 + Math.random() * 8);
      }
      ctx.restore();
      glitchStrength *= 0.9;
    } else {
      glitchStrength = 0;
    }

    // 1.6px dark scanlines every 4px scrolling at 30px/s
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    const scanOffset = options.reducedMotion || motionPaused ? 0 : (elapsed * 30) % 4;
    for (let y = scanOffset; y < H; y += 4) {
      ctx.fillRect(0, y, W, 1.6);
    }

    // Radial vignette to 60% black
    const vig = ctx.createRadialGradient(W / 2, H / 2, W * 0.22, W / 2, H / 2, W * 0.62);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.6)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);

    ctx.restore();
    screenTexture.needsUpdate = true;
  }

  // Smoothly damped state
  const cur = { rotY: -0.78, rotX: 0.16, y: 0, scale: 0.94 };
  let curFloppyP = 0;
  let curCoinP = 0;
  let elapsed = 0;
  let lastFrameMs = performance.now();
  let rafId = 0;

  function resize(): void {
    if (disposed) return;
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    const aspect = w / h;
    const isMobile = window.innerWidth <= 990;
    const dist = isMobile ? (aspect >= 1 ? 2.75 : 3.0) : aspect < 0.75 ? 3.45 : 3.05;

    camera.aspect = aspect;
    camera.position.set(0, 0.34 * dist, dist);
    camera.lookAt(0, isMobile ? -0.02 : -0.03, 0);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }

  function renderFrame(now: number): void {
    if (disposed) return;
    rafId = requestAnimationFrame(renderFrame);

    const dt = Math.min(64, now - lastFrameMs);
    lastFrameMs = now;

    if (!inView) return;
    if (!options.reducedMotion && !motionPaused) {
      elapsed += dt / 1000;
    }

    // Screen mode changes at P 1.55 and P 2.6
    const nextMode: ScreenMode =
      targetP >= 2.6 ? 'coin' : targetP >= 1.55 ? 'logo' : 'load';
    if (nextMode !== currentMode) {
      currentMode = nextMode;
      glitchStrength = options.reducedMotion ? 0 : 1;
      drawScreen(elapsed, true);
    } else {
      drawScreen(elapsed);
    }

    const goal = sampleKeyframes(targetP);
    const k = 1 - Math.pow(1 - 0.085, dt / 16.7);
    const kProp = Math.min(1, k * 1.3);

    cur.rotY += (goal.rotY - cur.rotY) * k;
    cur.rotX += (goal.rotX - cur.rotX) * k;
    cur.y += (goal.y - cur.y) * k;
    cur.scale += (goal.scale - cur.scale) * k;

    const floatY = options.reducedMotion || motionPaused ? 0 : 0.012 * Math.sin(1.4 * elapsed);
    const floatZ = options.reducedMotion || motionPaused ? 0 : 0.012 * Math.sin(0.9 * elapsed);

    pcGroup.rotation.y = cur.rotY;
    pcGroup.rotation.x = cur.rotX;
    pcGroup.rotation.z = floatZ;
    pcGroup.position.y = cur.y + floatY;
    pcGroup.scale.setScalar(cur.scale);

    // Floppy progress: 0 until P 0.55, 0.5 by P 1, 1.0 by P 1.6
    let floppyGoal = 0;
    if (targetP > 0.55 && targetP < 1.0) {
      floppyGoal = 0.5 * ((targetP - 0.55) / 0.45);
    } else if (targetP >= 1.0 && targetP < 1.6) {
      floppyGoal = 0.5 + 0.5 * ((targetP - 1.0) / 0.6);
    } else if (targetP >= 1.6) {
      floppyGoal = 1;
    }
    curFloppyP += (floppyGoal - curFloppyP) * kProp;

    const h = 1 - clamp01(2 * curFloppyP);
    const ins = clamp01(2 * (curFloppyP - 0.5));
    const floppyBob = options.reducedMotion || motionPaused ? 0 : 0.008 * Math.sin(2 * elapsed) * h;

    floppyMesh.visible = ins < 0.99;
    floppyMesh.position.set(
      0.205,
      0.054 + 0.13 * h + floppyBob,
      0.43 + 0.058 + 0.16 * h - 0.136 * ins,
    );
    floppyMesh.rotation.set(0.55 * h, Math.PI - 0.35 * h, 0.12 * h);

    // Coin progress: P 2.35 -> 3.0
    const coinGoal = clamp01((targetP - 2.35) / 0.65);
    curCoinP += (coinGoal - curCoinP) * kProp;

    if (targetP >= 2.25 && curCoinP < 0.995) {
      coinMesh.visible = true;
      const dropHeight = 0.3 * (1 - curCoinP * curCoinP);
      coinMesh.position.set(-0.02, slotTopY + 0.036 + dropHeight, -0.12);
      coinMesh.rotation.y = 6 * (1 - curCoinP);
    } else {
      coinMesh.visible = false;
    }

    // Screen flicker point light
    const lightSine = options.reducedMotion || motionPaused ? 0 : 0.1 * Math.sin(7 * elapsed);
    screenLight.intensity = 0.45 + lightSine + glitchStrength * 0.85;

    renderer.render(scene, camera);
  }

  resize();
  drawScreen(0, true);
  rafId = requestAnimationFrame(renderFrame);

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);

  let intersectionObserver: IntersectionObserver | null = null;
  const ioTarget = options.observeTarget ?? container;
  if (typeof IntersectionObserver !== 'undefined' && ioTarget) {
    intersectionObserver = new IntersectionObserver(
      (entries) => {
        inView = entries.some((e) => e.isIntersecting);
      },
      { threshold: 0.01 },
    );
    intersectionObserver.observe(ioTarget);
  }

  return {
    setScrollProgress(p: number) {
      targetP = Math.max(0, p);
    },
    setMotionPaused(paused: boolean) {
      motionPaused = paused;
      drawScreen(elapsed, true);
    },
    resize,
    dispose() {
      disposed = true;
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      intersectionObserver?.disconnect();

      screenGeo.dispose();
      screenMat.dispose();
      screenTexture.dispose();
      floppyGeo.dispose();
      floppyBodyMat.dispose();
      floppyTopMat.dispose();
      floppyLabelTex.dispose();
      bezelGeo.dispose();
      bezelMat.dispose();
      slitGeo.dispose();
      slitMat.dispose();
      coinGeo.dispose();
      coinMat.dispose();
      envTarget.dispose();
      pmrem.dispose();

      if (loadedModelRoot) {
        loadedModelRoot.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.geometry?.dispose();
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            for (const m of mats) {
              if (m && typeof m.dispose === 'function') m.dispose();
            }
          }
        });
      }

      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
