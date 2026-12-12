import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  STORES,
  STORE_MAP,
  PARK_ENTRANCES,
  STREET_EDGES,
  STREET_WAYPOINTS,
  type ParkEntrance,
  type StoreNode,
} from '../data/oilFactoryData';
import { CHIMNEY_POSITION, constrainToPark, sitePosition } from '../data/parkSite';
import type {
  RouteResult,
  SimParams,
  SimulationSnapshot,
  StoreHourlyMetrics,
} from '../engine/simulation';
import {
  buildOilFactoryWorld,
  type SolidBoxObstacle,
  type SolidCircleObstacle,
} from '../scene/buildOilFactoryWorld';
import { locatePins, StreetPins } from './StreetPins';
import { createBurgerMascot } from '../scene/createBurgerMascot';
import { createOutdoorSky } from '../scene/outdoorSky';
import {
  createContactAOTexture,
  createSignTexture,
  createWoodPlanksPBR,
} from '../scene/textures';

export type CameraPreset = 'overview' | 'factory' | 'wall' | 'silos' | 'tanks' | 'chimney' | 'west_alley' | 'miyou';

export interface SceneLayers {
  heatmap: boolean;
  crowd: boolean;
  labels: boolean;
  interventions: boolean;
}

interface OilFactorySceneProps {
  street: { shop: { id: string }; aerial: boolean } | null;
  onShopClick: (id: string) => void;
  snapshot: SimulationSnapshot;
  /** Supports fractional hours like 17.0, 18.5 (18:30), 20.5 (20:30) for exact photographic lighting */
  displayHour: number;
  viewMode: 'baseline' | 'simulated';
  selectedStoreId: string | null;
  onSelectStore: (id: string | null) => void;
  activeRoute: RouteResult | null;
  layers: SceneLayers;
  droneCruise: boolean;
  onCancelDroneCruise: () => void;
  cameraPresetRequest: { preset: CameraPreset; seq: number } | null;
  focusStoreRequest: { storeId: string; seq: number } | null;
  customGlbUrl?: string | null;
  /** Street-level Burger Mascot roaming mode */
  roamMode?: boolean;
  firstPerson?: boolean;
  pauseRoamInput?: boolean;
  autoWalkRequest?: { seq: number } | null;
  entranceWalkRequest?: { entrance: ParkEntrance; seq: number } | null;
  teleportStoreRequest?: { storeId: string; seq: number } | null;
  onNearStoreChange?: (storeId: string | null) => void;
  onAutoWalkArrived?: (storeId: string) => void;
}

interface ProjectedLabel {
  id: string;
  code: string;
  shortName: string;
  x: number;
  y: number;
  visible: boolean;
  status: StoreHourlyMetrics['status'];
  zone: StoreNode['zone'];
  waitMins: number;
  entryRatePct: number;
  isOpen: boolean;
}

interface LightingKeyframe {
  hour: number;
  skyTop: THREE.Color;
  skyHorizon: THREE.Color;
  sunGlow: THREE.Color;
  fog: THREE.Color;
  fogDensity: number;
  sunPos: THREE.Vector3;
  sunColor: THREE.Color;
  sunInt: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiInt: number;
  nightFactor: number;
  bloomStrength: number;
  exposure: number;
}

const LIGHTING_KEYFRAMES: LightingKeyframe[] = [
  {
    hour: 10,
    skyTop: new THREE.Color('#3b82c4'),
    skyHorizon: new THREE.Color('#c8e2f5'),
    sunGlow: new THREE.Color('#fff5d6'),
    fog: new THREE.Color('#b8d4ea'),
    fogDensity: 0.0010,
    sunPos: new THREE.Vector3(62, 68, 42),
    sunColor: new THREE.Color('#fff9ed'),
    sunInt: 2.3,
    hemiSky: new THREE.Color('#dbeafe'),
    hemiGround: new THREE.Color('#7c6758'),
    hemiInt: 1.05,
    nightFactor: 0.0,
    bloomStrength: 0.08,
    exposure: 1.06,
  },
  {
    hour: 14,
    skyTop: new THREE.Color('#2d72b8'),
    skyHorizon: new THREE.Color('#bfdcf2'),
    sunGlow: new THREE.Color('#fff8e1'),
    fog: new THREE.Color('#b4cfe6'),
    fogDensity: 0.00085,
    sunPos: new THREE.Vector3(24, 82, 48),
    sunColor: new THREE.Color('#fffaf0'),
    sunInt: 2.45,
    hemiSky: new THREE.Color('#e0f2fe'),
    hemiGround: new THREE.Color('#80695b'),
    hemiInt: 1.1,
    nightFactor: 0.0,
    bloomStrength: 0.08,
    exposure: 1.08,
  },
  {
    hour: 17,
    skyTop: new THREE.Color('#4b7bad'),
    skyHorizon: new THREE.Color('#c5d1d7'),
    sunGlow: new THREE.Color('#ffe1ba'),
    fog: new THREE.Color('#c3d1db'),
    fogDensity: 0.0012,
    sunPos: new THREE.Vector3(-74, 49, -26),
    sunColor: new THREE.Color('#fff0db'),
    sunInt: 2.15,
    hemiSky: new THREE.Color('#dce9f3'),
    hemiGround: new THREE.Color('#85857a'),
    hemiInt: 1.02,
    nightFactor: 0.08,
    bloomStrength: 0.05,
    exposure: 1.09,
  },
  {
    // 18:30 Blue Hour Dusk — pink-violet horizon, crisp red-brick detail + freshly lit neons!
    hour: 18.5,
    skyTop: new THREE.Color('#142047'),
    skyHorizon: new THREE.Color('#a45a7a'),
    sunGlow: new THREE.Color('#ff7b54'),
    fog: new THREE.Color('#6a7389'),
    fogDensity: 0.0018,
    sunPos: new THREE.Vector3(-82, 12, 22),
    sunColor: new THREE.Color('#ffd1a8'),
    sunInt: 1.1,
    hemiSky: new THREE.Color('#93c5fd'),
    hemiGround: new THREE.Color('#4b3536'),
    hemiInt: 0.78,
    nightFactor: 0.78,
    bloomStrength: 0.14,
    exposure: 1.12,
  },
  {
    // 20:30 Night Peak — rich cobalt night sky (NOT dead black), warm chimney uplights & vibrant neons!
    hour: 20.5,
    skyTop: new THREE.Color('#091024'),
    skyHorizon: new THREE.Color('#1d2745'),
    sunGlow: new THREE.Color('#3b4c78'),
    fog: new THREE.Color('#111930'),
    fogDensity: 0.002,
    sunPos: new THREE.Vector3(-35, 58, -32),
    sunColor: new THREE.Color('#93c5fd'),
    sunInt: 0.65,
    hemiSky: new THREE.Color('#7dd3fc'),
    hemiGround: new THREE.Color('#45302a'),
    hemiInt: 0.68,
    nightFactor: 1.0,
    bloomStrength: 0.22,
    exposure: 1.16,
  },
  {
    hour: 23,
    skyTop: new THREE.Color('#070c1c'),
    skyHorizon: new THREE.Color('#17203a'),
    sunGlow: new THREE.Color('#2c3a61'),
    fog: new THREE.Color('#0d1428'),
    fogDensity: 0.0022,
    sunPos: new THREE.Vector3(-25, 55, -36),
    sunColor: new THREE.Color('#93c5fd'),
    sunInt: 0.55,
    hemiSky: new THREE.Color('#60a5fa'),
    hemiGround: new THREE.Color('#3b2824'),
    hemiInt: 0.62,
    nightFactor: 1.0,
    bloomStrength: 0.22,
    exposure: 1.15,
  },
];

function sampleLighting(hour: number) {
  const kf = LIGHTING_KEYFRAMES;
  if (hour <= kf[0].hour) return kf[0];
  if (hour >= kf[kf.length - 1].hour) return kf[kf.length - 1];
  for (let i = 0; i < kf.length - 1; i++) {
    const a = kf[i];
    const b = kf[i + 1];
    if (hour >= a.hour && hour <= b.hour) {
      const t = (hour - a.hour) / (b.hour - a.hour);
      return {
        hour,
        skyTop: a.skyTop.clone().lerp(b.skyTop, t),
        skyHorizon: a.skyHorizon.clone().lerp(b.skyHorizon, t),
        sunGlow: a.sunGlow.clone().lerp(b.sunGlow, t),
        fog: a.fog.clone().lerp(b.fog, t),
        fogDensity: THREE.MathUtils.lerp(a.fogDensity, b.fogDensity, t),
        sunPos: a.sunPos.clone().lerp(b.sunPos, t),
        sunColor: a.sunColor.clone().lerp(b.sunColor, t),
        sunInt: THREE.MathUtils.lerp(a.sunInt, b.sunInt, t),
        hemiSky: a.hemiSky.clone().lerp(b.hemiSky, t),
        hemiGround: a.hemiGround.clone().lerp(b.hemiGround, t),
        hemiInt: THREE.MathUtils.lerp(a.hemiInt, b.hemiInt, t),
        nightFactor: THREE.MathUtils.lerp(a.nightFactor, b.nightFactor, t),
        bloomStrength: THREE.MathUtils.lerp(a.bloomStrength, b.bloomStrength, t),
        exposure: THREE.MathUtils.lerp(a.exposure, b.exposure, t),
      };
    }
  }
  return kf[2];
}

function siteCamera(point: [number, number, number], height: number, offset: [number, number, number]) {
  const [x, , z] = point;
  const pos: [number, number, number] = [x + offset[0], offset[1], z + offset[2]];
  const target: [number, number, number] = [x, height, z];
  return { pos, target };
}

const CAMERA_PRESETS: Record<
  CameraPreset,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  overview: { pos: [29, 490, 335], target: [24, 1, -65] },
  factory: siteCamera(STORE_MAP.S06.position, 6, [-42, 60, 156]),
  wall: siteCamera(STORE_MAP.S01.position, 2.98, [3.75, 2.7, -17.1]),
  silos: siteCamera(STORE_MAP.S05.position, 3, [-26, 15, 21]),
  tanks: siteCamera(STORE_MAP.S10.position, 6, [4, 4.8, 24]),
  chimney: siteCamera(CHIMNEY_POSITION, 22, [-24, 13, 76]),
  west_alley: siteCamera(STORE_MAP.S07.entrancePos, 2.35, [9.6, 2.9, 3.8]),
  miyou: siteCamera(STREET_WAYPOINTS.find(({ id }) => id === PARK_ENTRANCES.MIYOU_GATE.waypointId)!.pos, 2.7, [-13, 2.35, -4.2]),
};
const INITIAL_CAMERA = CAMERA_PRESETS.factory;
const SOUTH_SPAWN = sitePosition([616, 799], 0.12);
const ENTRANCE_FORWARD: Record<ParkEntrance, string> = {
  GATE: 'W_ZHUQUE',
  WEST_GATE: 'W_WEST_PLAZA',
  NORTH_GATE: 'W_NORTH_WALK',
  EAST_GATE: 'W_MIDEN_COURT',
  MIYOU_GATE: 'W_MIYOU_W_WALK',
  MIDEN_GATE: 'W_MIDEN_TURN',
};

interface CrowdAgent {
  edgeIdx: number;
  t: number;
  speed: number;
  dir: 1 | -1;
  laneOffset: number;
  isColdStream: boolean;
}

export const OilFactoryScene: React.FC<OilFactorySceneProps> = ({
  street,
  onShopClick,
  snapshot,
  displayHour,
  viewMode,
  selectedStoreId,
  onSelectStore,
  activeRoute,
  layers,
  droneCruise,
  onCancelDroneCruise,
  cameraPresetRequest,
  focusStoreRequest,
  customGlbUrl,
  roamMode = false,
  firstPerson = false,
  pauseRoamInput = false,
  autoWalkRequest = null,
  entranceWalkRequest = null,
  teleportStoreRequest = null,
  onNearStoreChange,
  onAutoWalkArrived,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const customModelGroupRef = useRef<THREE.Group | null>(null);
  const [labels, setLabels] = useState<ProjectedLabel[]>([]);

  const [pins, setPins] = useState<ReturnType<typeof locatePins>>([]);
  const streetRef = useRef(street);
  const shopClickRef = useRef(onShopClick);
  streetRef.current = street;
  shopClickRef.current = onShopClick;
  const snapshotRef = useRef(snapshot);
  const displayHourRef = useRef(displayHour);
  const viewModeRef = useRef(viewMode);
  const selectedIdRef = useRef(selectedStoreId);
  const layersRef = useRef(layers);
  const activeRouteRef = useRef(activeRoute);
  const droneCruiseRef = useRef(droneCruise);
  const onCancelCruiseRef = useRef(onCancelDroneCruise);
  const roamModeRef = useRef(roamMode);
  const firstPersonRef = useRef(firstPerson);
  const pauseRoamRef = useRef(pauseRoamInput);
  const onNearStoreRef = useRef(onNearStoreChange);
  const onAutoWalkArrivedRef = useRef(onAutoWalkArrived);

  snapshotRef.current = snapshot;
  displayHourRef.current = displayHour;
  viewModeRef.current = viewMode;
  selectedIdRef.current = selectedStoreId;
  layersRef.current = layers;
  activeRouteRef.current = activeRoute;
  droneCruiseRef.current = droneCruise;
  onCancelCruiseRef.current = onCancelDroneCruise;
  roamModeRef.current = roamMode;
  firstPersonRef.current = firstPerson;
  pauseRoamRef.current = pauseRoamInput;
  onNearStoreRef.current = onNearStoreChange;
  onAutoWalkArrivedRef.current = onAutoWalkArrived;

  // Player mascot persistent state across mode switches.
  const playerStateRef = useRef({
    pos: new THREE.Vector3(...SOUTH_SPAWN),
    yaw: 0,
    pitch: 0.08,
    autoWalking: false,
    autoSegIdx: 0,
    autoSegT: 0,
    wasRoam: false,
  });

  const cameraGoalRef = useRef<{
    pos: THREE.Vector3;
    target: THREE.Vector3;
    active: boolean;
  }>({
    pos: new THREE.Vector3(...INITIAL_CAMERA.pos),
    target: new THREE.Vector3(...INITIAL_CAMERA.target),
    active: false,
  });

  useEffect(() => {
    if (!cameraPresetRequest) return;
    const p = CAMERA_PRESETS[cameraPresetRequest.preset];
    cameraGoalRef.current = {
      pos: new THREE.Vector3(...p.pos),
      target: new THREE.Vector3(...p.target),
      active: true,
    };
  }, [cameraPresetRequest]);

  useEffect(() => {
    if (!focusStoreRequest) return;
    const store = STORE_MAP[focusStoreRequest.storeId];
    if (!store) return;
    if (roamModeRef.current) {
      // In roam mode, teleport mascot right to that store's verified obstacle-free entrance spot!
      const [ex, , ez] = store.entrancePos;
      playerStateRef.current.pos.set(ex, 0.12, ez);
      playerStateRef.current.yaw = Math.atan2(ex - store.position[0], ez - store.position[2]);
      playerStateRef.current.autoWalking = false;
      return;
    }
    if (store.style === 'zz_wall' || store.style === 'twin_tanks') {
      const preset = CAMERA_PRESETS[store.style === 'zz_wall' ? 'wall' : 'tanks'];
      cameraGoalRef.current = {
        pos: new THREE.Vector3(...preset.pos),
        target: new THREE.Vector3(...preset.target),
        active: true,
      };
      return;
    }
    const [sx, , sz] = store.position;
    cameraGoalRef.current = {
      pos: new THREE.Vector3(sx + (sx >= 0 ? -22 : 22), 20, sz + 26),
      target: new THREE.Vector3(sx, 4.5, sz),
      active: true,
    };
  }, [focusStoreRequest]);

  useEffect(() => {
    if (!teleportStoreRequest) return;
    const store = STORE_MAP[teleportStoreRequest.storeId];
    if (!store) return;
    const [ex, , ez] = store.entrancePos;
    playerStateRef.current.pos.set(ex, 0.12, ez);
    playerStateRef.current.yaw = Math.atan2(ex - store.position[0], ez - store.position[2]);
    playerStateRef.current.autoWalking = false;
  }, [teleportStoreRequest]);

  useEffect(() => {
    if (!entranceWalkRequest) return;
    const { entrance } = entranceWalkRequest;
    const gate = STREET_WAYPOINTS.find(({ id }) => id === PARK_ENTRANCES[entrance].waypointId);
    const forward = STREET_WAYPOINTS.find(({ id }) => id === ENTRANCE_FORWARD[entrance]);
    if (!gate || !forward) return;
    const [x, , z] = gate.pos;
    const dx = forward.pos[0] - x;
    const dz = forward.pos[2] - z;
    const length = Math.hypot(dx, dz);
    const [startX, startZ] = constrainToPark(x - 2.65 * dx / length, z - 2.65 * dz / length);
    const player = playerStateRef.current;
    player.pos.set(startX, 0.12, startZ);
    player.yaw = Math.atan2(-dx, -dz);
    player.pitch = 0;
    player.autoWalking = false;
  }, [entranceWalkRequest]);

  useEffect(() => {
    if (!autoWalkRequest) return;
    const route = activeRouteRef.current;
    if (route && route.points.length >= 2) {
      const player = playerStateRef.current;
      const [start, next] = route.points;
      player.pos.set(start[0], 0.12, start[2]);
      player.yaw = Math.atan2(start[0] - next[0], start[2] - next[2]);
      player.pitch = 0;
      player.autoWalking = true;
      player.autoSegIdx = 0;
      player.autoSegT = 0;
    }
  }, [autoWalkRequest]);

  useEffect(() => {
    if (!activeRoute || activeRoute.points.length < 2) return;
    const points = activeRoute.points;
    const bounds = new THREE.Box3().setFromPoints(points.map((point) => new THREE.Vector3(...point)));
    const centre = bounds.getCenter(new THREE.Vector3());
    const size = bounds.getSize(new THREE.Vector3());
    const span = Math.max(40, size.x, size.z);
    cameraGoalRef.current = {
      pos: new THREE.Vector3(centre.x - span * 0.1, span * 1.36, centre.z + span * 0.91),
      target: centre,
      active: true,
    };
  }, [activeRoute]);

  // Load external photorealistic .glb / .gltf model if user/teammates import one
  useEffect(() => {
    const grp = customModelGroupRef.current;
    if (!grp) return;
    while (grp.children.length > 0) grp.remove(grp.children[0]);
    if (!customGlbUrl) return;

    const loader = new GLTFLoader();
    loader.load(
      customGlbUrl,
      (gltf) => {
        const root = gltf.scene;
        root.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
          }
        });
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);
        const maxHorizontal = Math.max(size.x, size.z, 0.001);
        // Normalize imported asset gracefully into courtyard/park scale if needed
        const targetSpan = maxHorizontal > 110 || maxHorizontal < 8 ? 36 / maxHorizontal : 1;
        root.scale.setScalar(targetSpan);
        const boxAfter = new THREE.Box3().setFromObject(root);
        const centerAfter = new THREE.Vector3();
        boxAfter.getCenter(centerAfter);
        root.position.set(-centerAfter.x, -boxAfter.min.y + 0.15, -centerAfter.z);
        grp.add(root);
      },
      undefined,
      () => {
        // Ignore broken file gracefully
      }
    );
  }, [customGlbUrl]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 1280;
    const height = container.clientHeight || 760;

    // ==================== SCENE, RENDERER & PMREM IBL ====================
    const scene = new THREE.Scene();
    const initialLight = sampleLighting(displayHourRef.current);
    const fog = new THREE.Fog(initialLight.fog, 255, 240 + 1 / initialLight.fogDensity);
    scene.fog = fog;

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.5, 1800);
    camera.position.set(...INITIAL_CAMERA.pos);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = initialLight.exposure;
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environmentIntensity = 0.3;

    // Cinematic Post-Processing (RenderPass + Selective High-Threshold UnrealBloomPass + OutputPass)
    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), initialLight.bloomStrength, 0.35, 1.1);
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.065;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.minDistance = 5;
    controls.maxDistance = 950;
    controls.target.set(...INITIAL_CAMERA.target);

    const cancelAutoMotion = () => {
      cameraGoalRef.current.active = false;
      if (droneCruiseRef.current) onCancelCruiseRef.current();
    };
    controls.addEventListener('start', cancelAutoMotion);

    const outdoorSky = createOutdoorSky(scene, pmrem, initialLight);

    // ==================== PRIMARY SUN & HEMISPHERE LIGHTING ====================
    const hemiLight = new THREE.HemisphereLight(initialLight.hemiSky, initialLight.hemiGround, initialLight.hemiInt);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(initialLight.sunColor, initialLight.sunInt);
    sunLight.position.copy(initialLight.sunPos).multiplyScalar(5);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 950;
    sunLight.shadow.camera.left = -310;
    sunLight.shadow.camera.right = 310;
    sunLight.shadow.camera.top = 310;
    sunLight.shadow.camera.bottom = -310;
    sunLight.shadow.bias = -0.00012;
    sunLight.shadow.normalBias = 0.09;
    scene.add(sunLight);

    // Subtle cool rim fill light so shadowed red-brick walls always show rich detail
    const fillLight = new THREE.DirectionalLight('#dce8f0', 0.26);
    fillLight.position.set(60, 40, -55);
    scene.add(fillLight);

    // ==================== BUILD 2.0 1:1 OIL FACTORY WORLD ====================
    const world = buildOilFactoryWorld(scene);

    // ==================== 3D GROUND HEATMAP LAYER ====================
    const heatCanvas = document.createElement('canvas');
    heatCanvas.width = 512;
    heatCanvas.height = 512;
    const heatCtx = heatCanvas.getContext('2d')!;
    const heatTex = new THREE.CanvasTexture(heatCanvas);
    const heatBounds = new THREE.Box3().setFromPoints(STORES.map(({ entrancePos }) => new THREE.Vector3(...entrancePos)));
    heatBounds.expandByScalar(30);
    const heatCentre = heatBounds.getCenter(new THREE.Vector3());
    const heatSpan = Math.max(heatBounds.max.x - heatBounds.min.x, heatBounds.max.z - heatBounds.min.z);
    const heatPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(heatSpan, heatSpan),
      new THREE.MeshBasicMaterial({
        map: heatTex,
        transparent: true,
        opacity: 0.56,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    heatPlane.rotation.x = -Math.PI / 2;
    heatPlane.position.set(heatCentre.x, 0.19, heatCentre.z);
    scene.add(heatPlane);

    function redrawHeatmap(snap: SimulationSnapshot, mode: 'baseline' | 'simulated') {
      heatCtx.clearRect(0, 0, heatCanvas.width, heatCanvas.height);
      for (const sc of snap.stores) {
        const m = mode === 'baseline' ? sc.currentBaseline : sc.currentSimulated;
        if (m.passersby <= 5) continue;
        const u = (0.5 + (sc.store.entrancePos[0] - heatCentre.x) / heatSpan) * heatCanvas.width;
        const v = (0.5 + (sc.store.entrancePos[2] - heatCentre.z) / heatSpan) * heatCanvas.height;
        const intensity = Math.min(1, m.entries / 70 + m.loadRatio * 0.28);
        const radius = ((12 + intensity * 13) / heatSpan) * heatCanvas.width;

        const grad = heatCtx.createRadialGradient(u, v, 2, u, v, radius);
        if (m.status === 'overloaded') {
          grad.addColorStop(0, `rgba(255, 50, 40, ${0.72 * intensity + 0.18})`);
          grad.addColorStop(0.5, `rgba(255, 130, 30, ${0.42 * intensity})`);
          grad.addColorStop(1, 'rgba(255, 130, 30, 0)');
        } else if (m.status === 'busy') {
          grad.addColorStop(0, `rgba(251, 146, 60, ${0.58 * intensity + 0.14})`);
          grad.addColorStop(0.5, `rgba(250, 204, 21, ${0.3 * intensity})`);
          grad.addColorStop(1, 'rgba(250, 204, 21, 0)');
        } else if (m.status === 'healthy') {
          grad.addColorStop(0, `rgba(16, 185, 129, ${0.52 * intensity + 0.16})`);
          grad.addColorStop(0.5, `rgba(56, 189, 248, ${0.26 * intensity})`);
          grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
        } else {
          grad.addColorStop(0, 'rgba(56, 189, 248, 0.24)');
          grad.addColorStop(0.6, 'rgba(30, 64, 175, 0.12)');
          grad.addColorStop(1, 'rgba(30, 64, 175, 0)');
        }
        heatCtx.fillStyle = grad;
        heatCtx.beginPath();
        heatCtx.arc(u, v, radius, 0, Math.PI * 2);
        heatCtx.fill();
      }
      heatTex.needsUpdate = true;
    }

    // ==================== WHAT-IF INTERVENTION 3D PROPS ====================
    const interventionsGroup = new THREE.Group();
    scene.add(interventionsGroup);

    // 1) Realistic Industrial Wayfinding Guide Strips & Vintage Iron Signposts
    const neonCorridorGroup = new THREE.Group();
    const wpMap = Object.fromEntries(STREET_WAYPOINTS.map((w) => [w.id, w]));
    const neonStripMat = new THREE.MeshBasicMaterial({
      color: '#fbbf24',
      transparent: true,
      opacity: 0.82,
    });
    const signpostPoleMat = new THREE.MeshStandardMaterial({
      color: '#27272a',
      roughness: 0.5,
      metalness: 0.75,
    });
    const signpostPlaqueTex = createSignTexture('← 文创冷巷 · 导视', {
      width: 256,
      height: 80,
      bg: '#451a03',
      border: '#f59e0b',
      color: '#fef3c7',
      glow: '#f97316',
      fontSize: 28,
    });
    const signpostPlaqueMat = new THREE.MeshStandardMaterial({
      map: signpostPlaqueTex,
      emissiveMap: signpostPlaqueTex,
      emissive: new THREE.Color('#f59e0b'),
      emissiveIntensity: 0.85,
      roughness: 0.45,
    });

    const signpostCircles: SolidCircleObstacle[] = [];
    for (const edge of STREET_EDGES) {
      if (!edge.isColdCorridor) continue;
      const a = wpMap[edge.from].pos;
      const b = wpMap[edge.to].pos;
      const va = new THREE.Vector3(a[0], 0.24, a[2]);
      const vb = new THREE.Vector3(b[0], 0.24, b[2]);
      const len = va.distanceTo(vb);
      const mid = va.clone().add(vb).multiplyScalar(0.5);

      // Warm recessed brass/amber ground light strip flush on pavement
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, len * 0.92), neonStripMat);
      strip.position.copy(mid);
      strip.lookAt(vb);
      neonCorridorGroup.add(strip);

      // Place the post on the shoulder of the same segment.
      const isEastWest = Math.abs(vb.x - va.x) >= Math.abs(vb.z - va.z);
      const shoulder = (edge.width ?? 6) * 0.5 + 0.7;
      const signX = mid.x - (vb.z - va.z) / len * shoulder;
      const signZ = mid.z + (vb.x - va.x) / len * shoulder;
      signpostCircles.push({ cx: signX, cz: signZ, r: 0.42 });

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 3.4, 8), signpostPoleMat);
      pole.position.set(signX, 1.7, signZ);
      pole.castShadow = true;
      neonCorridorGroup.add(pole);

      const plaque = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.55, 0.1), signpostPlaqueMat);
      plaque.position.set(signX, 2.95, signZ);
      if (!isEastWest) plaque.rotation.y = Math.PI / 2;
      neonCorridorGroup.add(plaque);

      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 8, 8),
        new THREE.MeshBasicMaterial({ color: '#fde68a' })
      );
      bulb.position.set(signX, 3.48, signZ);
      neonCorridorGroup.add(bulb);
    }
    interventionsGroup.add(neonCorridorGroup);

    const coldAlleyLight = new THREE.PointLight('#fbbf24', 0, 44, 1.4);
    coldAlleyLight.position.set(-24, 9, 2);
    scene.add(coldAlleyLight);

    // 2) Cross-Coupon Parabolic OD Diversion Arcs (Hotspots -> Cold Gems)
    const odArcGroup = new THREE.Group();
    const odPairs = STORES.flatMap(({ id, diversionPartnerId }) => diversionPartnerId ? [[id, diversionPartnerId]] : []);
    const odCurves: THREE.QuadraticBezierCurve3[] = [];
    const odBeads: THREE.Mesh[] = [];
    const odArcMat = new THREE.MeshBasicMaterial({
      color: '#fbbf24',
      transparent: true,
      opacity: 0.72,
    });
    const odBeadMat = new THREE.MeshBasicMaterial({ color: '#fffbeb' });

    for (const [fromId, toId] of odPairs) {
      const a = STORE_MAP[fromId].position;
      const b = STORE_MAP[toId].position;
      const start = new THREE.Vector3(a[0], 5.5, a[2]);
      const end = new THREE.Vector3(b[0], 5.5, b[2]);
      const ctrl = start.clone().add(end).multiplyScalar(0.5);
      ctrl.y = 22;
      const curve = new THREE.QuadraticBezierCurve3(start, ctrl, end);
      odCurves.push(curve);

      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 0.16, 6, false), odArcMat);
      odArcGroup.add(tube);

      const bead = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 10), odBeadMat);
      odArcGroup.add(bead);
      odBeads.push(bead);
    }
    interventionsGroup.add(odArcGroup);

    // 3) Realistic Vintage Timber Folk Stage (双子罐) & Canvas Craft Stalls (西巷非遗微市集)
    const stagePlanks = createWoodPlanksPBR(2, 2);
    const stageAOTex = createContactAOTexture();
    const stageAOMat = new THREE.MeshBasicMaterial({
      map: stageAOTex,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
    });
    const stageWoodMat = new THREE.MeshStandardMaterial({
      map: stagePlanks.map,
      bumpMap: stagePlanks.bumpMap,
      bumpScale: 0.14,
      roughness: 0.84,
    });
    const stageTrimMat = new THREE.MeshStandardMaterial({ color: '#27272a', roughness: 0.45, metalness: 0.75 });
    const warmBulbMat = new THREE.MeshBasicMaterial({ color: '#fde68a' });

    function createRealisticFolkStage(labelText: string): THREE.Group {
      const g = new THREE.Group();
      const ao = new THREE.Mesh(new THREE.PlaneGeometry(10.5, 8.5), stageAOMat);
      ao.rotation.x = -Math.PI / 2;
      ao.position.y = 0.14;
      g.add(ao);

      // Raised weathered wooden deck + front steps
      const deck = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.65, 5.4), stageWoodMat);
      deck.position.y = 0.33;
      deck.castShadow = true;
      deck.receiveShadow = true;
      g.add(deck);

      const step = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.32, 0.8), stageWoodMat);
      step.position.set(0, 0.16, 3.0);
      g.add(step);

      // Industrial black steel lighting gantry truss
      for (const px of [-3.3, 3.3]) {
        for (const pz of [-2.3, 2.3]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 4.2, 8), stageTrimMat);
          post.position.set(px, 2.4, pz);
          post.castShadow = true;
          g.add(post);
        }
      }
      const topFront = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.18, 0.18), stageTrimMat);
      topFront.position.set(0, 4.45, 2.3);
      g.add(topFront);
      const topBack = topFront.clone();
      topBack.position.set(0, 4.45, -2.3);
      g.add(topBack);

      // Warm Edison festoon string bulbs across gantry
      for (let bx = -2.8; bx <= 2.8; bx += 0.8) {
        const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), warmBulbMat);
        b1.position.set(bx, 4.28, 2.3);
        g.add(b1);
        const b2 = b1.clone();
        b2.position.set(bx, 4.28, -2.3);
        g.add(b2);
      }

      // Vintage PA speaker stacks + wooden backdrop + mic stand
      const backdrop = new THREE.Mesh(
        new THREE.BoxGeometry(5.6, 2.4, 0.22),
        new THREE.MeshStandardMaterial({ color: '#7c2d12', roughness: 0.82 })
      );
      backdrop.position.set(0, 1.85, -2.1);
      backdrop.castShadow = true;
      g.add(backdrop);

      for (const sx of [-2.7, 2.7]) {
        const spk = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.35, 0.65), stageTrimMat);
        spk.position.set(sx, 1.32, 1.4);
        spk.castShadow = true;
        g.add(spk);
      }

      const bTex = createSignTexture(labelText, {
        width: 384,
        height: 96,
        bg: '#451a03',
        border: '#f59e0b',
        color: '#fef3c7',
        glow: '#f97316',
        fontSize: 32,
      });
      const signMat = new THREE.MeshStandardMaterial({
        map: bTex,
        emissiveMap: bTex,
        emissive: new THREE.Color('#f59e0b'),
        emissiveIntensity: 0.75,
      });
      const badge = new THREE.Mesh(new THREE.BoxGeometry(5.4, 1.15, 0.16), signMat);
      badge.position.set(0, 4.95, 2.3);
      g.add(badge);

      const stageLight = new THREE.PointLight('#fbbf24', 18, 16, 1.6);
      stageLight.position.set(0, 4.0, 0.5);
      g.add(stageLight);
      return g;
    }

    function createRealisticCraftMarket(labelText: string): THREE.Group {
      const g = new THREE.Group();
      const canvasMat = new THREE.MeshStandardMaterial({ color: '#f5ebd6', roughness: 0.85 });
      const tableGlowMat = new THREE.MeshStandardMaterial({
        color: '#fde68a',
        emissive: new THREE.Color('#f59e0b'),
        emissiveIntensity: 0.55,
      });

      const baseDeck = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.25, 4.6), stageWoodMat);
      baseDeck.position.y = 0.13;
      baseDeck.receiveShadow = true;
      g.add(baseDeck);

      // 3 cozy timber-and-cream-canvas artisan stalls with red lanterns
      for (const ox of [-3.1, 0, 3.1]) {
        const stall = new THREE.Group();
        stall.position.set(ox, 0.25, 0);
        for (const px of [-1.15, 1.15]) {
          for (const pz of [-1.1, 1.1]) {
            const p = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.4, 0.1), stageWoodMat);
            p.position.set(px, 1.2, pz);
            stall.add(p);
          }
        }
        const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.85, 0.85, 4), canvasMat);
        canopy.rotation.y = Math.PI / 4;
        canopy.position.y = 2.75;
        canopy.castShadow = true;
        stall.add(canopy);

        const counter = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.9, 0.95), stageWoodMat);
        counter.position.set(0, 0.45, 0.2);
        stall.add(counter);

        const displayTop = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 0.75), tableGlowMat);
        displayTop.position.set(0, 0.94, 0.2);
        stall.add(displayTop);

        const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), world.redLanternMat);
        lantern.position.set(0, 2.15, 1.12);
        stall.add(lantern);

        g.add(stall);
      }

      const bTex = createSignTexture(labelText, {
        width: 384,
        height: 96,
        bg: '#7c2d12',
        border: '#fbbf24',
        color: '#fffbeb',
        glow: '#f59e0b',
        fontSize: 32,
      });
      const badge = new THREE.Mesh(
        new THREE.BoxGeometry(5.4, 1.1, 0.16),
        new THREE.MeshStandardMaterial({
          map: bTex,
          emissiveMap: bTex,
          emissive: new THREE.Color('#f59e0b'),
          emissiveIntensity: 0.7,
        })
      );
      badge.position.set(0, 3.85, 1.2);
      g.add(badge);

      const marketLight = new THREE.PointLight('#fbbf24', 16, 15, 1.6);
      marketLight.position.set(0, 3.5, 0.8);
      g.add(marketLight);
      return g;
    }

    // Placed in dedicated open courtyard bays completely clear of every walking street & doorway!
    const tanksPopup = createRealisticFolkStage('储皂罐 · 工业故事');
    tanksPopup.position.set(...sitePosition([439, 668]));
    interventionsGroup.add(tanksPopup);
    const tanksPopupBox: SolidBoxObstacle = { cx: tanksPopup.position.x, cz: tanksPopup.position.z + 0.3, hw: 3.9, hd: 3.3 };

    const northPopup = createRealisticCraftMarket('西巷 · 非遗手作市集');
    northPopup.position.set(...sitePosition([553, 471]));
    interventionsGroup.add(northPopup);
    const northPopupBox: SolidBoxObstacle = { cx: northPopup.position.x, cz: northPopup.position.z, hw: 5.0, hd: 2.5 };

    // ==================== 3D NAVIGATION ROUTE OVERLAY ====================
    const routeGroup = new THREE.Group();
    scene.add(routeGroup);
    let routeCurve: THREE.CurvePath<THREE.Vector3> | null = null;
    let routeBeacon: THREE.Mesh | null = null;
    let lastRouteKey = '';

    function syncRouteGeometry(route: RouteResult | null) {
      const key = route ? route.tour?.id ?? [route.fromId, route.toId].join('→') : '';
      if (key === lastRouteKey) return;
      lastRouteKey = key;

      for (const child of [...routeGroup.children]) {
        routeGroup.remove(child);
        if (child instanceof THREE.Mesh) {
          child.geometry.dispose();
          child.material.dispose();
        }
      }
      routeCurve = null;
      routeBeacon = null;

      if (!route || route.points.length < 2) return;
      // Walking and drawing follow the same segments.
      const path = new THREE.CurvePath<THREE.Vector3>();
      for (let i = 1; i < route.points.length; i++) {
        const [ax, , az] = route.points[i - 1];
        const [bx, , bz] = route.points[i];
        if (ax !== bx || az !== bz) {
          path.add(new THREE.LineCurve3(new THREE.Vector3(ax, 0.42, az), new THREE.Vector3(bx, 0.42, bz)));
        }
      }
      if (!path.curves.length) return;
      routeCurve = path;
      const tubeSegments = Math.max(40, Math.ceil(path.getLength() * 2));
      routeGroup.add(
        new THREE.Mesh(
          new THREE.TubeGeometry(routeCurve, tubeSegments, 0.28, 10, false),
          new THREE.MeshBasicMaterial({ color: '#34d399' })
        )
      );
      routeGroup.add(
        new THREE.Mesh(
          new THREE.TubeGeometry(routeCurve, tubeSegments, 0.56, 10, false),
          new THREE.MeshBasicMaterial({
            color: '#10b981',
            transparent: true,
            opacity: 0.25,
            depthWrite: false,
          })
        )
      );
      routeBeacon = new THREE.Mesh(
        new THREE.SphereGeometry(0.68, 14, 14),
        new THREE.MeshBasicMaterial({ color: '#ecfdf5' })
      );
      routeGroup.add(routeBeacon);
    }

    // ==================== OPTIONAL EXTERNAL .GLB MODEL MOUNT GROUP ====================
    const customModelGroup = new THREE.Group();
    scene.add(customModelGroup);
    customModelGroupRef.current = customModelGroup;

    // ==================== PLAYER 3D BURGER MASCOT (STREET ROAM HERO) ====================
    const playerMascot = createBurgerMascot();
    playerMascot.root.position.copy(playerStateRef.current.pos);
    playerMascot.root.rotation.y = Math.PI; // Facing North (-Z)
    playerMascot.root.visible = false;
    scene.add(playerMascot.root);

    // Keyboard & mouse-look handlers for Street Roam mode
    const roamKeys = new Set<string>();
    const isTypingElement = (el: EventTarget | null) => {
      const tag = (el as HTMLElement | null)?.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    };
    const onRoamKeyDown = (e: KeyboardEvent) => {
      if (isTypingElement(e.target)) return;
      roamKeys.add(e.code);
    };
    const onRoamKeyUp = (e: KeyboardEvent) => {
      roamKeys.delete(e.code);
    };
    window.addEventListener('keydown', onRoamKeyDown);
    window.addEventListener('keyup', onRoamKeyUp);

    let isLookDragging = false;
    let lastLookX = 0;
    let lastLookY = 0;
    const onRoamPointerMove = (e: PointerEvent) => {
      if (!roamModeRef.current || !isLookDragging || pauseRoamRef.current) return;
      const dx = e.clientX - lastLookX;
      const dy = e.clientY - lastLookY;
      lastLookX = e.clientX;
      lastLookY = e.clientY;
      playerStateRef.current.yaw -= dx * 0.0055;
      playerStateRef.current.pitch = THREE.MathUtils.clamp(
        playerStateRef.current.pitch + dy * 0.004,
        -0.32,
        0.48
      );
    };

    const resolveStreetCollision = (nx: number, nz: number, radius = 0.82): [number, number] => {
      let [cx, cz] = constrainToPark(nx, nz);

      const pushOutOfBox = (b: SolidBoxObstacle) => {
        const halfW = b.hw + radius;
        const halfD = b.hd + radius;
        const dx = cx - b.cx;
        const dz = cz - b.cz;
        if (Math.abs(dx) < halfW && Math.abs(dz) < halfD) {
          const overlapX = halfW - Math.abs(dx);
          const overlapZ = halfD - Math.abs(dz);
          if (overlapX < overlapZ) {
            cx += dx >= 0 ? overlapX : -overlapX;
          } else {
            cz += dz >= 0 ? overlapZ : -overlapZ;
          }
        }
      };

      const pushOutOfCircle = (c: SolidCircleObstacle) => {
        const minR = c.r + radius;
        const dx = cx - c.cx;
        const dz = cz - c.cz;
        const dist = Math.hypot(dx, dz);
        if (dist < minR) {
          if (dist < 0.001) {
            cx += minR;
          } else {
            const push = minR - dist;
            cx += (dx / dist) * push;
            cz += (dz / dist) * push;
          }
        }
      };

      // Two passes slide along neighboring obstacles.
      for (let pass = 0; pass < 2; pass++) {
        for (const b of world.obstacleBoxes) pushOutOfBox(b);
        if (interventionsGroup.visible && tanksPopup.visible) pushOutOfBox(tanksPopupBox);
        if (interventionsGroup.visible && northPopup.visible) pushOutOfBox(northPopupBox);
        for (const c of world.obstacleCircles) pushOutOfCircle(c);
        if (interventionsGroup.visible && neonCorridorGroup.visible) {
          for (const sc of signpostCircles) pushOutOfCircle(sc);
        }
        [cx, cz] = constrainToPark(cx, cz);
      }
      return [cx, cz];
    };

    // ==================== ANIMATED 3D PEDESTRIAN FIGURES (260 VISITORS) ====================
    const CROWD_COUNT = 260;
    const personParts = [
      new THREE.CylinderGeometry(0.21, 0.17, 0.62, 8).scale(1, 1, 0.59).translate(0, 1.13, 0),
      new THREE.SphereGeometry(0.125, 8, 7).scale(0.86, 1.19, 0.9).translate(0, 1.55, 0),
      new THREE.CylinderGeometry(0.081, 0.065, 0.79, 6).translate(-0.11, 0.42, 0.036),
      new THREE.CylinderGeometry(0.081, 0.065, 0.79, 6).translate(0.11, 0.42, -0.04),
      new THREE.CylinderGeometry(0.073, 0.052, 0.52, 6).rotateZ(-0.12).translate(-0.23, 1.06, -0.02),
      new THREE.CylinderGeometry(0.073, 0.052, 0.52, 6).rotateZ(0.12).translate(0.23, 1.06, 0.02),
    ];
    const partColors = ['#dedede', '#dbc3a8', '#797c83', '#797c83', '#c7c7c7', '#c7c7c7'];
    personParts.forEach((part, i) => {
      const color = new THREE.Color(partColors[i]);
      const vertices = part.attributes.position.count;
      const colors = new Float32Array(vertices * 3);
      for (let v = 0; v < vertices; v++) color.toArray(colors, v * 3);
      part.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    });
    const crowdGeo = mergeGeometries(personParts)!;
    personParts.forEach((part) => part.dispose());
    const crowdMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.84,
      vertexColors: true,
    });
    const crowdMesh = new THREE.InstancedMesh(crowdGeo, crowdMat, CROWD_COUNT);
    crowdMesh.castShadow = true;
    scene.add(crowdMesh);

    const hotEdgeIndices: number[] = [];
    const coldEdgeIndices: number[] = [];
    STREET_EDGES.forEach((e, idx) => {
      if (e.isColdCorridor) coldEdgeIndices.push(idx);
      else hotEdgeIndices.push(idx);
    });

    const agents: CrowdAgent[] = Array.from({ length: CROWD_COUNT }, (_, i) => {
      const isColdStream = i >= 165;
      const pool = isColdStream ? coldEdgeIndices : hotEdgeIndices;
      // Strictly sidewalk-flank lateral offsets (±1.15m .. ±1.79m) leaving wide central walking lane clear & zero wall clipping!
      const sideSign = i % 2 === 0 ? 1 : -1;
      const laneMag = 1.15 + ((i * 17) % 5) * 0.16;
      return {
        edgeIdx: pool[i % pool.length],
        t: (i * 0.137) % 1,
        speed: 0.10 + ((i * 19) % 10) * 0.013,
        dir: i % 2 === 0 ? 1 : -1,
        laneOffset: sideSign * laneMag,
        isColdStream,
      };
    });

    const dummy = new THREE.Object3D();
    const colorHot = new THREE.Color('#fb923c');
    const colorWarm = new THREE.Color('#fde047');
    const colorColdFlow = new THREE.Color('#38bdf8');
    const colorDiverted = new THREE.Color('#34d399');
    const wardrobe = ['#69777b', '#d0bfb0', '#5f5047', '#8d9999', '#948373', '#506270', '#b2a9a1', '#825a54']
      .map((color) => new THREE.Color(color));

    // ==================== RAYCASTING CLICK SELECTION ====================
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
      if (roamModeRef.current) {
        isLookDragging = true;
        lastLookX = e.clientX;
        lastLookY = e.clientY;
      }
    };
    const onPointerUp = (e: PointerEvent) => {
      isLookDragging = false;
      if (e.target !== renderer.domElement) return;
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(world.clickableMeshes, false);
      if (hits.length > 0) {
        const shopId = hits[0].object.userData?.marketId as string | undefined;
        if (shopId && hits[0].distance < 32) shopClickRef.current(shopId);
        if (streetRef.current) return;
        const sid = hits[0].object.userData?.storeId as string | undefined;
        if (sid) onSelectStore(sid);
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointermove', onRoamPointerMove);

    const shopLight = new THREE.PointLight('#ffd298', 0, 11, 1.6);
    scene.add(shopLight);
    let framed: typeof street = null;
    const frameStreet = () => {
      framed = streetRef.current;
      world.showShopPaving(!!framed);
      const front = framed && !framed.aerial && world.marketFronts.get(framed.shop.id);
      controls.enablePan = !front;
      controls.minPolarAngle = front ? 1.08 : 0;
      controls.maxPolarAngle = Math.PI * (front ? 0.535 : 0.485);
      controls.minDistance = front ? 3.7 : 5;
      controls.maxDistance = front ? 10.3 : 950;
      controls.minAzimuthAngle = front ? front.yaw - 0.78 : -Infinity;
      controls.maxAzimuthAngle = front ? front.yaw + 0.78 : Infinity;
      camera.fov = 42;
      shopLight.intensity = 0;
      if (front) {
        // A direct cut keeps the camera out of walls between non-adjacent buildings.
        // Widen the lens on phones instead of backing into the opposite building.
        cameraGoalRef.current.active = false;
        shopLight.color.set(framed?.shop.id === 'aura' ? '#e0f4ff' : '#ffcf92');
        shopLight.position.copy(front.object.localToWorld(new THREE.Vector3(0, 2.52, 2.86)));
        shopLight.intensity = framed?.shop.id === 'aura' ? 6 : 9;
        const distance = Math.min(9.8, 8.09 + (front.width - 6) * 0.41);
        const shift = (front.width > 9 ? -1 : 1) * 0.205;
        camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.max(0.483, 0.64 * front.width / (distance * camera.aspect))));
        controls.target.copy(front.object.localToWorld(new THREE.Vector3(0, 2.19, 1.56)));
        camera.position.copy(front.object.localToWorld(new THREE.Vector3(shift * distance, 2.56, 1.56 + distance)));
      }
      if (framed?.aerial) {
        cameraGoalRef.current.active = false;
        const distance = Math.max(198, 377 / camera.aspect);
        camera.fov = 51;
        controls.target.set(-5, 3, -22);
        camera.position.copy(controls.target).add(new THREE.Vector3(0, distance * 0.865, distance * 0.5));
        camera.lookAt(controls.target);
        camera.updateMatrixWorld(true);
      }
      camera.updateProjectionMatrix();
      if (framed?.aerial) setPins(locatePins(world.marketFronts, camera, container.clientWidth, container.clientHeight));
    };

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 1280;
      const h = container.clientHeight || 760;
      camera.aspect = w / h;
      frameStreet();
      renderer.setSize(w, h);
      composer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // ==================== MAIN ANIMATION LOOP ====================
    let rafId = 0;
    const clock = new THREE.Clock();
    let labelTick = 0;
    let lastHeatSig = '';
    let droneAngle = 0.25;
    let lastNearStoreId: string | null = null;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const frameDelta = clock.getDelta();
      const dt = Math.min(frameDelta, 0.05);
      const elapsed = clock.elapsedTime;

      const snap = snapshotRef.current;
      const curHour = displayHourRef.current;
      const mode = viewModeRef.current;
      const activeParams: SimParams =
        mode === 'baseline'
          ? { neonWayfinding: 0, crossCoupon: 0, popupAnchor: 'none', nightExtension: false }
          : snap.params;
      const curLayers = layersRef.current;
      const isRoam = roamModeRef.current;
      const ps = playerStateRef.current;

      if (framed !== streetRef.current) frameStreet();
      // 1) Street Roam Mode (Burger Mascot WASD / Auto-Walk) vs Bird's-Eye Camera
      if (isRoam) {
        const firstPersonView = firstPersonRef.current;
        controls.enabled = false;
        ps.wasRoam = true;
        playerMascot.root.visible = !firstPersonView;

        let moveX = 0;
        let moveZ = 0;
        let speedRatio = 0;

        if (!pauseRoamRef.current) {
          // Manual WASD input cancels auto-walk immediately so player always has full control
          const forwardIn =
            (roamKeys.has('KeyW') || roamKeys.has('ArrowUp') ? 1 : 0) -
            (roamKeys.has('KeyS') || roamKeys.has('ArrowDown') ? 1 : 0);
          const rightIn =
            (roamKeys.has('KeyD') || roamKeys.has('ArrowRight') ? 1 : 0) -
            (roamKeys.has('KeyA') || roamKeys.has('ArrowLeft') ? 1 : 0);

          if (forwardIn !== 0 || rightIn !== 0) {
            ps.autoWalking = false;
            const fx = -Math.sin(ps.yaw);
            const fz = -Math.cos(ps.yaw);
            const rx = Math.cos(ps.yaw);
            const rz = -Math.sin(ps.yaw);
            moveX = fx * forwardIn + rx * rightIn;
            moveZ = fz * forwardIn + rz * rightIn;
            const len = Math.hypot(moveX, moveZ);
            if (len > 0.001) {
              moveX /= len;
              moveZ /= len;
            }
            const sprint = roamKeys.has('ShiftLeft') || roamKeys.has('ShiftRight');
            const walkSpeed = firstPersonView ? (sprint ? 3.8 : 1.68) : (sprint ? 15.5 : 9.8);
            const [cx, cz] = resolveStreetCollision(
              ps.pos.x + moveX * walkSpeed * dt,
              ps.pos.z + moveZ * walkSpeed * dt
            );
            ps.pos.set(cx, 0.12, cz);
            speedRatio = sprint ? 1.35 : 1.0;

            const targetRot = Math.atan2(moveX, moveZ);
            let diff = targetRot - playerMascot.root.rotation.y;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            playerMascot.root.rotation.y += diff * 0.22;
          } else if (ps.autoWalking && activeRouteRef.current) {
            const pts = activeRouteRef.current.points;
            if (ps.autoSegIdx < pts.length - 1) {
              const a = pts[ps.autoSegIdx];
              const b = pts[ps.autoSegIdx + 1];
              const segDist = Math.max(0.1, Math.hypot(b[0] - a[0], b[2] - a[2]));
              const autoSpeed = firstPersonView ? 3.35 : 17;
              // Route-following stays on modeled segments, so it can advance
              // at low frame rates without using the tighter manual movement step.
              ps.autoSegT += (autoSpeed * Math.min(frameDelta, 0.25)) / segDist;
              if (ps.autoSegT >= 1) {
                ps.autoSegIdx++;
                ps.autoSegT = 0;
              }
              const curIdx = Math.min(ps.autoSegIdx, pts.length - 1);
              const nextIdx = Math.min(curIdx + 1, pts.length - 1);
              const rawPx = THREE.MathUtils.lerp(pts[curIdx][0], pts[nextIdx][0], ps.autoSegT);
              const rawPz = THREE.MathUtils.lerp(pts[curIdx][2], pts[nextIdx][2], ps.autoSegT);
              const [px, pz] = resolveStreetCollision(rawPx, rawPz, 0.82);
              ps.pos.set(px, 0.12, pz);
              speedRatio = 1.1;

              const dirX = b[0] - a[0];
              const dirZ = b[2] - a[2];
              if (Math.hypot(dirX, dirZ) > 0.05) {
                const targetRot = Math.atan2(dirX, dirZ);
                let diff = targetRot - playerMascot.root.rotation.y;
                while (diff > Math.PI) diff -= Math.PI * 2;
                while (diff < -Math.PI) diff += Math.PI * 2;
                playerMascot.root.rotation.y += diff * 0.2;

                // Smoothly align chase camera behind direction of travel
                const desiredYaw = Math.atan2(-dirX, -dirZ);
                let yawDiff = desiredYaw - ps.yaw;
                while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
                while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
                ps.yaw += yawDiff * (1 - Math.exp(-5 * frameDelta));
              }
            } else {
              ps.autoWalking = false;
              onAutoWalkArrivedRef.current?.(activeRouteRef.current.toId);
            }
          }
        }

        playerMascot.root.position.copy(ps.pos);
        playerMascot.updateAnimation(elapsed, speedRatio);

        // Position 3rd-person over-shoulder or 1st-person street-level camera
        if (firstPersonView) {
          const eyePos = new THREE.Vector3(ps.pos.x, 1.68, ps.pos.z);
          if (camera.position.distanceToSquared(eyePos) > 56) camera.position.copy(eyePos);
          else camera.position.lerp(eyePos, 1 - Math.exp(-22 * frameDelta));
          const forward = 10 * Math.cos(ps.pitch);
          const lookAtPt = new THREE.Vector3(
            camera.position.x - Math.sin(ps.yaw) * forward,
            camera.position.y - Math.sin(ps.pitch) * 10,
            camera.position.z - Math.cos(ps.yaw) * forward
          );
          camera.lookAt(lookAtPt);
        } else {
          let camDist = 6.2;
          const camH = Math.max(1.35, 2.75 + Math.sin(ps.pitch) * 3.2);
          // Pull chase camera closer if a building wall sits behind the mascot
          for (let sample = 0.25; sample <= 1.0; sample += 0.15) {
            const sx = ps.pos.x + Math.sin(ps.yaw) * (6.2 * sample);
            const sz = ps.pos.z + Math.cos(ps.yaw) * (6.2 * sample);
            const hitBuilding = world.obstacleBoxes.some(
              (b) => Math.abs(sx - b.cx) < b.hw + 0.45 && Math.abs(sz - b.cz) < b.hd + 0.45
            );
            if (hitBuilding) {
              camDist = Math.max(2.2, 6.2 * (sample - 0.15));
              break;
            }
          }
          const desiredCam = new THREE.Vector3(
            ps.pos.x + Math.sin(ps.yaw) * camDist,
            camH,
            ps.pos.z + Math.cos(ps.yaw) * camDist
          );
          camera.position.lerp(desiredCam, 0.24);
          camera.lookAt(ps.pos.x, 1.58 - Math.sin(ps.pitch) * 1.3, ps.pos.z);
        }

        // Detect nearest store doorway within 8.2m for "Press E to Enter Shop"
        let nearestId: string | null = null;
        let nearestDist = 8.2;
        for (const st of STORES) {
          const d = Math.hypot(ps.pos.x - st.entrancePos[0], ps.pos.z - st.entrancePos[2]);
          if (d < nearestDist) {
            nearestDist = d;
            nearestId = st.id;
          }
        }
        if (nearestId !== lastNearStoreId) {
          lastNearStoreId = nearestId;
          onNearStoreRef.current?.(nearestId);
        }
      } else {
        controls.enabled = !framed?.aerial;
        playerMascot.root.visible = false;
        if (ps.wasRoam) {
          ps.wasRoam = false;
          if (lastNearStoreId !== null) {
            lastNearStoreId = null;
            onNearStoreRef.current?.(null);
          }
        }

        if (droneCruiseRef.current) {
          droneAngle += dt * 0.16;
          const [x, , z] = CAMERA_PRESETS.overview.target;
          const radius = 345;
          camera.position.set(
            x + Math.sin(droneAngle) * radius,
            246 + Math.sin(droneAngle * 2) * 23,
            z + Math.cos(droneAngle) * radius
          );
          controls.target.lerp(new THREE.Vector3(x, 6, z), 0.05);
        } else if (cameraGoalRef.current.active) {
          const portion = 1 - Math.exp(-9 * frameDelta);
          camera.position.lerp(cameraGoalRef.current.pos, portion);
          controls.target.lerp(cameraGoalRef.current.target, portion);
          if (
            camera.position.distanceTo(cameraGoalRef.current.pos) < 0.25 &&
            controls.target.distanceTo(cameraGoalRef.current.target) < 0.25
          ) {
            camera.position.copy(cameraGoalRef.current.pos);
            controls.target.copy(cameraGoalRef.current.target);
            cameraGoalRef.current.active = false;
          }
        }
        if (controls.enabled) controls.update();
      }

      // 2) Continuous Physical Sky, Sun, IBL & Bloom Lighting Interpolation
      // The two storefront presets do not advance the simulation timeline.
      const lit = sampleLighting(curHour);
      const daylight = framed ? 1 - lit.nightFactor : 0;
      const blend = framed ? 0.7 : 0.08;
      const sky = outdoorSky.uniforms;
      sky.top.value.lerp(lit.skyTop, blend);
      sky.horizon.value.lerp(lit.fog, blend);
      sky.sunColor.value.lerp(lit.sunGlow, blend);
      sky.sunDir.value.lerp(lit.sunPos.clone().normalize(), blend);
      sky.daylight.value = THREE.MathUtils.lerp(sky.daylight.value, 1 - lit.nightFactor, blend);
      outdoorSky.dome.position.copy(camera.position);
      fog.color.lerp(lit.fog, blend);
      // Move the haze beyond the park as the camera rises into the overview.
      const aerialFogOffset = Math.max(0, camera.position.y - 50) * 1.2;
      fog.near = THREE.MathUtils.lerp(fog.near, 255 + aerialFogOffset, framed?.aerial ? 1 : 0.08);
      fog.far = THREE.MathUtils.lerp(fog.far, 240 + aerialFogOffset + 1 / lit.fogDensity, framed?.aerial ? 1 : 0.08);

      sunLight.position.lerp(lit.sunPos.clone().multiplyScalar(5), blend);
      sunLight.color.lerp(lit.sunColor, blend);
      sunLight.intensity = THREE.MathUtils.lerp(sunLight.intensity, lit.sunInt + daylight * 0.4, blend);

      hemiLight.color.lerp(lit.hemiSky, blend);
      hemiLight.groundColor.lerp(lit.hemiGround, blend);
      fillLight.intensity = 0.26 - lit.nightFactor * 0.17 + daylight * 0.63;
      hemiLight.intensity = THREE.MathUtils.lerp(hemiLight.intensity, lit.hemiInt + daylight * 0.74, blend);

      scene.environmentIntensity = THREE.MathUtils.lerp(
        scene.environmentIntensity,
        0.48 - lit.nightFactor * 0.41 + daylight * 0.23,
        blend
      );
      renderer.toneMappingExposure = THREE.MathUtils.lerp(
        renderer.toneMappingExposure,
        lit.exposure + daylight * (framed?.aerial ? 0.26 : 0.13),
        blend
      );
      bloomPass.strength = THREE.MathUtils.lerp(bloomPass.strength, lit.bloomStrength, 0.08);

      // Night fixtures, red lanterns, chimney warm uplight wash & neon intensity
      const nf = lit.nightFactor;
      world.nightGlowGroup.visible = nf > 0.2;
      world.redLanternMat.emissiveIntensity = 0.25 + nf * 1.5;
      world.chimneyBeaconMat.color.setHex(Math.sin(elapsed * 4.5) > 0 ? 0xff3b30 : 0x7f1d1d);
      world.chimneyUplights.forEach((l) => {
        l.intensity = nf * 22;
      });
      world.chimneyWashMats.forEach((m) => {
        m.opacity = nf * 0.036;
      });
      world.streetLampLights.forEach((l) => {
        l.intensity = nf * 24;
      });
      world.neonSignMats.forEach((m) => {
        m.emissiveIntensity = 0.2 + nf * 1.15;
      });

      // 3) What-If 3D Intervention Props
      const showInt = curLayers.interventions && mode === 'simulated';
      interventionsGroup.visible = showInt;

      const neonPower = showInt ? activeParams.neonWayfinding / 100 : 0;
      neonCorridorGroup.visible = neonPower > 0.02;
      neonStripMat.opacity = 0.28 + neonPower * 0.65 + Math.sin(elapsed * 3) * 0.08;
      coldAlleyLight.intensity = neonPower * (12 + nf * 28);

      const couponPower = showInt ? activeParams.crossCoupon / 100 : 0;
      odArcGroup.visible = couponPower > 0.02;
      odArcMat.opacity = 0.22 + couponPower * 0.62;
      if (odArcGroup.visible) {
        odCurves.forEach((curve, idx) => {
          const u = (elapsed * 0.36 + idx * 0.2) % 1;
          odBeads[idx].position.copy(curve.getPointAt(u));
          odBeads[idx].scale.setScalar(0.65 + couponPower * 0.55);
        });
      }

      const showTanksPopup =
        showInt && (activeParams.popupAnchor === 'tanks' || activeParams.popupAnchor === 'both');
      const showNorthPopup =
        showInt && (activeParams.popupAnchor === 'north' || activeParams.popupAnchor === 'both');
      tanksPopup.visible = showTanksPopup;
      northPopup.visible = showNorthPopup;

      // 4) Per-Store Window Glow, Congestion Rings & Queue Bars
      for (const sc of snap.stores) {
        const m = mode === 'baseline' ? sc.currentBaseline : sc.currentSimulated;
        const winMat = world.storeWindowMats[sc.store.id];
        if (winMat) {
          if (!m.isOpen) {
            winMat.emissiveIntensity = 0.02;
          } else if (sc.store.zone === 'cold') {
            winMat.emissiveIntensity = (mode === 'simulated' ? 0.35 + nf * 1.1 : 0.15 + nf * 0.45);
          } else {
            winMat.emissiveIntensity = 0.22 + nf * 1.15;
          }
        }

        const selRing = world.storeHighlightRings[sc.store.id];
        if (selRing) {
          const isSel = selectedIdRef.current === sc.store.id;
          (selRing.material as THREE.MeshBasicMaterial).opacity = isSel
            ? 0.78 + Math.sin(elapsed * 5) * 0.2
            : 0;
        }

        const congRing = world.storeCongestionRings[sc.store.id];
        const qBar = world.storeQueueBars[sc.store.id];
        if (congRing && qBar) {
          if (!streetRef.current && !isRoam && m.queueCount >= 8) {
            const cMat = congRing.material as THREE.MeshBasicMaterial;
            cMat.color.setHex(m.status === 'overloaded' ? 0xef4444 : 0xf59e0b);
            const pulse = (elapsed * 1.4) % 1;
            congRing.scale.setScalar(0.85 + pulse * 0.9);
            cMat.opacity = (1 - pulse) * 0.85;

            const barH = Math.max(1.2, Math.min(9.5, m.queueCount * 0.14));
            qBar.visible = true;
            qBar.scale.set(1, barH, 1);
            qBar.position.y = barH / 2 + 0.3;
            (qBar.material as THREE.MeshBasicMaterial).color.setHex(
              m.status === 'overloaded' ? 0xef4444 : 0xf59e0b
            );
          } else {
            (congRing.material as THREE.MeshBasicMaterial).opacity = 0;
            qBar.visible = false;
          }
        }
      }

      // 5) Heatmap (tastefully restrained in daytime, vibrant glow at dusk/night)
      heatPlane.visible = curLayers.heatmap;
      (heatPlane.material as THREE.MeshBasicMaterial).opacity = 0.30 + nf * 0.32;
      const heatSig = `${snap.hour}-${snap.trafficProfile}-${mode}-${activeParams.neonWayfinding}-${activeParams.crossCoupon}-${activeParams.popupAnchor}-${activeParams.nightExtension}`;
      if (heatSig !== lastHeatSig) {
        lastHeatSig = heatSig;
        redrawHeatmap(snap, mode);
      }

      // 6) 3D Navigation Route
      syncRouteGeometry(activeRouteRef.current);
      if (routeCurve && routeBeacon) {
        routeBeacon.position.copy(routeCurve.getPointAt((elapsed * 0.34) % 1));
      }

      // 7) Crowd Particles
      crowdMesh.visible = curLayers.crowd;
      if (curLayers.crowd) {
        const coldActivation =
          mode === 'baseline'
            ? 0.22
            : Math.min(
                0.96,
                0.24 +
                  (activeParams.neonWayfinding / 100) * 0.32 +
                  (activeParams.crossCoupon / 100) * 0.25 +
                  (activeParams.popupAnchor === 'both'
                    ? 0.22
                    : activeParams.popupAnchor !== 'none'
                    ? 0.12
                    : 0)
              );
        const activeColdAgents = Math.round(95 * coldActivation);
        const hourVolumeScale =
          snap.hour <= 12 ? 0.45 : snap.hour <= 16 ? 0.72 : snap.hour <= 21 ? 1.0 : 0.65;
        const activeTotal = Math.round(CROWD_COUNT * hourVolumeScale);

        for (let i = 0; i < CROWD_COUNT; i++) {
          const ag = agents[i];
          if (i >= activeTotal) {
            dummy.scale.set(0, 0, 0);
            dummy.updateMatrix();
            crowdMesh.setMatrixAt(i, dummy.matrix);
            continue;
          }

          let edgeIndex = ag.edgeIdx;
          let particleColor = colorHot;
          if (ag.isColdStream) {
            const coldIdx = i - 165;
            if (coldIdx < activeColdAgents) {
              edgeIndex = coldEdgeIndices[coldIdx % coldEdgeIndices.length];
              particleColor = mode === 'simulated' ? colorDiverted : colorColdFlow;
            } else {
              edgeIndex = hotEdgeIndices[coldIdx % hotEdgeIndices.length];
              particleColor = colorWarm;
            }
          } else {
            edgeIndex = hotEdgeIndices[i % hotEdgeIndices.length];
            particleColor = snap.hour >= 18 ? colorHot : colorWarm;
          }

          ag.t += dt * ag.speed * ag.dir;
          if (ag.t > 1) {
            ag.t = 1;
            ag.dir = -1;
          } else if (ag.t < 0) {
            ag.t = 0;
            ag.dir = 1;
          }

          const edge = STREET_EDGES[edgeIndex];
          const a = wpMap[edge.from].pos;
          const b = wpMap[edge.to].pos;
          const segDx = b[0] - a[0];
          const segDz = b[2] - a[2];
          const segLen = Math.max(0.01, Math.hypot(segDx, segDz));
          const perpX = -segDz / segLen;
          const perpZ = segDx / segLen;

          let px = THREE.MathUtils.lerp(a[0], b[0], ag.t) + perpX * ag.laneOffset;
          let pz = THREE.MathUtils.lerp(a[2], b[2], ag.t) + perpZ * ag.laneOffset;

          // Let pedestrians yield to the player and keep the first-person lens clear.
          if (isRoam) {
            const dxP = px - ps.pos.x;
            const dzP = pz - ps.pos.z;
            const distP = Math.hypot(dxP, dzP);
            if (firstPersonRef.current && distP < 3.4 && !curLayers.heatmap) {
              dummy.scale.setScalar(0);
              dummy.updateMatrix();
              crowdMesh.setMatrixAt(i, dummy.matrix);
              continue;
            }
            const avoidRadius = 2.75;
            if (distP < avoidRadius) {
              if (distP < 0.001) {
                px += perpX * avoidRadius;
                pz += perpZ * avoidRadius;
              } else {
                const push = avoidRadius - distP;
                px += (dxP / distP) * push;
                pz += (dzP / distP) * push;
              }
              [px, pz] = resolveStreetCollision(px, pz, 0.35);
            }
          }

          dummy.position.set(px, 0.1 + Math.abs(Math.sin(elapsed * 7 + i)) * 0.03, pz);
          dummy.rotation.y = Math.atan2(segDx * ag.dir, segDz * ag.dir);
          const size = 0.89 + (i % 8) * 0.024;
          dummy.scale.setScalar(size);
          dummy.updateMatrix();
          crowdMesh.setMatrixAt(i, dummy.matrix);
          crowdMesh.setColorAt(i, curLayers.heatmap ? particleColor : wardrobe[i % wardrobe.length]);
        }
        crowdMesh.instanceMatrix.needsUpdate = true;
        if (crowdMesh.instanceColor) crowdMesh.instanceColor.needsUpdate = true;
      }

      // Render through Cinematic Composer (Bloom + ACES Output)
      composer.render();

      // 8) Project Sleek Restrained Store Labels (~15fps)
      labelTick++;
      if (!framed && labelTick % 4 === 0) {
        const w = renderer.domElement.clientWidth;
        const h = renderer.domElement.clientHeight;
        const nextLabels: ProjectedLabel[] = [];
        const showLabels = curLayers.labels && (isRoam ? !firstPersonRef.current : controls.getDistance() > 33);
        for (const sc of snap.stores) {
          const anchor = world.storeLabelAnchors[sc.store.id].clone();
          const outsideCloseup = anchor.distanceToSquared(camera.position) > 64;
          anchor.project(camera);
          const visible = showLabels && outsideCloseup && anchor.z > -1 && anchor.z < 1;
          const m = mode === 'baseline' ? sc.currentBaseline : sc.currentSimulated;
          nextLabels.push({
            id: sc.store.id,
            code: sc.store.code,
            shortName: sc.store.shortName,
            x: (anchor.x * 0.5 + 0.5) * w,
            y: (-anchor.y * 0.5 + 0.5) * h,
            visible,
            status: m.status,
            zone: sc.store.zone,
            waitMins: m.waitMins,
            entryRatePct: Number((m.entryRate * 100).toFixed(1)),
            isOpen: m.isOpen,
          });
        }
        setLabels(nextLabels);
      }
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onRoamKeyDown);
      window.removeEventListener('keyup', onRoamKeyUp);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointermove', onRoamPointerMove);
      controls.removeEventListener('start', cancelAutoMotion);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      controls.dispose();
      outdoorSky.dispose();
      pmrem.dispose();
      composer.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [onSelectStore]);

  return (
    <div ref={containerRef} className="relative h-full w-full overflow-hidden">
      {street?.aerial && <StreetPins pins={pins} select={onShopClick} />}
      {/* Sleek Restrained Store Badges (keep 3D architecture center-stage!) */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {!street && labels.map((lb) => {
          if (!lb.visible) return null;
          const isSelected = selectedStoreId === lb.id;
          const dotColor =
            lb.status === 'overloaded'
              ? 'bg-red-500 shadow-red-500/80'
              : lb.status === 'busy'
              ? 'bg-amber-400 shadow-amber-400/80'
              : lb.status === 'cold'
              ? 'bg-sky-400 shadow-sky-400/80'
              : 'bg-emerald-400 shadow-emerald-400/80';

          return (
            <button
              key={lb.id}
              type="button"
              onClick={() => onSelectStore(lb.id)}
              style={{
                transform: `translate(${lb.x}px, ${lb.y}px) translate(-50%, -100%)`,
              }}
              className={`group pointer-events-auto absolute left-0 top-0 flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium shadow-md backdrop-blur-md transition-all hover:z-30 hover:scale-105 hover:border-white/70 ${
                isSelected
                  ? 'z-30 scale-105 border-cyan-300 bg-slate-950/92 text-white ring-2 ring-cyan-400/50'
                  : 'z-10 border-white/20 bg-slate-950/72 text-slate-100'
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full shadow-sm ${dotColor}`} />
              <span className="whitespace-nowrap">{lb.shortName}</span>
              {!lb.isOpen ? (
                <span className="text-[9px] text-slate-400">闭</span>
              ) : lb.waitMins >= 18 ? (
                <span className="rounded bg-red-500/35 px-1 text-[9px] text-red-200">
                  等{lb.waitMins}m
                </span>
              ) : (
                <span className="hidden font-mono text-[9px] text-emerald-300 group-hover:inline">
                  {lb.entryRatePct}%
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
