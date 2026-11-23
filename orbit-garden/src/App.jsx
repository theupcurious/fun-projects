import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { Lensflare, LensflareElement } from "three/addons/objects/Lensflare.js";
import {
  Bell,
  BookOpen,
  Camera,
  ChevronDown,
  ChevronUp,
  CircleDot,
  Crosshair,
  FastForward,
  Gauge,
  HelpCircle,
  Layers,
  Navigation2,
  Orbit,
  PanelLeftClose,
  PanelLeftOpen,
  Pause,
  Play,
  Radar,
  Rewind,
  Search,
  Settings,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  findNextShadowEntry,
  headingBetween,
  latLonAltitudeToVector,
  layerDefaults,
  loadOrbitCatalog,
  locationHint,
  moonPosition,
  propagateSatellite,
  sampleOrbitTrack,
  sunDirection,
  targetLabel,
} from "./orbit-data.js";
import * as sound from "./sound.js";

const speeds = [-600, -60, -10, 1, 10, 60, 600];
const LIVE_SPEED_INDEX = 3;

function formatClock(seconds) {
  if (seconds === null || !Number.isFinite(seconds)) return "--:--";
  const minutes = Math.floor(seconds / 60);
  return `${String(minutes).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

function makeGlowTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const glow = ctx.createRadialGradient(128, 128, 4, 128, 128, 128);
  glow.addColorStop(0, "rgba(255, 248, 214, 1)");
  glow.addColorStop(0.22, "rgba(255, 198, 89, 0.72)");
  glow.addColorStop(0.55, "rgba(255, 145, 46, 0.2)");
  glow.addColorStop(1, "rgba(255, 145, 46, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Soft ring for lens-flare ghosts: hollow center so ghosts read as optics, not blobs.
function makeFlareGhostTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const gradient = ctx.createRadialGradient(64, 64, 8, 64, 64, 64);
  gradient.addColorStop(0, "rgba(255, 255, 255, 0)");
  gradient.addColorStop(0.55, "rgba(255, 255, 255, 0.03)");
  gradient.addColorStop(0.78, "rgba(255, 255, 255, 0.14)");
  gradient.addColorStop(0.92, "rgba(255, 255, 255, 0.05)");
  gradient.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makeSoftDotTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const gradient = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
  gradient.addColorStop(0, "rgba(224, 255, 251, 1)");
  gradient.addColorStop(0.3, "rgba(97, 255, 241, 0.55)");
  gradient.addColorStop(1, "rgba(57, 255, 241, 0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Photovoltaic blanket texture: individual cells with gold interconnect grid,
// so the solar wings read as real arrays rather than flat blue slabs.
function makeSolarPanelTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 96;
  canvas.height = 220;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const cols = 6;
  const rows = 15;
  const cw = canvas.width / cols;
  const ch = canvas.height / rows;
  ctx.fillStyle = "#0b294f";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const tint = (r + c) % 2 ? "#123f78" : "#0e3466";
      ctx.fillStyle = tint;
      ctx.fillRect(c * cw + 1.2, r * ch + 1.2, cw - 2.4, ch - 2.4);
      // corner glints on some cells for a subtle sheen
      if ((r * 7 + c * 3) % 5 === 0) {
        ctx.fillStyle = "rgba(120, 170, 230, 0.35)";
        ctx.fillRect(c * cw + 2, r * ch + 2, cw * 0.35, ch * 0.3);
      }
    }
  }
  ctx.strokeStyle = "rgba(214, 176, 92, 0.55)";
  ctx.lineWidth = 1;
  for (let c = 0; c <= cols; c += 1) {
    ctx.beginPath();
    ctx.moveTo(c * cw, 0);
    ctx.lineTo(c * cw, canvas.height);
    ctx.stroke();
  }
  for (let r = 0; r <= rows; r += 1) {
    ctx.beginPath();
    ctx.moveTo(0, r * ch);
    ctx.lineTo(canvas.width, r * ch);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function buildIssModel() {
  const model = new THREE.Group();

  const moduleMat = new THREE.MeshStandardMaterial({
    color: "#eef2f8",
    emissive: "#c4cfe0",
    emissiveIntensity: 0.35,
    roughness: 0.42,
    metalness: 0.45,
  });
  // Gold multi-layer insulation foil on a couple of modules.
  const foilMat = new THREE.MeshStandardMaterial({
    color: "#c69a3c",
    emissive: "#5c4410",
    emissiveIntensity: 0.45,
    roughness: 0.32,
    metalness: 0.9,
  });
  const trussMat = new THREE.MeshStandardMaterial({
    color: "#c2ccdb",
    emissive: "#828fa4",
    emissiveIntensity: 0.22,
    roughness: 0.5,
    metalness: 0.78,
  });
  const jointMat = new THREE.MeshStandardMaterial({
    color: "#d9e0ec",
    emissive: "#93a1b6",
    emissiveIntensity: 0.28,
    roughness: 0.4,
    metalness: 0.72,
  });
  const radiatorMat = new THREE.MeshStandardMaterial({
    color: "#f1f5fb",
    emissive: "#b4c2d6",
    emissiveIntensity: 0.3,
    roughness: 0.55,
    metalness: 0.2,
  });
  const panelTexture = makeSolarPanelTexture();
  const panelMat = new THREE.MeshStandardMaterial({
    map: panelTexture,
    color: "#2a5c9e",
    emissive: "#1c4fa0",
    emissiveIntensity: 0.5,
    roughness: 0.34,
    metalness: 0.5,
    side: THREE.DoubleSide,
  });

  // --- Pressurized module stack along the flight axis (Z) ---
  const coreModule = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.22, 24), moduleMat);
  coreModule.rotation.x = Math.PI / 2;
  model.add(coreModule);
  // Ribbed bands around the core module for surface detail.
  [-0.07, -0.02, 0.03, 0.08].forEach((z) => {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.0265, 0.004, 8, 24), jointMat);
    band.position.z = z;
    model.add(band);
  });

  const forwardModule = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.1, 20), foilMat);
  forwardModule.rotation.x = Math.PI / 2;
  forwardModule.position.z = 0.16;
  const aftModule = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.09, 20), moduleMat);
  aftModule.rotation.x = Math.PI / 2;
  aftModule.position.z = -0.15;
  const node = new THREE.Mesh(new THREE.SphereGeometry(0.032, 20, 20), moduleMat);
  model.add(forwardModule, aftModule, node);

  // Cross module (a lab/node arm) running along the port-starboard axis.
  const crossModule = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.13, 18), foilMat);
  crossModule.rotation.z = Math.PI / 2;
  crossModule.position.set(0, 0.008, 0.03);
  model.add(crossModule);

  // Cupola bump + forward docking adapter cone.
  const cupola = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.02, 14), moduleMat);
  cupola.position.set(0, -0.038, 0.02);
  const dockingCone = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.016, 0.04, 14), jointMat);
  dockingCone.rotation.x = Math.PI / 2;
  dockingCone.position.z = 0.225;
  model.add(cupola, dockingCone);

  // --- Integrated truss along the port-starboard axis (X), segmented ---
  [-0.19, -0.095, 0, 0.095, 0.19].forEach((x) => {
    const segment = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.02, 0.02), trussMat);
    segment.position.x = x;
    model.add(segment);
    // little lattice cross-struts
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.028, 0.004), jointMat);
    strut.position.set(x, 0, 0);
    model.add(strut);
  });

  // Central white thermal radiators, angled off the truss.
  [-1, 1].forEach((side) => {
    const radiator = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.004, 0.06), radiatorMat);
    radiator.position.set(side * 0.055, -0.03, -0.05);
    radiator.rotation.x = 0.32;
    // groove lines
    model.add(radiator);
  });

  // --- Solar array wings: Solar Alpha Rotary Joint + masts + 8 blankets ---
  const blanketGeometry = new THREE.BoxGeometry(0.088, 0.003, 0.1);
  [-1, 1].forEach((side) => {
    const sarj = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.032, 18), jointMat);
    sarj.rotation.z = Math.PI / 2;
    sarj.position.x = side * 0.23;
    model.add(sarj);

    // Mast beam carrying the outer wing pair.
    const mast = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.006, 0.006), trussMat);
    mast.position.x = side * 0.31;
    model.add(mast);
    // Spine along the fore-aft axis the blankets deploy from.
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.006, 0.22), trussMat);
    spine.position.x = side * 0.36;
    model.add(spine);

    [-0.028, 0.028].forEach((yStack) => {
      [-0.058, 0.058].forEach((zWing) => {
        const blanket = new THREE.Mesh(blanketGeometry, panelMat);
        blanket.position.set(side * 0.36, yStack, zWing);
        model.add(blanket);
      });
    });
  });

  return model;
}

function makeStarField(count = 3600) {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const color = new THREE.Color();

  for (let i = 0; i < count; i += 1) {
    const radius = 28 + Math.random() * 34;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = radius * Math.cos(phi);
    positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
    color.setHSL(0.53 + Math.random() * 0.12, 0.5, 0.72 + Math.random() * 0.22);
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return geometry;
}

function makeOrbitRing(radius, color, tilt = 0, opacity = 0.35) {
  const curve = new THREE.EllipseCurve(0, 0, radius, radius, 0, Math.PI * 2);
  const points = curve.getPoints(180).map((point) => new THREE.Vector3(point.x, 0, point.y));
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  const material = new THREE.LineBasicMaterial({
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
  });
  const line = new THREE.LineLoop(geometry, material);
  line.rotation.z = tilt;
  return line;
}

function OrbitScene({
  catalog,
  layers,
  paused,
  speed,
  mode,
  target,
  chaseUntil,
  simClockRef,
  onIssPosition,
  onIssFound,
  onStats,
  onDecoyHit,
  onInspect,
  onProximity,
}) {
  const mountRef = useRef(null);
  const [fallback, setFallback] = useState(false);
  const stateRef = useRef({ paused, speed, layers, mode, target, chaseUntil });

  useEffect(() => {
    stateRef.current = { paused, speed, layers, mode, target, chaseUntil };
  }, [paused, speed, layers, mode, target, chaseUntil]);

  useEffect(() => {
    if (!catalog || !mountRef.current) return undefined;

    const mount = mountRef.current;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
      });
    } catch {
      setFallback(true);
      return undefined;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2("#02070b", 0.045);

    const camera = new THREE.PerspectiveCamera(36, mount.clientWidth / mount.clientHeight, 0.1, 100);
    camera.position.set(0.45, 2.05, 7.15);
    camera.lookAt(0.35, -0.52, 0);

    // HDR pipeline: linear render → soft bloom on emissives (sun, city lights,
    // beacons, trail) → OutputPass applies the ACES tone map + sRGB at the end.
    const composer = new EffectComposer(renderer);
    composer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(mount.clientWidth, mount.clientHeight),
      0.5,
      0.65,
      0.6,
    );
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());

    const group = new THREE.Group();
    group.position.set(0.72, -1.08, -0.18);
    group.rotation.x = -0.56;
    group.rotation.y = -0.3;
    group.rotation.z = -0.22;
    group.scale.setScalar(1.22);
    scene.add(group);

    // Milky Way panorama on an inside-out sphere; the point stars stay on top
    // for parallax and drift at a slightly different rate.
    const skyTexture = new THREE.TextureLoader().load("/assets/stars-milky-way.jpg");
    skyTexture.colorSpace = THREE.SRGBColorSpace;
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(52, 48, 24),
      new THREE.MeshBasicMaterial({
        map: skyTexture,
        side: THREE.BackSide,
        fog: false,
        depthWrite: false,
        color: new THREE.Color(1.35, 1.35, 1.45),
      }),
    );
    // Aim the galactic plane so the band sweeps diagonally through the sky
    // that's actually on camera (up-right of the globe), then spin the bright
    // core into that stretch of the band.
    const skyPole = new THREE.Vector3(0.65, -0.65, 0.385).normalize();
    sky.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), skyPole);
    sky.rotateY(0.97);
    sky.renderOrder = -1;
    scene.add(sky);

    const stars = new THREE.Points(
      makeStarField(),
      new THREE.PointsMaterial({
        size: 0.045,
        vertexColors: true,
        transparent: true,
        opacity: 0.9,
        sizeAttenuation: true,
      }),
    );
    scene.add(stars);

    // Occasional meteor streak drifting across the far background. A single
    // reusable 2-point line (bright head → transparent tail) that fires every
    // 14–34s from a random point high in the sky.
    const meteorGeometry = new THREE.BufferGeometry();
    meteorGeometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3));
    meteorGeometry.setAttribute(
      "color",
      new THREE.BufferAttribute(new Float32Array([1, 1, 1, 0, 0, 0]), 3),
    );
    const meteor = new THREE.Line(
      meteorGeometry,
      new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    meteor.frustumCulled = false;
    scene.add(meteor);
    const meteorState = {
      active: false,
      life: 0,
      duration: 1.1,
      nextAt: 6,
      head: new THREE.Vector3(),
      dir: new THREE.Vector3(),
      length: 3.2,
      speed: 0,
    };
    function launchMeteor() {
      // Anchor the streak to screen space so it is guaranteed on-camera: pick
      // two points in the upper sky in NDC and unproject them behind the globe.
      const ndcX = Math.random() * 1.7 - 0.85;
      const ndcY = 0.35 + Math.random() * 0.55;
      const depth = 0.92;
      const start = new THREE.Vector3(ndcX, ndcY, depth).unproject(camera);
      const drift = (Math.random() - 0.5) * 0.6;
      const end = new THREE.Vector3(ndcX + drift, ndcY - 0.5, depth).unproject(camera);
      meteorState.head.copy(start);
      meteorState.dir.copy(end).sub(start);
      const travel = meteorState.dir.length();
      meteorState.dir.normalize();
      meteorState.length = travel * 0.14;
      meteorState.duration = 0.9 + Math.random() * 0.6;
      meteorState.speed = travel / meteorState.duration;
      meteorState.life = 0;
      meteorState.active = true;
    }
    function updateMeteor(delta, elapsed) {
      if (!meteorState.active) {
        if (elapsed > meteorState.nextAt) launchMeteor();
        return;
      }
      meteorState.life += delta;
      const t = meteorState.life / meteorState.duration;
      if (t >= 1) {
        meteorState.active = false;
        meteor.material.opacity = 0;
        meteorState.nextAt = elapsed + 14 + Math.random() * 20;
        return;
      }
      meteorState.head.addScaledVector(meteorState.dir, delta * meteorState.speed);
      const positions = meteorGeometry.attributes.position.array;
      positions[0] = meteorState.head.x;
      positions[1] = meteorState.head.y;
      positions[2] = meteorState.head.z;
      positions[3] = meteorState.head.x - meteorState.dir.x * meteorState.length;
      positions[4] = meteorState.head.y - meteorState.dir.y * meteorState.length;
      positions[5] = meteorState.head.z - meteorState.dir.z * meteorState.length;
      meteorGeometry.attributes.position.needsUpdate = true;
      // Fade in fast, out slow.
      meteor.material.opacity = Math.sin(Math.min(t, 1) * Math.PI) * 0.9;
    }

    // The sun lives in the earth-fixed frame: its direction comes from the real
    // subsolar point at sim time, so the terminator matches Earth right now.
    const sunlight = new THREE.DirectionalLight("#fff1cf", 4.3);
    sunlight.position.set(6.4, 1.35, 3.1);
    group.add(sunlight);
    group.add(sunlight.target);
    const ambient = new THREE.AmbientLight("#6ef7f2", 0.17);
    scene.add(ambient);

    const sunGlowTexture = makeGlowTexture();
    let sunSprite = null;
    if (sunGlowTexture) {
      sunSprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: sunGlowTexture,
          color: "#ffc65c",
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      sunSprite.position.set(5.45, 0.35, -1.15);
      sunSprite.scale.set(4.6, 4.6, 1);
      group.add(sunSprite);
    }
    const sunVector = new THREE.Vector3(1, 0, 0);

    // Lens flare rides the sun anchor; Lensflare handles its own occlusion, so
    // the ghosts vanish when the sun slips behind the planet.
    const sunAnchor = new THREE.Object3D();
    sunAnchor.position.set(5.45, 0.35, -1.15);
    group.add(sunAnchor);
    const flareGhostTexture = makeFlareGhostTexture();
    if (sunGlowTexture && flareGhostTexture) {
      const lensflare = new Lensflare();
      lensflare.addElement(new LensflareElement(sunGlowTexture, 220, 0, new THREE.Color("#fff3d6")));
      lensflare.addElement(new LensflareElement(flareGhostTexture, 38, 0.34, new THREE.Color("#67f7ea")));
      lensflare.addElement(new LensflareElement(flareGhostTexture, 58, 0.58, new THREE.Color("#ffb853")));
      lensflare.addElement(new LensflareElement(flareGhostTexture, 28, 0.8, new THREE.Color("#5fb7ff")));
      sunAnchor.add(lensflare);
    }

    // Real NASA Blue/Black Marble globe. The sphere UVs line up with
    // latLonAltitudeToVector, so satellites hover over their true ground track
    // and the day/night terminator comes from the sun light for free.
    const textureLoader = new THREE.TextureLoader();
    function loadColorTexture(url) {
      const texture = textureLoader.load(url);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 8;
      return texture;
    }
    const dayTexture = loadColorTexture("/assets/earth-day.jpg");
    const nightTexture = loadColorTexture("/assets/earth-night.jpg");
    const cloudsTexture = loadColorTexture("/assets/earth-clouds.png");

    const earthMaterial = new THREE.MeshPhongMaterial({
      map: dayTexture,
      bumpScale: 0.04,
      emissiveMap: nightTexture,
      emissive: new THREE.Color("#ffdba4"),
      emissiveIntensity: 1.2,
      specular: new THREE.Color("#2b4350"),
      shininess: 42,
    });
    // Topology doubles as bump map and, inverted, as a water mask so only
    // oceans catch the sun glint.
    const bumpTexture = textureLoader.load("/assets/earth-topology.png", (topo) => {
      const canvas = document.createElement("canvas");
      canvas.width = topo.image.width;
      canvas.height = topo.image.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.filter = "invert(1)";
      ctx.drawImage(topo.image, 0, 0);
      earthMaterial.specularMap = new THREE.CanvasTexture(canvas);
      earthMaterial.needsUpdate = true;
    });
    earthMaterial.bumpMap = bumpTexture;

    // Warm sunset band along the terminator. The globe mesh has no rotation
    // relative to `group`, so object-space normals live in the same frame as
    // sunVector — the twilight test is a plain dot product against it.
    earthMaterial.onBeforeCompile = (shader) => {
      shader.uniforms.uSunDir = { value: sunVector };
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vObjNormal;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvObjNormal = normal;");
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          "#include <common>\nuniform vec3 uSunDir;\nvarying vec3 vObjNormal;",
        )
        .replace(
          "#include <dithering_fragment>",
          `float sunDot = dot(normalize(vObjNormal), normalize(uSunDir));
          float twilight = smoothstep(0.055, 0.0, abs(sunDot + 0.01));
          gl_FragColor.rgb += vec3(1.0, 0.4, 0.14) * twilight * 0.2;
          #include <dithering_fragment>`,
        );
    };

    const earth = new THREE.Mesh(new THREE.SphereGeometry(2.2, 96, 96), earthMaterial);
    group.add(earth);

    const clouds = new THREE.Mesh(
      new THREE.SphereGeometry(2.225, 96, 96),
      new THREE.MeshLambertMaterial({
        map: cloudsTexture,
        transparent: true,
        opacity: 0.4,
        depthWrite: false,
      }),
    );
    group.add(clouds);

    // Cloud shadow: the same cloud map as a dark layer hugging the surface,
    // kept a few degrees behind the clouds so the shadow trails and the
    // atmosphere reads as three-dimensional.
    const cloudShadow = new THREE.Mesh(
      new THREE.SphereGeometry(2.206, 96, 96),
      new THREE.MeshBasicMaterial({
        map: cloudsTexture,
        transparent: true,
        opacity: 0.3,
        color: new THREE.Color("#000000"),
        depthWrite: false,
      }),
    );
    group.add(cloudShadow);

    // Aurora ovals: scrolling curtains near each pole, green fading to violet,
    // visible mainly on the night side (faded where the surface faces the sun).
    const auroraMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSunDir: { value: sunVector },
        uColorA: { value: new THREE.Color("#39ffa6") },
        uColorB: { value: new THREE.Color("#8a5cff") },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vObjNormal;
        void main() {
          vUv = uv;
          vObjNormal = normal;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        varying vec2 vUv;
        varying vec3 vObjNormal;
        void main() {
          // Vertical curtains rippling in longitude over time.
          float u = vUv.x;
          float curtains =
            0.55 + 0.45 * sin(u * 46.0 + uTime * 0.9)
            * (0.6 + 0.4 * sin(u * 17.0 - uTime * 0.5));
          curtains = pow(max(curtains, 0.0), 2.2);
          // Fade top and bottom edges of the band.
          float edge = smoothstep(0.0, 0.28, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
          // Night-side gate: hide where the surface faces the sun.
          float night = smoothstep(0.15, -0.3, dot(normalize(vObjNormal), normalize(uSunDir)));
          vec3 col = mix(uColorB, uColorA, curtains * edge);
          // Additive SrcAlpha blend multiplies rgb by alpha once, so keep the
          // colour full-bright and put the whole falloff in alpha.
          float intensity = curtains * edge * night * 0.95;
          gl_FragColor = vec4(col, intensity);
        }
      `,
      side: THREE.DoubleSide,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const auroras = new THREE.Group();
    // North band (colatitude ~18–40°) and its southern mirror.
    const northAurora = new THREE.Mesh(
      new THREE.SphereGeometry(2.28, 80, 40, 0, Math.PI * 2, Math.PI * 0.1, Math.PI * 0.12),
      auroraMaterial,
    );
    const southAurora = new THREE.Mesh(
      new THREE.SphereGeometry(2.28, 80, 40, 0, Math.PI * 2, Math.PI * 0.78, Math.PI * 0.12),
      auroraMaterial,
    );
    auroras.add(northAurora, southAurora);
    group.add(auroras);

    // Fresnel rim shader: thin blue limb glow that fades off the disk.
    const atmosphere = new THREE.Mesh(
      new THREE.SphereGeometry(2.48, 96, 96),
      new THREE.ShaderMaterial({
        uniforms: {
          atmColor: { value: new THREE.Color("#5fb7ff") },
        },
        vertexShader: `
          varying vec3 vNormal;
          void main() {
            vNormal = normalize(normalMatrix * normal);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 atmColor;
          varying vec3 vNormal;
          void main() {
            float intensity = pow(max(0.68 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 0.0), 2.4);
            gl_FragColor = vec4(atmColor, 1.0) * intensity;
          }
        `,
        side: THREE.BackSide,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    group.add(atmosphere);

    // The Moon at its real earth-fixed direction, lit by the same sun light so
    // the phase is correct. Distance is compressed (real ~60 Earth radii would
    // sit outside the camera) and the disk slightly oversized for composition.
    const moonTexture = loadColorTexture("/assets/moon.jpg");
    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(0.5, 48, 48),
      new THREE.MeshStandardMaterial({
        map: moonTexture,
        roughness: 1,
        metalness: 0,
        fog: false,
      }),
    );
    group.add(moon);
    const MOON_SCENE_DISTANCE = 15;

    const starlinkRadius = 3.52;
    const starlinkRings = new THREE.Group();
    for (let i = 0; i < 18; i += 1) {
      const isGold = i % 5 === 0;
      const ring = makeOrbitRing(
        starlinkRadius + (i % 4) * 0.035,
        isGold ? "#ffb853" : "#27fff0",
        (i / 18) * Math.PI,
        isGold ? 0.24 : 0.22,
      );
      ring.rotation.x = Math.PI / 2 + (i % 2 ? 0.25 : -0.17);
      ring.rotation.y = (i % 6) * 0.09;
      starlinkRings.add(ring);
    }
    group.add(starlinkRings);

    // Comet-style trail: the ISS's sampled track for the past orbit, brightest
    // at the station and fading with distance, over a soft additive glow tube.
    const issTrailGeometry = new THREE.BufferGeometry();
    const issTrail = new THREE.Line(
      issTrailGeometry,
      new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    issTrail.frustumCulled = false;
    const trailGlow = new THREE.Mesh(
      new THREE.BufferGeometry(),
      new THREE.MeshBasicMaterial({
        color: "#ffb45e",
        transparent: true,
        opacity: 0.2,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    trailGlow.frustumCulled = false;
    group.add(issTrail, trailGlow);

    function updateIssTrail(now) {
      const track = sampleOrbitTrack(stateRef.current.target ?? catalog.iss, now, 160, true);
      if (track.length < 2) return;
      const points = track.map((point) => new THREE.Vector3(point.x, point.y, point.z));
      issTrailGeometry.setFromPoints(points);
      const colors = new Float32Array(points.length * 3);
      for (let index = 0; index < points.length; index += 1) {
        const t = index / (points.length - 1);
        const fade = 0.04 + 0.96 * t * t;
        colors[index * 3] = fade;
        colors[index * 3 + 1] = fade * 0.72;
        colors[index * 3 + 2] = fade * 0.36;
      }
      issTrailGeometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
      const nextGlow = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 140, 0.008, 6, false);
      trailGlow.geometry.dispose();
      trailGlow.geometry = nextGlow;
    }

    // Starlink constellation as soft glowing points, with a brighter beacon subset.
    const starlinkCount = Math.max(catalog.starlinks.length, 1);
    const beaconCount = Math.max(Math.ceil(starlinkCount / 11), 1);
    const starlinkDotTexture = makeSoftDotTexture();
    const starlinkPositions = new Float32Array(starlinkCount * 3);
    const beaconPositions = new Float32Array(beaconCount * 3);
    const starlinkGeometry = new THREE.BufferGeometry();
    starlinkGeometry.setAttribute("position", new THREE.BufferAttribute(starlinkPositions, 3));
    const beaconGeometry = new THREE.BufferGeometry();
    beaconGeometry.setAttribute("position", new THREE.BufferAttribute(beaconPositions, 3));
    const starlinks = new THREE.Points(
      starlinkGeometry,
      new THREE.PointsMaterial({
        map: starlinkDotTexture,
        color: "#39fff1",
        size: 0.075,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
      }),
    );
    const starlinkBeacons = new THREE.Points(
      beaconGeometry,
      new THREE.PointsMaterial({
        map: starlinkDotTexture,
        color: "#c2fff8",
        size: 0.12,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    starlinks.frustumCulled = false;
    starlinkBeacons.frustumCulled = false;
    group.add(starlinks, starlinkBeacons);

    const issGroup = new THREE.Group();
    issGroup.add(buildIssModel());
    // Generous invisible click target around the small station geometry.
    const issHitProxy = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 10, 10),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
    );
    issGroup.add(issHitProxy);
    let halo = null;
    if (sunGlowTexture) {
      halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: sunGlowTexture,
          color: "#ffc65c",
          transparent: true,
          opacity: 0.6,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      halo.scale.set(0.42, 0.42, 1);
      issGroup.add(halo);
    }
    group.add(issGroup);

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const clock = new THREE.Clock();
    const homePosition = new THREE.Vector3(0.45, 2.05, 7.15);
    const homeLook = new THREE.Vector3(0.35, -0.52, 0);
    const lookPoint = homeLook.clone();
    const chasePoint = new THREE.Vector3();
    const chaseDesired = new THREE.Vector3();
    const chaseLift = new THREE.Vector3(0, 0.35, 0.6);
    // Cinematic idle drift: after a spell of no input the camera eases into a
    // slow sway around the home framing, then eases back the moment you touch it.
    const idleDesired = new THREE.Vector3();
    const idleOffset = new THREE.Vector3();
    const UP_AXIS = new THREE.Vector3(0, 1, 0);
    const IDLE_DELAY = 15000;
    let idlePhase = 0;
    let idleWeight = 0;
    let lastInteractionAt = performance.now();
    const issScreen = { x: 0, y: 0, visible: false };
    let lastProximityAt = 0;
    let trailFor = null;
    const drag = {
      active: false,
      moved: false,
      x: 0,
      y: 0,
      baseX: group.rotation.x,
      baseY: group.rotation.y,
      basePosX: group.position.x,
      basePosY: group.position.y,
    };
    const targetScale = { value: group.scale.x };
    let lastSatUpdate = 0;
    let lastTrailUpdate = 0;
    let issSnapshot = null;
    let animationId = 0;

    function updateSize() {
      const width = mount.clientWidth;
      const height = mount.clientHeight;
      renderer.setSize(width, height);
      composer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }

    function updateSatellitePositions(now) {
      const sun = sunDirection(now);
      sunVector.set(sun.x, sun.y, sun.z);
      sunlight.position.copy(sunVector).multiplyScalar(12);
      sunSprite?.position.copy(sunVector).multiplyScalar(7.5);
      sunAnchor.position.copy(sunVector).multiplyScalar(7.5);

      const moonGeo = moonPosition(now);
      const moonVector = latLonAltitudeToVector(moonGeo.lat, moonGeo.lon, 0);
      moon.position
        .set(moonVector.x, moonVector.y, moonVector.z)
        .normalize()
        .multiplyScalar(MOON_SCENE_DISTANCE);

      const targetSat = stateRef.current.target ?? catalog.iss;
      const iss = propagateSatellite(targetSat, now);
      if (iss) {
        issSnapshot = iss;
        issGroup.position.set(iss.vector.x, iss.vector.y, iss.vector.z);
        issGroup.lookAt(0, 0, 0);
        issGroup.scale.setScalar(stateRef.current.mode === "challenge" ? 2.1 : 1.75);
        const ahead = propagateSatellite(targetSat, new Date(now.getTime() + 1000));
        const heading = headingBetween(iss, ahead);
        onStats({
          lat: iss.lat,
          lon: iss.lon,
          altitude: iss.altitude,
          speed: iss.speed,
          heading,
          hint: locationHint(iss.lat, iss.lon, heading, targetLabel(targetSat)),
        });
      }

      catalog.starlinks.forEach((item, index) => {
        const position = propagateSatellite(item, now);
        const x = position ? position.vector.x : 0;
        const y = position ? position.vector.y : -50;
        const z = position ? position.vector.z : 0;
        starlinkPositions[index * 3] = x;
        starlinkPositions[index * 3 + 1] = y;
        starlinkPositions[index * 3 + 2] = z;
        if (index % 11 === 0) {
          const beaconIndex = Math.floor(index / 11);
          beaconPositions[beaconIndex * 3] = x;
          beaconPositions[beaconIndex * 3 + 1] = y;
          beaconPositions[beaconIndex * 3 + 2] = z;
        }
      });
      starlinkGeometry.attributes.position.needsUpdate = true;
      beaconGeometry.attributes.position.needsUpdate = true;
    }

    function projectIss() {
      if (!issSnapshot) return;
      const worldPosition = new THREE.Vector3();
      issGroup.getWorldPosition(worldPosition);
      const projected = worldPosition.clone().project(camera);
      const x = ((projected.x + 1) / 2) * mount.clientWidth;
      const y = ((-projected.y + 1) / 2) * mount.clientHeight;

      // Hide the tag when the ISS is behind the globe or off screen.
      const earthCenter = group.position;
      const earthRadius = 2.2 * group.scale.x;
      const rayDir = worldPosition.clone().sub(camera.position);
      const issDistance = rayDir.length();
      rayDir.normalize();
      const centerT = earthCenter.clone().sub(camera.position).dot(rayDir);
      const closestToCenter = camera.position
        .clone()
        .addScaledVector(rayDir, centerT)
        .distanceTo(earthCenter);
      const occluded = closestToCenter < earthRadius && issDistance > centerT;
      const onScreen =
        x > -40 && x < mount.clientWidth + 40 && y > -40 && y < mount.clientHeight + 40;

      issScreen.x = x;
      issScreen.y = y;
      issScreen.visible = projected.z < 1 && onScreen && !occluded;
      onIssPosition({ x, y, visible: issScreen.visible });
    }

    function animate() {
      const delta = clock.getDelta();
      const current = stateRef.current;
      if (!current.paused) {
        simClockRef.current = new Date(simClockRef.current.getTime() + delta * 1000 * current.speed);
      }

      const elapsed = clock.elapsedTime;
      if (!drag.active) group.rotation.y += delta * 0.01;
      const nextScale = THREE.MathUtils.lerp(group.scale.x, targetScale.value, 0.08);
      group.scale.setScalar(nextScale);
      stars.rotation.y -= delta * 0.004;
      atmosphere.visible = current.layers.atmosphere;
      // Night layer off = flat fill light so the dark side stays readable.
      ambient.intensity = current.layers.night ? 0.17 : 1.45;
      starlinks.visible = current.layers.starlink;
      starlinkBeacons.visible = current.layers.starlink;
      starlinkRings.visible = current.layers.starlink;
      issTrail.visible = current.layers.issTrail;
      trailGlow.visible = current.layers.issTrail;
      if (halo) halo.scale.setScalar(0.42 * (1 + Math.sin(elapsed * 4) * 0.1));
      clouds.rotation.y += delta * 0.0045;
      // Shadow layer drifts a touch slower so it trails the clouds it casts from.
      cloudShadow.rotation.y = clouds.rotation.y - 0.015;
      // Aurora curtains ripple, and follow the night layer toggle.
      auroraMaterial.uniforms.uTime.value = elapsed;
      auroras.visible = current.layers.night;
      updateMeteor(delta, elapsed);
      // City lights shimmer
      earthMaterial.emissiveIntensity = 1.2 + Math.sin(elapsed * 2.1) * 0.05 + Math.sin(elapsed * 8.3) * 0.05;

      if (elapsed - lastSatUpdate > 0.55) {
        updateSatellitePositions(simClockRef.current);
        lastSatUpdate = elapsed;
      }

      const currentTarget = current.target ?? catalog.iss;
      if (elapsed - lastTrailUpdate > 4 || trailFor !== currentTarget) {
        updateIssTrail(simClockRef.current);
        trailFor = currentTarget;
        lastTrailUpdate = elapsed;
      }

      projectIss();

      // Chase cam: glide out to ride alongside the target after a lock.
      if (current.chaseUntil && Date.now() < current.chaseUntil) {
        issGroup.getWorldPosition(chasePoint);
        chaseDesired
          .copy(chasePoint)
          .sub(group.position)
          .normalize()
          .multiplyScalar(1.7)
          .add(chasePoint)
          .add(chaseLift);
        camera.position.lerp(chaseDesired, 0.055);
        lookPoint.lerp(chasePoint, 0.085);
      } else {
        // Idle sway: ramp in after IDLE_DELAY of no input; amplitude rides on
        // idleWeight so the entry and exit are both smooth.
        const idle = !drag.active && performance.now() - lastInteractionAt > IDLE_DELAY;
        idleWeight = THREE.MathUtils.lerp(idleWeight, idle ? 1 : 0, 0.02);
        idlePhase += delta * 0.15;
        const sway = Math.sin(idlePhase) * 0.6 * idleWeight;
        const bob = Math.sin(idlePhase * 0.6) * 0.4 * idleWeight;
        idleOffset.copy(homePosition).sub(homeLook).applyAxisAngle(UP_AXIS, sway);
        idleDesired.copy(homeLook).add(idleOffset);
        idleDesired.y += bob;
        camera.position.lerp(idleDesired, 0.04);
        lookPoint.lerp(homeLook, 0.06);
      }
      camera.lookAt(lookPoint);

      composer.render();
      animationId = window.requestAnimationFrame(animate);
    }

    function setPointerFromEvent(event) {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      return rect;
    }

    function testIssHit(event) {
      setPointerFromEvent(event);
      const hits = raycaster.intersectObjects(issGroup.children, true);
      return hits.length > 0;
    }

    function testStarlinkHit(event) {
      setPointerFromEvent(event);
      raycaster.params.Points.threshold = 0.11;
      const hits = raycaster.intersectObjects([starlinkBeacons, starlinks]);
      const hit = hits.find((entry) => Number.isInteger(entry.index));
      if (!hit) return null;
      const isBeacon = hit.object === starlinkBeacons;
      const index = isBeacon ? hit.index * 11 : hit.index;
      const item = catalog.starlinks[index];
      if (!item) return null;
      return { item, isBeacon };
    }

    function handlePointerDown(event) {
      lastInteractionAt = performance.now();
      renderer.domElement.setPointerCapture?.(event.pointerId);
      drag.active = true;
      drag.moved = false;
      drag.x = event.clientX;
      drag.y = event.clientY;
      drag.baseX = group.rotation.x;
      drag.baseY = group.rotation.y;
      drag.basePosX = group.position.x;
      drag.basePosY = group.position.y;
      renderer.domElement.classList.add("isDragging");
    }

    function handlePointerMove(event) {
      // Geiger-style proximity: tick rate rises as the cursor nears the target.
      const nowMs = performance.now();
      lastInteractionAt = nowMs;
      if (nowMs - lastProximityAt > 120) {
        lastProximityAt = nowMs;
        if (stateRef.current.mode === "challenge" && issScreen.visible) {
          const rect = renderer.domElement.getBoundingClientRect();
          const dx = event.clientX - rect.left - issScreen.x;
          const dy = event.clientY - rect.top - issScreen.y;
          onProximity(Math.max(0, 1 - Math.hypot(dx, dy) / 420));
        } else {
          onProximity(0);
        }
      }

      if (!drag.active) return;
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
      group.rotation.y = drag.baseY + dx * 0.005;
      group.rotation.x = THREE.MathUtils.clamp(drag.baseX + dy * 0.0035, -1.0, -0.08);
      group.position.x = THREE.MathUtils.clamp(drag.basePosX + dx * 0.0022, -0.55, 1.35);
      group.position.y = THREE.MathUtils.clamp(drag.basePosY - dy * 0.0018, -1.35, -0.45);
    }

    function handlePointerUp(event) {
      if (!drag.active) return;
      renderer.domElement.releasePointerCapture?.(event.pointerId);
      renderer.domElement.classList.remove("isDragging");
      drag.active = false;
      if (drag.moved) return;
      if (testIssHit(event)) {
        onIssFound();
        return;
      }
      const hit = testStarlinkHit(event);
      if (!hit) return;
      if (stateRef.current.mode === "challenge") {
        if (hit.isBeacon) onDecoyHit({ name: hit.item.name });
        return;
      }
      const info = propagateSatellite(hit.item, simClockRef.current);
      if (!info) return;
      const rect = renderer.domElement.getBoundingClientRect();
      const inclination =
        hit.item.kind === "demo"
          ? hit.item.inclination
          : (hit.item.satrec?.inclo ?? 0) * (180 / Math.PI);
      onInspect({
        name: hit.item.name,
        altitude: info.altitude,
        speed: info.speed,
        inclination,
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
      });
    }

    function handleWheel(event) {
      event.preventDefault();
      lastInteractionAt = performance.now();
      const direction = event.deltaY > 0 ? -0.1 : 0.1;
      targetScale.value = THREE.MathUtils.clamp(targetScale.value + direction, 0.92, 1.55);
    }

    renderer.domElement.addEventListener("pointerdown", handlePointerDown);
    renderer.domElement.addEventListener("pointermove", handlePointerMove);
    renderer.domElement.addEventListener("pointerup", handlePointerUp);
    renderer.domElement.addEventListener("pointercancel", handlePointerUp);
    renderer.domElement.addEventListener("wheel", handleWheel, { passive: false });
    window.addEventListener("resize", updateSize);
    updateSize();
    updateSatellitePositions(simClockRef.current);
    updateIssTrail(simClockRef.current);
    animate();

    return () => {
      window.cancelAnimationFrame(animationId);
      window.removeEventListener("resize", updateSize);
      renderer.domElement.removeEventListener("pointerdown", handlePointerDown);
      renderer.domElement.removeEventListener("pointermove", handlePointerMove);
      renderer.domElement.removeEventListener("pointerup", handlePointerUp);
      renderer.domElement.removeEventListener("pointercancel", handlePointerUp);
      renderer.domElement.removeEventListener("wheel", handleWheel);
      composer.dispose();
      renderer.dispose();
      skyTexture.dispose();
      moonTexture.dispose();
      flareGhostTexture?.dispose();
      meteorGeometry.dispose();
      auroraMaterial.dispose();
      northAurora.geometry.dispose();
      southAurora.geometry.dispose();
      cloudShadow.geometry.dispose();
      issTrailGeometry.dispose();
      trailGlow.geometry.dispose();
      starlinkGeometry.dispose();
      beaconGeometry.dispose();
      starlinkDotTexture?.dispose();
      dayTexture.dispose();
      nightTexture.dispose();
      cloudsTexture.dispose();
      bumpTexture.dispose();
      sunGlowTexture?.dispose();
      mount.removeChild(renderer.domElement);
    };
  }, [catalog, onDecoyHit, onInspect, onIssFound, onIssPosition, onProximity, onStats, simClockRef]);

  if (fallback) {
    return (
      <FallbackScene
        catalog={catalog}
        layers={layers}
        paused={paused}
        speed={speed}
        mode={mode}
        target={target}
        simClockRef={simClockRef}
        onIssPosition={onIssPosition}
        onIssFound={onIssFound}
        onStats={onStats}
      />
    );
  }

  return <div className="sceneMount sceneMount3d" ref={mountRef} />;
}

function FallbackScene({
  catalog,
  layers,
  paused,
  speed,
  mode,
  target,
  simClockRef,
  onIssPosition,
  onIssFound,
  onStats,
}) {
  const canvasRef = useRef(null);
  const refs = useRef({ paused, speed, layers, mode, target });
  const viewRef = useRef({ rotation: -0.18, zoom: 1, targetZoom: 1, offsetX: 0, offsetY: 0 });

  useEffect(() => {
    refs.current = { paused, speed, layers, mode, target };
  }, [paused, speed, layers, mode, target]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;

    const overlayDots = Array.from({ length: 120 }, (_, index) => ({
      a: index * 2.399,
      r: 0.44 + Math.random() * 0.46,
      s: Math.random() * 2.2 + 1.4,
      o: Math.random() * 0.38 + 0.28,
    }));
    let animationId = 0;
    let last = performance.now();
    let lastStatsUpdate = 0;
    let issScreen = { x: 0, y: 0 };
    const drag = {
      active: false,
      moved: false,
      x: 0,
      y: 0,
      baseRotation: 0,
      baseOffsetX: 0,
      baseOffsetY: 0,
    };

    function resize() {
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(rect.width * window.devicePixelRatio));
      canvas.height = Math.max(1, Math.floor(rect.height * window.devicePixelRatio));
      ctx.setTransform(window.devicePixelRatio, 0, 0, window.devicePixelRatio, 0, 0);
    }

    function draw(nowMs) {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (width < 1 || height < 1) {
        animationId = window.requestAnimationFrame(draw);
        return;
      }
      const current = refs.current;
      const delta = Math.min(0.08, (nowMs - last) / 1000);
      last = nowMs;
      if (!current.paused) {
        simClockRef.current = new Date(simClockRef.current.getTime() + delta * 1000 * current.speed);
      }

      ctx.clearRect(0, 0, width, height);
      viewRef.current.zoom += (viewRef.current.targetZoom - viewRef.current.zoom) * 0.08;

      if (current.layers.starlink) {
        const centerX = width * 0.56 + viewRef.current.offsetX * 0.24;
        const centerY = height * 0.5 + viewRef.current.offsetY * 0.18;
        const shell = Math.min(width, height) * 0.68 * viewRef.current.zoom;
        for (let ring = 0; ring < 10; ring += 1) {
          ctx.save();
          ctx.translate(centerX, centerY);
          ctx.rotate(ring * 0.24 + viewRef.current.rotation * 0.18);
          ctx.scale(1, 0.38 + (ring % 4) * 0.08);
          ctx.beginPath();
          ctx.ellipse(0, 0, shell * (1.06 + ring * 0.025), shell * 0.92, 0, Math.PI * 1.02, Math.PI * 1.98);
          ctx.lineWidth = ring % 4 === 0 ? 1.6 : 1;
          ctx.strokeStyle = ring % 4 === 0 ? "rgba(255,184,83,0.5)" : "rgba(57,255,241,0.42)";
          ctx.stroke();
          ctx.restore();
        }
        ctx.fillStyle = "#43fff2";
        overlayDots.forEach((dot, index) => {
          const angle = dot.a + nowMs * 0.00012 + viewRef.current.rotation;
          const x = centerX + Math.cos(angle) * shell * dot.r;
          const y = centerY + Math.sin(angle * 1.42) * shell * dot.r * 0.46;
          if (y > -20 && y < height - 110) {
            ctx.globalAlpha = index % 17 === 0 ? 0.86 : dot.o;
            ctx.shadowColor = "rgba(67, 255, 242, 0.9)";
            ctx.shadowBlur = index % 17 === 0 ? 9 : 4;
            ctx.beginPath();
            ctx.arc(x, y, index % 17 === 0 ? dot.s * 1.4 : dot.s, 0, Math.PI * 2);
            ctx.fill();
          }
        });
        ctx.globalAlpha = 1;
        ctx.shadowBlur = 0;
      }

      if (current.layers.issTrail) {
        const trailX = width * 0.62 + viewRef.current.offsetX * 0.7;
        const trailY = height * 0.59 + viewRef.current.offsetY * 0.54;
        const trailW = Math.min(width, height) * 0.34 * viewRef.current.zoom;
        const trailH = Math.min(width, height) * 0.13 * viewRef.current.zoom;
        ctx.strokeStyle = "rgba(255, 199, 92, 0.92)";
        ctx.lineWidth = 4;
        ctx.shadowColor = "rgba(255, 184, 83, 0.45)";
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.ellipse(trailX, trailY, trailW, trailH, -0.28 + viewRef.current.rotation * 0.12, 0, Math.PI * 2);
        ctx.stroke();
        ctx.shadowBlur = 0;
      }

      const targetSat = current.target ?? catalog.iss;
      const iss = propagateSatellite(targetSat, simClockRef.current);
      if (iss) {
        if (nowMs - lastStatsUpdate > 550) {
          const ahead = propagateSatellite(targetSat, new Date(simClockRef.current.getTime() + 1000));
          const heading = headingBetween(iss, ahead);
          onStats({
            lat: iss.lat,
            lon: iss.lon,
            altitude: iss.altitude,
            speed: iss.speed,
            heading,
            hint: locationHint(iss.lat, iss.lon, heading, targetLabel(targetSat)),
          });
          lastStatsUpdate = nowMs;
        }
        const drift = Math.sin(nowMs * 0.00035 + viewRef.current.rotation) * 18;
        issScreen = {
          x: width * 0.68 + viewRef.current.offsetX * 0.62 + drift,
          y: height * 0.41 + viewRef.current.offsetY * 0.48 + Math.cos(nowMs * 0.0003) * 10,
        };

        const satelliteScale = current.mode === "challenge" ? 1.12 : 1;
        ctx.save();
        ctx.translate(issScreen.x, issScreen.y);
        ctx.rotate(-0.28);
        ctx.scale(satelliteScale, satelliteScale);
        ctx.shadowColor = "rgba(255, 199, 92, 0.75)";
        ctx.shadowBlur = 16;
        ctx.fillStyle = "#f8fbff";
        ctx.fillRect(-18, -6, 36, 12);
        ctx.fillStyle = "#dfe9ff";
        ctx.fillRect(-5, -17, 10, 34);
        ctx.fillStyle = "#6db8ff";
        ctx.fillRect(-53, -8, 28, 16);
        ctx.fillRect(25, -8, 28, 16);
        ctx.strokeStyle = "rgba(255,255,255,0.92)";
        ctx.lineWidth = 2;
        ctx.strokeRect(-53, -8, 28, 16);
        ctx.strokeRect(25, -8, 28, 16);
        ctx.restore();

        ctx.fillStyle = "#ffc75c";
        ctx.strokeStyle = "rgba(255,255,255,0.94)";
        ctx.lineWidth = 2;
        ctx.shadowColor = "rgba(255, 199, 92, 0.75)";
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(issScreen.x - 42, issScreen.y + 14, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;

        onIssPosition({ x: issScreen.x, y: issScreen.y, visible: true });
      }

      animationId = window.requestAnimationFrame(draw);
    }

    function handlePointerDown(event) {
      canvas.setPointerCapture?.(event.pointerId);
      drag.active = true;
      drag.moved = false;
      drag.x = event.clientX;
      drag.y = event.clientY;
      drag.baseRotation = viewRef.current.rotation;
      drag.baseOffsetX = viewRef.current.offsetX;
      drag.baseOffsetY = viewRef.current.offsetY;
      canvas.classList.add("isDragging");
    }

    function handlePointerMove(event) {
      if (!drag.active) return;
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
      viewRef.current.rotation = drag.baseRotation + dx * 0.006;
      viewRef.current.offsetX = Math.max(-260, Math.min(220, drag.baseOffsetX + dx * 0.64));
      viewRef.current.offsetY = Math.max(-150, Math.min(150, drag.baseOffsetY + dy * 0.5));
      canvas.parentElement?.style.setProperty("--scene-shift-x", `${viewRef.current.offsetX * 1.45}px`);
      canvas.parentElement?.style.setProperty("--scene-shift-y", `${viewRef.current.offsetY * 1.3}px`);
    }

    function handlePointerUp(event) {
      if (!drag.active) return;
      canvas.releasePointerCapture?.(event.pointerId);
      canvas.classList.remove("isDragging");
      drag.active = false;
      const rect = canvas.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      const distance = Math.hypot(x - issScreen.x, y - issScreen.y);
      if (!drag.moved && distance < 40) onIssFound();
    }

    function handleWheel(event) {
      event.preventDefault();
      const direction = event.deltaY > 0 ? -0.08 : 0.08;
      viewRef.current.targetZoom = Math.max(0.78, Math.min(1.28, viewRef.current.targetZoom + direction));
      canvas.parentElement?.style.setProperty("--scene-zoom", String(viewRef.current.targetZoom));
    }

    resize();
    canvas.addEventListener("pointerdown", handlePointerDown);
    canvas.addEventListener("pointermove", handlePointerMove);
    canvas.addEventListener("pointerup", handlePointerUp);
    canvas.addEventListener("pointercancel", handlePointerUp);
    canvas.addEventListener("wheel", handleWheel, { passive: false });
    window.addEventListener("resize", resize);
    animationId = window.requestAnimationFrame(draw);

    return () => {
      window.cancelAnimationFrame(animationId);
      canvas.removeEventListener("pointerdown", handlePointerDown);
      canvas.removeEventListener("pointermove", handlePointerMove);
      canvas.removeEventListener("pointerup", handlePointerUp);
      canvas.removeEventListener("pointercancel", handlePointerUp);
      canvas.removeEventListener("wheel", handleWheel);
      window.removeEventListener("resize", resize);
    };
  }, [catalog, onIssFound, onIssPosition, onStats, simClockRef]);

  return (
    <div className="sceneMount fallbackMount">
      <canvas ref={canvasRef} aria-label="Animated orbit map fallback" />
    </div>
  );
}

function ControlButton({ active, icon: Icon, label, onClick }) {
  return (
    <button className={`dockButton ${active ? "active" : ""}`} onClick={onClick} type="button">
      <Icon size={32} strokeWidth={active ? 2.4 : 1.9} />
      <span>{label}</span>
    </button>
  );
}

function TopButton({ icon: Icon, label, onClick, alert }) {
  return (
    <button className="topButton" onClick={onClick} type="button" aria-label={label}>
      <Icon size={23} />
      {alert ? <span className="alertDot" /> : null}
    </button>
  );
}

export function App() {
  const [catalog, setCatalog] = useState(null);
  const [mode, setMode] = useState("explore");
  const [paused, setPaused] = useState(false);
  const [speedIndex, setSpeedIndex] = useState(LIVE_SPEED_INDEX);
  const [layers, setLayers] = useState(layerDefaults);
  const [showLayers, setShowLayers] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [showAlerts, setShowAlerts] = useState(false);
  const [foundIss, setFoundIss] = useState(false);
  const [issPing, setIssPing] = useState(false);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(() => Number(window.localStorage.getItem("orbit-garden-best") ?? 0));
  const [soundOn, setSoundOn] = useState(() => window.localStorage.getItem("orbit-garden-sound") !== "off");
  const [panelOpen, setPanelOpen] = useState(() => window.localStorage.getItem("orbit-garden-panel") !== "closed");
  const [dockOpen, setDockOpen] = useState(() => window.localStorage.getItem("orbit-garden-dock") !== "closed");
  const [roundIndex, setRoundIndex] = useState(0);
  const [streak, setStreak] = useState(0);
  const [target, setTarget] = useState(null);
  const [deadline, setDeadline] = useState(null);
  const [chaseUntil, setChaseUntil] = useState(null);
  const [simNow, setSimNow] = useState(() => Date.now());
  const [decoyMsg, setDecoyMsg] = useState(null);
  const [inspect, setInspect] = useState(null);
  const [issUi, setIssUi] = useState({ x: 0, y: 0, visible: false });
  const [issStats, setIssStats] = useState({
    altitude: 418,
    speed: 7.66,
    heading: "NE",
    hint: "Loading the orbital feed...",
  });

  const speed = speeds[speedIndex];
  const remainingSeconds = deadline === null ? null : Math.max(0, Math.floor((deadline - simNow) / 1000));
  const expired = mode === "challenge" && !foundIss && deadline !== null && simNow >= deadline;

  // The scene advances this clock; the timer and shadow math read from it.
  const simClockRef = useRef(new Date());

  // Scene effects depend on these callbacks; refs keep them referentially stable
  // so the WebGL scene is built once per catalog instead of once per render.
  const foundIssRef = useRef(false);
  const expiredRef = useRef(false);
  const modeRef = useRef(mode);
  const streakRef = useRef(0);
  const deadlineRef = useRef(null);
  const roundStartRef = useRef(null);
  const catalogRef = useRef(null);
  const pingTimeoutRef = useRef(null);
  const advanceTimeoutRef = useRef(null);
  const decoyTimeoutRef = useRef(null);
  const inspectTimeoutRef = useRef(null);
  const nextRoundRef = useRef(null);

  useEffect(() => {
    foundIssRef.current = foundIss;
    expiredRef.current = expired;
    modeRef.current = mode;
    catalogRef.current = catalog;
  });

  useEffect(() => () => {
    window.clearTimeout(pingTimeoutRef.current);
    window.clearTimeout(advanceTimeoutRef.current);
    window.clearTimeout(decoyTimeoutRef.current);
    window.clearTimeout(inspectTimeoutRef.current);
  }, []);

  function startRound(index) {
    const cat = catalogRef.current;
    if (!cat) return;
    const nextTarget = cat.targets[index % cat.targets.length];
    setTarget(nextTarget);
    const from = simClockRef.current;
    const entry = findNextShadowEntry(nextTarget, from);
    let deadlineMs = entry ? entry.getTime() : from.getTime() + 8 * 60000;
    // If the target is about to hit the shadow, play the following lit pass.
    if (deadlineMs - from.getTime() < 30000) {
      const following = findNextShadowEntry(nextTarget, new Date(deadlineMs + 60000));
      if (following) deadlineMs = following.getTime();
    }
    setDeadline(deadlineMs);
    deadlineRef.current = deadlineMs;
    roundStartRef.current = from.getTime();
    setSimNow(from.getTime());
  }

  function nextRound() {
    foundIssRef.current = false;
    setFoundIss(false);
    setChaseUntil(null);
    setSpeedIndex(LIVE_SPEED_INDEX);
    setRoundIndex((value) => {
      const next = value + 1;
      startRound(next);
      return next;
    });
  }
  nextRoundRef.current = nextRound;

  const handleIssFound = useCallback(() => {
    if (foundIssRef.current || expiredRef.current) return;
    foundIssRef.current = true;
    setFoundIss(true);
    sound.playLock();
    sound.setProximity(0);
    setChaseUntil(Date.now() + 4200);
    if (modeRef.current === "challenge") {
      const total = (deadlineRef.current ?? 0) - (roundStartRef.current ?? 0);
      const remaining = Math.max(0, (deadlineRef.current ?? 0) - simClockRef.current.getTime());
      const fraction = total > 0 ? Math.min(1, remaining / total) : 0.5;
      const multiplier = 1 + 0.25 * streakRef.current;
      setScore((value) => value + Math.round((400 + 1200 * fraction) * multiplier));
      streakRef.current += 1;
      setStreak((value) => value + 1);
      window.clearTimeout(advanceTimeoutRef.current);
      advanceTimeoutRef.current = window.setTimeout(() => nextRoundRef.current?.(), 4800);
    } else {
      setScore((value) => value + 200);
    }
  }, []);

  const handleDecoyHit = useCallback(({ name }) => {
    if (modeRef.current !== "challenge" || foundIssRef.current || expiredRef.current) return;
    sound.playDecoy();
    setScore((value) => Math.max(0, value - 150));
    streakRef.current = 0;
    setStreak(0);
    setDecoyMsg(`${name} — wrong bird. −150 pts.`);
    window.clearTimeout(decoyTimeoutRef.current);
    decoyTimeoutRef.current = window.setTimeout(() => setDecoyMsg(null), 3200);
  }, []);

  const handleInspect = useCallback((info) => {
    setInspect(info);
    window.clearTimeout(inspectTimeoutRef.current);
    inspectTimeoutRef.current = window.setTimeout(() => setInspect(null), 6000);
  }, []);

  const handleProximity = useCallback((value) => {
    sound.setProximity(value);
  }, []);

  const handleIssPosition = useCallback((next) => {
    if (!Number.isFinite(next.x) || !Number.isFinite(next.y)) return;
    setIssUi((prev) => {
      if (
        prev.visible === next.visible &&
        Math.abs(prev.x - next.x) < 0.75 &&
        Math.abs(prev.y - next.y) < 0.75
      ) {
        return prev;
      }
      return next;
    });
  }, []);

  useEffect(() => {
    let active = true;
    loadOrbitCatalog().then((nextCatalog) => {
      if (!active) return;
      setCatalog(nextCatalog);
      catalogRef.current = nextCatalog;
      const first = nextCatalog.targets[0];
      setTarget(first);
      const entry = findNextShadowEntry(first, simClockRef.current);
      const deadlineMs = entry ? entry.getTime() : null;
      setDeadline(deadlineMs);
      deadlineRef.current = deadlineMs;
      roundStartRef.current = simClockRef.current.getTime();
    });
    return () => {
      active = false;
    };
  }, []);

  // The scene advances the sim clock every frame; sample it for the countdown.
  useEffect(() => {
    const interval = window.setInterval(() => setSimNow(simClockRef.current.getTime()), 250);
    return () => window.clearInterval(interval);
  }, []);

  // In explore mode the countdown is ambient info: when the target actually
  // crosses into shadow, roll over to its next crossing.
  useEffect(() => {
    if (!target || mode === "challenge" || (deadline !== null && simNow < deadline)) return;
    const entry = findNextShadowEntry(target, new Date(simNow + 1000));
    const deadlineMs = entry ? entry.getTime() : null;
    if (deadlineMs === deadline) return;
    setDeadline(deadlineMs);
    deadlineRef.current = deadlineMs;
  }, [deadline, mode, simNow, target]);

  useEffect(() => {
    sound.setEnabled(soundOn);
    window.localStorage.setItem("orbit-garden-sound", soundOn ? "on" : "off");
  }, [soundOn]);

  useEffect(() => {
    window.localStorage.setItem("orbit-garden-panel", panelOpen ? "open" : "closed");
  }, [panelOpen]);

  useEffect(() => {
    window.localStorage.setItem("orbit-garden-dock", dockOpen ? "open" : "closed");
  }, [dockOpen]);

  const prevExpiredRef = useRef(false);
  useEffect(() => {
    if (expired && !prevExpiredRef.current) {
      sound.playExpire();
      sound.setProximity(0);
    }
    prevExpiredRef.current = expired;
  }, [expired]);

  useEffect(() => {
    if (mode !== "challenge") {
      window.clearTimeout(advanceTimeoutRef.current);
      sound.setProximity(0);
    }
  }, [mode]);

  useEffect(() => {
    if (score > best) {
      setBest(score);
      window.localStorage.setItem("orbit-garden-best", String(score));
    }
  }, [best, score]);

  const statusText = useMemo(() => {
    if (!catalog) return "Syncing orbit feed";
    return catalog.source === "live" ? "Live CelesTrak feed" : "Demo orbit mode";
  }, [catalog]);

  function cycleSpeed(forward = true) {
    setSpeedIndex((value) => {
      if (forward) return Math.min(speeds.length - 1, value + 1);
      return Math.max(0, value - 1);
    });
  }

  function resetChallenge() {
    window.clearTimeout(advanceTimeoutRef.current);
    foundIssRef.current = false;
    setFoundIss(false);
    setStreak(0);
    streakRef.current = 0;
    setRoundIndex(0);
    setChaseUntil(null);
    setPaused(false);
    // Rounds always start at real-time speed; at 600x a sunlit window would
    // evaporate in seconds.
    setSpeedIndex(LIVE_SPEED_INDEX);
    setMode("challenge");
    startRound(0);
  }

  function pingIssTag() {
    setShowSearch(false);
    setIssPing(true);
    if (pingTimeoutRef.current) window.clearTimeout(pingTimeoutRef.current);
    pingTimeoutRef.current = window.setTimeout(() => setIssPing(false), 2600);
  }

  function pauseSimulation() {
    setPaused(true);
  }

  function goLive() {
    setSpeedIndex(LIVE_SPEED_INDEX);
    setPaused(false);
  }

  function handleShellPointerDown() {
    if (soundOn) sound.startAmbient();
  }

  function captureScene() {
    const canvas = document.querySelector(".sceneMount canvas");
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = "orbit-garden.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  const targetShort = target?.short ?? "ISS";
  const targetName = targetLabel(target);

  return (
    <main className="appShell" onPointerDown={handleShellPointerDown}>
      <div className="spaceGlow" />
      {catalog ? (
        <OrbitScene
          catalog={catalog}
          layers={layers}
          paused={paused}
          speed={speed}
          mode={mode}
          target={target}
          chaseUntil={chaseUntil}
          simClockRef={simClockRef}
          onIssFound={handleIssFound}
          onIssPosition={handleIssPosition}
          onStats={setIssStats}
          onDecoyHit={handleDecoyHit}
          onInspect={handleInspect}
          onProximity={handleProximity}
        />
      ) : (
        <div className="loadingScene">
          <Radar size={42} />
          <span>Preparing orbital layer</span>
        </div>
      )}

      <header className="brandBar">
        <div className="brandMark">
          <span className="orbitIcon"><Orbit size={30} /></span>
          <span className="brandName">ORBIT <b>GARDEN</b></span>
          <span className="betaPill">BETA</span>
        </div>
        <nav className="topActions" aria-label="Utility actions">
          <TopButton icon={Search} label="Search satellites" onClick={() => setShowSearch((value) => !value)} />
          <TopButton icon={Bell} label="Alerts" alert={!showAlerts} onClick={() => setShowAlerts((value) => !value)} />
          <TopButton
            icon={soundOn ? Volume2 : VolumeX}
            label={soundOn ? "Mute sound" : "Unmute sound"}
            onClick={() => setSoundOn((value) => !value)}
          />
          <TopButton icon={HelpCircle} label="Help" onClick={() => setShowHelp((value) => !value)} />
          <TopButton icon={Settings} label="Settings" onClick={() => setShowLayers((value) => !value)} />
        </nav>
      </header>

      {!panelOpen ? (
        <button
          className="panelRestore"
          onClick={() => setPanelOpen(true)}
          type="button"
          aria-label="Show mission panel"
        >
          <PanelLeftOpen size={19} />
        </button>
      ) : null}

      <section className={`leftPanel ${panelOpen ? "" : "closed"}`} aria-label="Mission panel">
        <div className="modeTabs">
          <button className={mode === "explore" ? "selected" : ""} onClick={() => setMode("explore")} type="button">
            <Radar size={26} />
            Explore
          </button>
          <button className={mode === "challenge" ? "selected" : ""} onClick={resetChallenge} type="button">
            <Crosshair size={26} />
            Challenge
          </button>
          <button className={mode === "learn" ? "selected" : ""} onClick={() => setMode("learn")} type="button">
            <BookOpen size={26} />
            Learn
          </button>
        </div>

        <div className="challengeCard">
          <button
            className="panelCollapse"
            onClick={() => setPanelOpen(false)}
            type="button"
            aria-label="Hide mission panel"
          >
            <PanelLeftClose size={15} />
          </button>
          <div className="statusLine">
            <CircleDot size={18} />
            <span>
              {mode === "learn"
                ? "Learning layer"
                : foundIss
                  ? `${targetShort} locked`
                  : expired
                    ? "Signal lost"
                    : mode === "challenge"
                      ? `Round ${roundIndex + 1}${streak > 0 ? ` · streak ${streak}` : ""}`
                      : "Challenge ready"}
            </span>
          </div>
          <h1>
            {mode === "learn"
              ? "A living map of low Earth orbit."
              : foundIss
                ? mode === "challenge"
                  ? `${targetShort} locked. Next target incoming…`
                  : `${targetShort} locked. Keep the orbit moving.`
                : expired
                  ? `Too late. ${targetName} slipped into Earth's shadow.`
                  : `Find ${targetShort === "ISS" ? "the ISS" : targetName} before it crosses the night side.`}
          </h1>

          <div className="metricGrid">
            <div>
              <span>Score</span>
              <strong>{score.toLocaleString()}</strong>
              <small>PTS · BEST {best.toLocaleString()}</small>
            </div>
            <div>
              <span>Night side in</span>
              <strong className={!foundIss && remainingSeconds !== null && remainingSeconds < 60 ? "hot" : ""}>
                <span key={remainingSeconds} className="tickValue">
                  {formatClock(remainingSeconds)}
                </span>
              </strong>
              <small>MIN:SEC</small>
            </div>
          </div>

          <div className="hintBlock">
            <div>
              <span>Target hint</span>
              <p>
                {decoyMsg ??
                  (foundIss
                    ? `Nice lock. Riding along with ${targetShort === "ISS" ? "the ISS" : targetName}.`
                    : expired
                      ? "The pass window closed. Retry for a fresh sunlit pass."
                      : issStats.hint)}
              </p>
            </div>
            <div className="compass">
              <span>{issStats.heading}</span>
              <Navigation2
                size={17}
                style={{ transform: `rotate(${{ NE: 45, SE: 135, SW: 225, NW: 315 }[issStats.heading] ?? 45}deg)` }}
              />
            </div>
          </div>

          {expired ? (
            <button className="retryButton" onClick={resetChallenge} type="button">
              <Crosshair size={16} />
              Retry challenge
            </button>
          ) : null}

          <div className="milestone">
            <div>
              <span>Next milestone</span>
              <b>{score < 2000 ? "2,000 PTS" : "4,000 PTS"}</b>
            </div>
            <div className="progressTrack">
              <span style={{ width: `${Math.min(100, (score / 4000) * 100)}%` }} />
            </div>
          </div>
        </div>
      </section>

      {issUi.visible ? (
        <>
          <div
            className="issReticle"
            style={{ left: issUi.x, top: issUi.y }}
            aria-hidden="true"
          >
            <i /><i /><i /><i />
          </div>
          <button
            className={`issTag ${foundIss ? "found" : ""} ${issPing ? "ping" : ""}`}
            style={{
              left: Math.min(Math.max(issUi.x + 58, 96), window.innerWidth - 170),
              top: Math.min(Math.max(issUi.y - 66, 90), window.innerHeight - 300),
            }}
            onClick={handleIssFound}
            type="button"
          >
            <strong>{targetShort}</strong>
            <span><b>ALT</b> {Math.round(issStats.altitude)} km</span>
            <span><b>VEL</b> {issStats.speed.toFixed(2)} km/s</span>
          </button>
        </>
      ) : null}

      {inspect ? (
        <div
          className="inspectCard"
          style={{
            left: Math.min(Math.max(inspect.x, 90), window.innerWidth - 190),
            top: Math.min(Math.max(inspect.y, 90), window.innerHeight - 240),
          }}
        >
          <strong>{inspect.name}</strong>
          <span><b>ALT</b> {Math.round(inspect.altitude)} km</span>
          <span><b>VEL</b> {inspect.speed.toFixed(2)} km/s</span>
          <span><b>INC</b> {inspect.inclination.toFixed(1)}°</span>
        </div>
      ) : null}

      {showSearch ? (
        <aside className="floatPanel searchPanel">
          <span>Quick search</span>
          <button onClick={pingIssTag} type="button">International Space Station</button>
          <button onClick={() => setLayers((value) => ({ ...value, starlink: true }))} type="button">
            Starlink constellation
          </button>
          <button onClick={() => setMode("learn")} type="button">Orbital layers guide</button>
        </aside>
      ) : null}

      {showLayers ? (
        <aside className="floatPanel layerPanel">
          <span>Layers</span>
          {Object.entries({
            starlink: "Starlink shell",
            issTrail: "ISS trail",
            night: "Night side",
            atmosphere: "Atmosphere glow",
          }).map(([key, label]) => (
            <label key={key}>
              <input
                type="checkbox"
                checked={layers[key]}
                onChange={() => setLayers((value) => ({ ...value, [key]: !value[key] }))}
              />
              {label}
            </label>
          ))}
        </aside>
      ) : null}

      {showAlerts ? (
        <aside className="floatPanel alertsPanel">
          <span>Alerts</span>
          <button
            onClick={() => {
              setShowAlerts(false);
              resetChallenge();
            }}
            type="button"
          >
            <Crosshair size={16} />
            Sunlit pass in progress — start the night-side challenge
          </button>
        </aside>
      ) : null}

      {showHelp ? (
        <aside className="floatPanel helpPanel">
          <span>How to play</span>
          <p>
            Click the target satellite or its gold label before it crosses into Earth's real shadow —
            the countdown is the actual time until eclipse.
          </p>
          <p>Bright Starlink beacons are decoys in challenge mode. In explore mode, click any dot to inspect it.</p>
        </aside>
      ) : null}

      <section className="learnStrip" data-visible={mode === "learn"}>
        <Sparkles size={18} />
        <p>
          Starlink lives in low Earth orbit, roughly 540 km up. The ISS orbits lower, around 400 km,
          moving fast enough to circle Earth about every 90 minutes.
        </p>
      </section>

      <footer className={`controlDock ${dockOpen ? "" : "closed"}`} aria-label="Simulation controls">
        <button
          className="dockHandle"
          onClick={() => setDockOpen((value) => !value)}
          type="button"
          aria-label={dockOpen ? "Hide controls" : "Show controls"}
        >
          {dockOpen ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
        </button>
        <ControlButton active={!paused && speed === 1} icon={paused ? Play : CircleDot} label={paused ? "Resume" : "Live"} onClick={goLive} />
        <ControlButton active={paused} icon={Pause} label="Pause" onClick={pauseSimulation} />
        <ControlButton active={speed > 1} icon={FastForward} label={speed > 1 ? `${speed}x` : "Fast forward"} onClick={() => cycleSpeed(true)} />
        <ControlButton active={speed < 0} icon={Rewind} label={speed < 0 ? `${Math.abs(speed)}x rev` : "Rewind"} onClick={() => cycleSpeed(false)} />
        <ControlButton icon={Camera} label="Screenshot" onClick={captureScene} />
        <ControlButton active={showLayers} icon={Layers} label="Layers" onClick={() => setShowLayers((value) => !value)} />
      </footer>

      <div className="sourceChip">
        <Gauge size={15} />
        <span>{statusText}</span>
        <b>{catalog?.starlinks.length.toLocaleString() ?? "0"} objects</b>
      </div>
    </main>
  );
}
