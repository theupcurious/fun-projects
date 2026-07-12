import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import {
  Bell,
  BookOpen,
  Camera,
  CircleDot,
  Crosshair,
  FastForward,
  Gauge,
  HelpCircle,
  Layers,
  Navigation2,
  Orbit,
  Pause,
  Play,
  Radar,
  Rewind,
  Search,
  Settings,
  Sparkles,
} from "lucide-react";
import {
  headingBetween,
  layerDefaults,
  loadOrbitCatalog,
  locationHint,
  propagateSatellite,
  sampleOrbitTrack,
} from "./orbit-data.js";

const speeds = [-600, -60, -10, 1, 10, 60, 600];
const LIVE_SPEED_INDEX = 3;
const CHALLENGE_SECONDS = 48;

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
  onIssPosition,
  onIssFound,
  onStats,
}) {
  const mountRef = useRef(null);
  const [fallback, setFallback] = useState(false);
  const stateRef = useRef({ paused, speed, layers, mode });

  useEffect(() => {
    stateRef.current = { paused, speed, layers, mode };
  }, [paused, speed, layers, mode]);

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

    const group = new THREE.Group();
    group.position.set(0.72, -1.08, -0.18);
    group.rotation.x = -0.56;
    group.rotation.y = -0.3;
    group.rotation.z = -0.22;
    group.scale.setScalar(1.22);
    scene.add(group);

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

    const sunlight = new THREE.DirectionalLight("#fff1cf", 4.3);
    sunlight.position.set(6.4, 1.35, 3.1);
    scene.add(sunlight);
    const ambient = new THREE.AmbientLight("#6ef7f2", 0.17);
    scene.add(ambient);

    const sunGlowTexture = makeGlowTexture();
    if (sunGlowTexture) {
      const sun = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: sunGlowTexture,
          color: "#ffc65c",
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      sun.position.set(5.45, 0.35, -1.15);
      sun.scale.set(4.2, 4.2, 1);
      scene.add(sun);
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
    const bumpTexture = textureLoader.load("/assets/earth-topology.png");

    const earth = new THREE.Mesh(
      new THREE.SphereGeometry(2.2, 96, 96),
      new THREE.MeshPhongMaterial({
        map: dayTexture,
        bumpMap: bumpTexture,
        bumpScale: 0.04,
        emissiveMap: nightTexture,
        emissive: new THREE.Color("#ffdba4"),
        emissiveIntensity: 1.2,
        specular: new THREE.Color("#1c2f38"),
        shininess: 14,
      }),
    );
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

    const atmosphere = new THREE.Mesh(
      new THREE.SphereGeometry(2.26, 96, 96),
      new THREE.MeshBasicMaterial({
        color: "#66e9ff",
        transparent: true,
        opacity: 0.2,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
      }),
    );
    group.add(atmosphere);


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

    // The trail is the ISS's actual sampled track for the next orbit, not a decorative ring.
    const issTrailGeometry = new THREE.BufferGeometry();
    const issTrail = new THREE.Line(
      issTrailGeometry,
      new THREE.LineBasicMaterial({
        color: "#ffbd57",
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
      }),
    );
    issTrail.frustumCulled = false;
    group.add(issTrail);

    function updateIssTrail(now) {
      const track = sampleOrbitTrack(catalog.iss, now);
      issTrailGeometry.setFromPoints(track.map((point) => new THREE.Vector3(point.x, point.y, point.z)));
    }

    const starlinkGeometry = new THREE.SphereGeometry(0.014, 8, 8);
    const starlinkMaterial = new THREE.MeshBasicMaterial({
      color: "#39fff1",
      transparent: true,
      opacity: 0.94,
    });
    const starlinks = new THREE.InstancedMesh(
      starlinkGeometry,
      starlinkMaterial,
      Math.max(catalog.starlinks.length, 1),
    );
    group.add(starlinks);

    const dummy = new THREE.Object3D();
    const issGroup = new THREE.Group();
    const issBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.055, 0.06),
      new THREE.MeshStandardMaterial({ color: "#f8fbff", emissive: "#ffffff", emissiveIntensity: 0.5 }),
    );
    const panelMat = new THREE.MeshStandardMaterial({
      color: "#1a3146",
      emissive: "#2f8bff",
      emissiveIntensity: 0.55,
      roughness: 0.3,
    });
    const leftPanel = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.012, 0.075), panelMat);
    const rightPanel = leftPanel.clone();
    leftPanel.position.x = -0.18;
    rightPanel.position.x = 0.18;
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.14, 0.008, 12, 48),
      new THREE.MeshBasicMaterial({ color: "#ffb34e", transparent: true, opacity: 0.95 }),
    );
    halo.rotation.x = Math.PI / 2;
    issGroup.add(issBody, leftPanel, rightPanel, halo);
    group.add(issGroup);

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const clock = new THREE.Clock();
    const simTime = { value: new Date() };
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
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }

    function updateSatellitePositions(now) {
      const iss = propagateSatellite(catalog.iss, now);
      if (iss) {
        issSnapshot = iss;
        issGroup.position.set(iss.vector.x, iss.vector.y, iss.vector.z);
        issGroup.lookAt(0, 0, 0);
        issGroup.scale.setScalar(stateRef.current.mode === "challenge" ? 2.1 : 1.75);
        const ahead = propagateSatellite(catalog.iss, new Date(now.getTime() + 1000));
        const heading = headingBetween(iss, ahead);
        onStats({
          lat: iss.lat,
          lon: iss.lon,
          altitude: iss.altitude,
          speed: iss.speed,
          heading,
          hint: locationHint(iss.lat, iss.lon, heading),
        });
      }

      const visibleStarlinks = catalog.starlinks;
      visibleStarlinks.forEach((item, index) => {
        const position = propagateSatellite(item, now);
        if (!position) {
          dummy.position.set(0, -20, 0);
        } else {
          dummy.position.set(position.vector.x, position.vector.y, position.vector.z);
        }
        dummy.scale.setScalar(index % 11 === 0 ? 1.8 : 1);
        dummy.updateMatrix();
        starlinks.setMatrixAt(index, dummy.matrix);
      });
      starlinks.instanceMatrix.needsUpdate = true;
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

      onIssPosition({ x, y, visible: projected.z < 1 && onScreen && !occluded });
    }

    function animate() {
      const delta = clock.getDelta();
      const current = stateRef.current;
      if (!current.paused) {
        simTime.value = new Date(simTime.value.getTime() + delta * 1000 * current.speed);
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
      starlinkRings.visible = current.layers.starlink;
      issTrail.visible = current.layers.issTrail;
      halo.scale.setScalar(1 + Math.sin(elapsed * 4) * 0.08);
      clouds.rotation.y += delta * 0.0045;

      if (elapsed - lastSatUpdate > 0.55) {
        updateSatellitePositions(simTime.value);
        lastSatUpdate = elapsed;
      }

      if (elapsed - lastTrailUpdate > 4) {
        updateIssTrail(simTime.value);
        lastTrailUpdate = elapsed;
      }

      projectIss();
      renderer.render(scene, camera);
      animationId = window.requestAnimationFrame(animate);
    }

    function testIssHit(event) {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(issGroup.children, true);
      return hits.length > 0;
    }

    function handlePointerDown(event) {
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
      if (!drag.moved && testIssHit(event)) onIssFound();
    }

    function handleWheel(event) {
      event.preventDefault();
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
    updateSatellitePositions(simTime.value);
    updateIssTrail(simTime.value);
    animate();

    return () => {
      window.cancelAnimationFrame(animationId);
      window.removeEventListener("resize", updateSize);
      renderer.domElement.removeEventListener("pointerdown", handlePointerDown);
      renderer.domElement.removeEventListener("pointermove", handlePointerMove);
      renderer.domElement.removeEventListener("pointerup", handlePointerUp);
      renderer.domElement.removeEventListener("pointercancel", handlePointerUp);
      renderer.domElement.removeEventListener("wheel", handleWheel);
      renderer.dispose();
      issTrailGeometry.dispose();
      dayTexture.dispose();
      nightTexture.dispose();
      cloudsTexture.dispose();
      bumpTexture.dispose();
      sunGlowTexture?.dispose();
      mount.removeChild(renderer.domElement);
    };
  }, [catalog, onIssFound, onIssPosition, onStats]);

  if (fallback) {
    return (
      <FallbackScene
        catalog={catalog}
        layers={layers}
        paused={paused}
        speed={speed}
        mode={mode}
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
  onIssPosition,
  onIssFound,
  onStats,
}) {
  const canvasRef = useRef(null);
  const refs = useRef({ paused, speed, layers, mode });
  const viewRef = useRef({ rotation: -0.18, zoom: 1, targetZoom: 1, offsetX: 0, offsetY: 0 });

  useEffect(() => {
    refs.current = { paused, speed, layers, mode };
  }, [paused, speed, layers, mode]);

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
    const simTime = { value: new Date() };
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
        simTime.value = new Date(simTime.value.getTime() + delta * 1000 * current.speed);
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

      const iss = propagateSatellite(catalog.iss, simTime.value);
      if (iss) {
        if (nowMs - lastStatsUpdate > 550) {
          const ahead = propagateSatellite(catalog.iss, new Date(simTime.value.getTime() + 1000));
          const heading = headingBetween(iss, ahead);
          onStats({
            lat: iss.lat,
            lon: iss.lon,
            altitude: iss.altitude,
            speed: iss.speed,
            heading,
            hint: locationHint(iss.lat, iss.lon, heading),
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
  }, [catalog, onIssFound, onIssPosition, onStats]);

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
  const [challengeStartedAt, setChallengeStartedAt] = useState(() => Date.now());
  const [timerNow, setTimerNow] = useState(() => Date.now());
  const [pauseStartedAt, setPauseStartedAt] = useState(null);
  const [issUi, setIssUi] = useState({ x: 0, y: 0, visible: false });
  const [issStats, setIssStats] = useState({
    altitude: 418,
    speed: 7.66,
    heading: "NE",
    hint: "Loading the orbital feed...",
  });

  const speed = speeds[speedIndex];
  const timer = Math.max(0, CHALLENGE_SECONDS - Math.floor((timerNow - challengeStartedAt) / 1000));
  const displayTimer = mode === "challenge" ? timer : CHALLENGE_SECONDS;
  const expired = mode === "challenge" && !foundIss && timer === 0;

  // Scene effects depend on these callbacks; refs keep them referentially stable
  // so the WebGL scene is built once per catalog instead of once per render.
  const foundIssRef = useRef(false);
  const displayTimerRef = useRef(CHALLENGE_SECONDS);
  const expiredRef = useRef(false);
  const pingTimeoutRef = useRef(null);

  useEffect(() => {
    foundIssRef.current = foundIss;
    displayTimerRef.current = displayTimer;
    expiredRef.current = expired;
  });

  useEffect(() => () => {
    if (pingTimeoutRef.current) window.clearTimeout(pingTimeoutRef.current);
  }, []);

  const handleIssFound = useCallback(() => {
    if (foundIssRef.current || expiredRef.current) return;
    foundIssRef.current = true;
    setFoundIss(true);
    setScore((value) => value + Math.max(400, displayTimerRef.current * 22));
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
      if (active) setCatalog(nextCatalog);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (paused || mode !== "challenge" || foundIss || expired) return undefined;
    const interval = window.setInterval(() => {
      setTimerNow(Date.now());
    }, 250);
    return () => window.clearInterval(interval);
  }, [expired, foundIss, mode, paused]);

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
    foundIssRef.current = false;
    setFoundIss(false);
    setChallengeStartedAt(Date.now());
    setTimerNow(Date.now());
    setPauseStartedAt(null);
    setPaused(false);
    setMode("challenge");
  }

  function pingIssTag() {
    setShowSearch(false);
    setIssPing(true);
    if (pingTimeoutRef.current) window.clearTimeout(pingTimeoutRef.current);
    pingTimeoutRef.current = window.setTimeout(() => setIssPing(false), 2600);
  }

  function pauseSimulation() {
    if (!paused) setPauseStartedAt(Date.now());
    setPaused(true);
  }

  function resumeSimulation() {
    if (paused && pauseStartedAt) {
      const pausedFor = Date.now() - pauseStartedAt;
      setChallengeStartedAt((value) => value + pausedFor);
    }
    setTimerNow(Date.now());
    setPauseStartedAt(null);
    setPaused(false);
  }

  function goLive() {
    setSpeedIndex(LIVE_SPEED_INDEX);
    resumeSimulation();
  }

  function captureScene() {
    const canvas = document.querySelector(".sceneMount canvas");
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = "orbit-garden.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  return (
    <main className="appShell">
      <div className="spaceGlow" />
      {catalog ? (
        <OrbitScene
          catalog={catalog}
          layers={layers}
          paused={paused}
          speed={speed}
          mode={mode}
          onIssFound={handleIssFound}
          onIssPosition={handleIssPosition}
          onStats={setIssStats}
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
          <TopButton icon={HelpCircle} label="Help" onClick={() => setShowHelp((value) => !value)} />
          <TopButton icon={Settings} label="Settings" onClick={() => setShowLayers((value) => !value)} />
        </nav>
      </header>

      <section className="leftPanel" aria-label="Mission panel">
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
          <div className="statusLine">
            <CircleDot size={18} />
            <span>
              {mode === "learn"
                ? "Learning layer"
                : foundIss
                  ? "ISS locked"
                  : expired
                    ? "Signal lost"
                    : "Challenge active"}
            </span>
          </div>
          <h1>
            {mode === "learn"
              ? "A living map of low Earth orbit."
              : foundIss
                ? "ISS locked. Keep the orbit moving."
                : expired
                  ? "Time's up. The ISS slipped into the night side."
                  : "Find the ISS before it crosses the night side."}
          </h1>

          <div className="metricGrid">
            <div>
              <span>Score</span>
              <strong>{score.toLocaleString()}</strong>
              <small>PTS</small>
            </div>
            <div>
              <span>Time remaining</span>
              <strong className={!foundIss ? "hot" : ""}>00:{String(displayTimer).padStart(2, "0")}</strong>
              <small>SEC</small>
            </div>
          </div>

          <div className="hintBlock">
            <div>
              <span>Target hint</span>
              <p>
                {foundIss
                  ? "Nice lock. The ISS marker is highlighted in gold."
                  : expired
                    ? "The pass window closed. Run a fresh 48-second sweep."
                    : issStats.hint}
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
            <strong>ISS</strong>
            <span><b>ALT</b> {Math.round(issStats.altitude)} km</span>
            <span><b>VEL</b> {issStats.speed.toFixed(2)} km/s</span>
          </button>
        </>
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
            ISS pass window open — start the 48s challenge
          </button>
        </aside>
      ) : null}

      {showHelp ? (
        <aside className="floatPanel helpPanel">
          <span>How to play</span>
          <p>Click the gold ISS marker in the 3D scene or its floating label before the timer runs down.</p>
          <p>Use layers to reveal the Starlink shell, orbit trails, and the night side of Earth.</p>
        </aside>
      ) : null}

      <section className="learnStrip" data-visible={mode === "learn"}>
        <Sparkles size={18} />
        <p>
          Starlink lives in low Earth orbit, roughly 540 km up. The ISS orbits lower, around 400 km,
          moving fast enough to circle Earth about every 90 minutes.
        </p>
      </section>

      <footer className="controlDock" aria-label="Simulation controls">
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
