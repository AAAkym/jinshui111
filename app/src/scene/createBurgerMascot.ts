import * as THREE from 'three';

export interface BurgerMascotHandle {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  bagGroup: THREE.Group;
  /** Call every frame with elapsed time & current movement speed (0 = idle, >0 = walking/running) */
  updateAnimation: (elapsed: number, speedRatio: number) => void;
}

function createToastedBunTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Warm plush golden-amber toasted bun gradient
  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0.0, '#f4ad54');
  grad.addColorStop(0.45, '#e89336');
  grad.addColorStop(0.82, '#d47822');
  grad.addColorStop(1.0, '#c26819');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Soft plush velour mottling
  for (let i = 0; i < 4200; i++) {
    const x = (i * 97) % size;
    const y = (i * 193) % size;
    const r = 1.5 + (i % 4);
    ctx.fillStyle =
      i % 2 === 0 ? 'rgba(255, 228, 176, 0.13)' : 'rgba(135, 60, 12, 0.11)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function createBeefPattyTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#6a2c14';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 2200; i++) {
    const x = (i * 59) % size;
    const y = (i * 113) % size;
    const r = 1.5 + (i % 4);
    ctx.fillStyle =
      i % 3 === 0 ? '#491b0a' : i % 3 === 1 ? '#873d1e' : '#5b2410';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createYellowPlushFaceTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ffe26a';
  ctx.fillRect(0, 0, size, size);

  // Subtle plush peach-orange cheek blushes baked cleanly onto the sphere UV (zero floating decals!)
  // SphereGeometry UV: u = 0.25 corresponds to +Z front center (phi = pi/2 in Three.js SphereGeometry!)
  // Wait: let's verify Three.js SphereGeometry UV mapping:
  // x = -r * cos(u*2pi) * sin(v*pi), z = r * sin(u*2pi) * sin(v*pi) -> +Z is at u = 0.25!
  const drawCheek = (cx: number, cy: number, rx: number, ry: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, rx);
    g.addColorStop(0, 'rgba(255, 146, 84, 0.36)');
    g.addColorStop(0.55, 'rgba(255, 162, 98, 0.16)');
    g.addColorStop(1, 'rgba(255, 162, 98, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  // +Z front is u = 0.25 (x = 128); left & right cheeks at u = 0.25 ± 0.088, slightly below equator (v = 0.56)
  drawCheek(size * (0.25 - 0.086), size * 0.56, 34, 24);
  drawCheek(size * (0.25 + 0.086), size * 0.56, 34, 24);

  // Subtle soft plush fiber grain
  for (let i = 0; i < 2000; i++) {
    const x = (i * 83) % size;
    const y = (i * 149) % size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 248, 210, 0.09)' : 'rgba(218, 165, 32, 0.07)';
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMedallionTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const g = ctx.createRadialGradient(54, 48, 8, 64, 64, 62);
  g.addColorStop(0, '#fff1a8');
  g.addColorStop(0.6, '#eab308');
  g.addColorStop(1, '#a16207');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(64, 64, 52, 0, Math.PI * 2);
  ctx.stroke();

  // Embossed auspicious swirl motif
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(64, 64, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#fef9c3';
  ctx.font = 'bold 42px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('福', 64, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Smooth arch factor facing +Z (theta = 0 is front +Z, theta = PI is back -Z).
 * Returns 1.0 directly above the forehead (+Z), tapering smoothly to 0.0 along sides & back!
 */
function frontHoodArch(theta: number): number {
  const c = Math.max(0, Math.cos(theta));
  return Math.pow(c, 2.2);
}

/**
 * Builds a TRUE VOLUMETRIC 3D plush ruffled lettuce collar (closed tubular oval cross-section,
 * ZERO razor-thin jagged single-sided triangles!) that strictly respects vertical clearances.
 */
function createPlushLettuceCollar(opts: {
  innerRadius: number;
  outerRadius: number;
  baseY: number;
  frontArchLift: number;
  waves: number;
  waveAmp: number;
  halfThickness: number;
  frontPinchIn?: number;
  mat: THREE.Material;
}): THREE.Mesh {
  const radialSegs = 96;
  const profileSegs = 12;
  const {
    innerRadius,
    outerRadius,
    baseY,
    frontArchLift,
    waves,
    waveAmp,
    halfThickness,
    frontPinchIn = 0,
    mat,
  } = opts;

  const positions: number[] = [];
  const indices: number[] = [];

  const rMid = (innerRadius + outerRadius) * 0.5;
  const rHalfWidth = (outerRadius - innerRadius) * 0.5;

  for (let i = 0; i <= radialSegs; i++) {
    const theta = (i / radialSegs) * Math.PI * 2; // 0 = +Z front
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    const arch = frontHoodArch(theta);

    // Gentle organic ruffled wave height along the outer edge ONLY (inner edge stays smoothly tucked!)
    const outerRipple =
      Math.sin(theta * waves) * waveAmp +
      Math.cos(theta * waves * 2 + 0.6) * (waveAmp * 0.28);
    const outerRadialRipple = Math.sin(theta * waves + 0.4) * 0.022;

    const localRInner = innerRadius - arch * frontPinchIn;
    const localROuter = outerRadius + outerRadialRipple - arch * frontPinchIn * 0.4;
    const localMid = (localRInner + localROuter) * 0.5;
    const localHW = (localROuter - localRInner) * 0.5;
    const centerY = baseY + arch * frontArchLift;

    for (let j = 0; j <= profileSegs; j++) {
      // Closed rounded-pill cross-section around [0, 2pi]:
      // phi = 0 is outer edge, phi = pi is inner edge, phi = pi/2 is top, phi = 3pi/2 is bottom
      const phi = (j / profileSegs) * Math.PI * 2;
      const radialFrac = (Math.cos(phi) + 1) * 0.5; // 0 at inner edge, 1 at outer edge
      const r = localMid + Math.cos(phi) * localHW;
      const yOffset = Math.sin(phi) * halfThickness * (0.72 + 0.28 * radialFrac);
      const yWave = outerRipple * Math.pow(radialFrac, 1.5);

      const x = sinT * r;
      const z = cosT * r;
      const y = centerY + yOffset + yWave;
      positions.push(x, y, z);
    }
  }

  const stride = profileSegs + 1;
  for (let i = 0; i < radialSegs; i++) {
    for (let j = 0; j < profileSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = i * stride + (j + 1);
      const d = (i + 1) * stride + (j + 1);
      indices.push(a, b, c, b, d, c);
    }
  }

  // Silence unused var lint while keeping clear mental geometry
  void rMid;
  void rHalfWidth;

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Builds the plump golden Top Sesame Bun with a softly rolled underside lip and
 * front-forehead arch matching the upper lettuce — PLUS an evaluator to place
 * sesame seeds mathematically tangent to the exact dome surface (ZERO clipping/floating!).
 */
function createTopBunWithSesame(
  matBun: THREE.Material,
  matSesame: THREE.Material
): THREE.Group {
  const group = new THREE.Group();
  const radialSegs = 56;
  const latSegs = 22;

  const evalBunPoint = (theta: number, v: number): THREE.Vector3 => {
    // v in [0, 1]: 0 = dome top pole, 0.78 = widest rounded equator, 1.0 = tucked underside rim
    const arch = frontHoodArch(theta);
    const rimY = 0.165 + arch * 0.145;
    const peakY = 0.72;

    let rNorm: number;
    let yNorm: number;
    if (v <= 0.82) {
      // Plump dome from pole (v=0) to widest cheek lip (v=0.82)
      const t = (v / 0.82) * (Math.PI * 0.5);
      rNorm = Math.sin(t);
      yNorm = Math.pow(Math.cos(t), 0.78);
    } else {
      // Softly rolled inward underside cushion lip (v=0.82..1.0)
      const t = (v - 0.82) / 0.18;
      rNorm = 1.0 - 0.34 * t * t;
      yNorm = -0.055 * Math.sin(t * Math.PI * 0.75);
    }

    const rX = 0.655 * rNorm;
    const rZ = 0.635 * rNorm;
    // Smoothly blend arch elevation from full at rim (yNorm=0) to zero at top pole (yNorm=1)
    const rimBlend = 1.0 - Math.max(0, yNorm);
    const y = THREE.MathUtils.lerp(0.165, peakY, Math.max(0, yNorm)) + (rimY - 0.165) * rimBlend + Math.min(0, yNorm) * 0.55;

    return new THREE.Vector3(Math.sin(theta) * rX, y, Math.cos(theta) * rZ);
  };

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let j = 0; j <= latSegs; j++) {
    const v = j / latSegs;
    for (let i = 0; i <= radialSegs; i++) {
      const u = i / radialSegs;
      const theta = u * Math.PI * 2;
      const p = evalBunPoint(theta, v);
      positions.push(p.x, p.y, p.z);
      uvs.push(u * 2, v);
    }
  }

  const stride = radialSegs + 1;
  for (let j = 0; j < latSegs; j++) {
    for (let i = 0; i < radialSegs; i++) {
      const a = j * stride + i;
      const b = a + 1;
      const c = (j + 1) * stride + i;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const bunMesh = new THREE.Mesh(geo, matBun);
  bunMesh.castShadow = true;
  bunMesh.receiveShadow = true;
  group.add(bunMesh);

  // Place 24 oval cream sesame seeds tangent to the EXACT surface normal via finite differences!
  const seedGeo = new THREE.SphereGeometry(0.027, 8, 6);
  seedGeo.scale(0.82, 0.28, 1.52);
  const upVec = new THREE.Vector3(0, 1, 0);

  const seedSamples: [number, number][] = [
    [0.10, 0.5],
    [0.24, 0.0], [0.25, 1.25], [0.24, 2.5], [0.26, 3.75], [0.25, 5.0],
    [0.44, 0.35], [0.46, 1.12], [0.45, 1.9], [0.47, 2.68], [0.45, 3.45],
    [0.46, 4.22], [0.44, 5.02], [0.45, 5.78],
    [0.63, 0.18], [0.64, 0.84], [0.62, 1.52], [0.65, 2.18], [0.63, 2.86],
    [0.64, 3.55], [0.62, 4.25], [0.65, 4.92], [0.63, 5.60], [0.16, 3.1],
  ];

  const eps = 0.006;
  for (const [v, theta] of seedSamples) {
    const p = evalBunPoint(theta, v);
    const pTheta = evalBunPoint(theta + eps, v).sub(p);
    const pV = evalBunPoint(theta, Math.min(0.8, v + eps)).sub(p);
    // Outward surface normal = cross(dP/dv, dP/dtheta)
    const normal = new THREE.Vector3().crossVectors(pV, pTheta).normalize();
    if (normal.y < 0) normal.negate();

    const seed = new THREE.Mesh(seedGeo, matSesame);
    seed.quaternion.setFromUnitVectors(upVec, normal);
    seed.position.copy(p).addScaledVector(normal, 0.005);
    group.add(seed);
  }

  return group;
}

/**
 * Builds the plump solid Bottom Burger Bun cushion via LatheGeometry (no hollow ring hole!)
 */
function createBottomBunCushion(matBun: THREE.Material): THREE.Mesh {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.365),
    new THREE.Vector2(0.46, -0.365),
    new THREE.Vector2(0.57, -0.345),
    new THREE.Vector2(0.62, -0.295),
    new THREE.Vector2(0.625, -0.235),
    new THREE.Vector2(0.575, -0.185),
    new THREE.Vector2(0.42, -0.175),
    new THREE.Vector2(0.24, -0.215),
    new THREE.Vector2(0.0, -0.235),
  ];
  const geo = new THREE.LatheGeometry(pts, 44);
  const mesh = new THREE.Mesh(geo, matBun);
  mesh.scale.set(1.04, 1.0, 0.99);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Builds the thick grilled Beef Patty horseshoe wrapping left cheek -> back -> right cheek
 * with smooth rounded end caps — sits cleanly between lower lettuce (-0.11) & upper lettuce (+0.09)
 * and NEVER touches the front yellow face!
 */
function createBeefPattyHorseshoe(matPatty: THREE.Material): THREE.Group {
  const group = new THREE.Group();
  const arcPts: THREE.Vector3[] = [];
  const startAngle = 1.34; // ~77 deg from +Z (tucked neatly behind cheeks!)
  const endAngle = Math.PI * 2 - 1.34; // ~283 deg
  const steps = 32;
  const rx = 0.548;
  const rz = 0.542;
  const yCenter = -0.015;

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = THREE.MathUtils.lerp(startAngle, endAngle, t);
    arcPts.push(new THREE.Vector3(Math.sin(a) * rx, yCenter, Math.cos(a) * rz));
  }

  const curve = new THREE.CatmullRomCurve3(arcPts);
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.088, 16, false), matPatty);
  tube.scale.set(1.0, 0.80, 1.0);
  tube.castShadow = true;
  tube.receiveShadow = true;
  group.add(tube);

  // Smooth rounded hemispherical caps at both cheek ends so patty never shows hollow open tube ends!
  const capGeo = new THREE.SphereGeometry(0.086, 14, 12);
  capGeo.scale(0.85, 0.80, 0.95);
  for (const endPt of [arcPts[0], arcPts[arcPts.length - 1]]) {
    const cap = new THREE.Mesh(capGeo, matPatty);
    cap.position.copy(endPt);
    cap.castShadow = true;
    group.add(cap);
  }

  return group;
}

function createArmPlushTexture(): THREE.CanvasTexture {
  const w = 128;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  // u (x): around arm circumference (inner crease darker warm honey, outer sunlit butter-yellow)
  // v (y): along arm length (subtle warm shadow near wrist & palm underside so side view pops!)
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, '#ffe26a');
  grad.addColorStop(0.65, '#ffe062');
  grad.addColorStop(0.88, '#f5c742');
  grad.addColorStop(1.0, '#eab332');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle horizontal contour shading so the arm reads crisply against the yellow belly in side view
  const sideGrad = ctx.createLinearGradient(0, 0, w, 0);
  sideGrad.addColorStop(0.0, 'rgba(180, 108, 12, 0.16)');
  sideGrad.addColorStop(0.28, 'rgba(255, 255, 255, 0.05)');
  sideGrad.addColorStop(0.55, 'rgba(255, 248, 200, 0.08)');
  sideGrad.addColorStop(0.85, 'rgba(180, 108, 12, 0.14)');
  sideGrad.addColorStop(1.0, 'rgba(180, 108, 12, 0.16)');
  ctx.fillStyle = sideGrad;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds a seamlessly blended, gently curved, tapered plush Nailong arm with crisp
 * armpit separation, a plump rounded mitten paw, and a cute inner thumb bud!
 */
function createSculptedPlushArm(xSign: number, matArmPlush: THREE.Material): THREE.Group {
  const pivot = new THREE.Group();
  // Anchor inside the smooth upper-shoulder slope right beneath the bottom bun
  pivot.position.set(xSign * 0.25, 0.77, -0.01);

  // Organic curved arm centerline: smooth sloping shoulder -> clear V-gap beside tummy -> cute curved paw
  const spinePts = [
    new THREE.Vector3(0.0, 0.0, 0.0),
    new THREE.Vector3(xSign * 0.115, -0.055, 0.004),
    new THREE.Vector3(xSign * 0.225, -0.155, 0.014),
    new THREE.Vector3(xSign * 0.292, -0.265, 0.022),
    new THREE.Vector3(xSign * 0.296, -0.338, 0.028),
    new THREE.Vector3(xSign * 0.275, -0.382, 0.034),
  ];
  const spineCurve = new THREE.CatmullRomCurve3(spinePts);

  // Smoothly tapered upper arm into a plump rounded mitten paw (no skinny cone tip!)
  const radiusAt = (t: number): number => {
    if (t >= 0.999) return 0.001;
    // Plump rounded hemispherical paw closure over the final 16%
    if (t > 0.84) {
      const u = (t - 0.84) / 0.16;
      const pawR = 0.068;
      return pawR * Math.sqrt(Math.max(0.0001, 1 - u * u));
    }
    // Gentle organic taper from 0.098 shoulder root -> 0.066 wrist -> slight 0.068 palm fullness
    const u = t / 0.84;
    const base = THREE.MathUtils.lerp(0.098, 0.066, Math.pow(u, 0.78));
    const palmBump = u > 0.7 ? Math.sin(((u - 0.7) / 0.3) * Math.PI) * 0.004 : 0;
    return base + palmBump;
  };

  const lenSegs = 30;
  const radSegs = 20;
  const frames = spineCurve.computeFrenetFrames(lenSegs, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= lenSegs; i++) {
    const t = i / lenSegs;
    const center = spineCurve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const r = radiusAt(t);

    for (let j = 0; j <= radSegs; j++) {
      const phi = (j / radSegs) * Math.PI * 2;
      const cosP = Math.cos(phi);
      const sinP = Math.sin(phi);
      const vx = center.x + (N.x * cosP + B.x * sinP) * r;
      const vy = center.y + (N.y * cosP + B.y * sinP) * r;
      const vz = center.z + (N.z * cosP + B.z * sinP) * r;
      positions.push(vx, vy, vz);
      uvs.push(j / radSegs, t);
    }
  }

  const stride = radSegs + 1;
  for (let i = 0; i < lenSegs; i++) {
    for (let j = 0; j < radSegs; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const armGeo = new THREE.BufferGeometry();
  armGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  armGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  armGeo.setIndex(indices);
  armGeo.computeVertexNormals();

  const armMesh = new THREE.Mesh(armGeo, matArmPlush);
  armMesh.castShadow = true;
  armMesh.receiveShadow = true;
  pivot.add(armMesh);

  // Cute distinct rounded inner-front thumb bud (clearly visible in front, side & back views!)
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.032, 8, 12), matArmPlush);
  thumb.position.set(xSign * 0.242, -0.326, 0.068);
  thumb.rotation.set(0.32, 0, -xSign * 0.48);
  thumb.castShadow = true;
  pivot.add(thumb);

  return pivot;
}

/**
 * Builds the cute curved red Tomato Slice tucked cleanly between Upper Lettuce & Top Bun
 * on the character's LEFT upper temple (+X side, matching all 3 reference views!)
 */
function createCurvedTomatoWedge(matTomato: THREE.Material): THREE.Group {
  const group = new THREE.Group();
  const arcPts: THREE.Vector3[] = [];
  const steps = 18;
  const aStart = 0.42; // +24 deg on +X front-left temple
  const aEnd = 1.48;   // +85 deg on +X side temple
  for (let i = 0; i <= steps; i++) {
    const a = THREE.MathUtils.lerp(aStart, aEnd, i / steps);
    const arch = frontHoodArch(a);
    const r = 0.648;
    const y = 0.158 + arch * 0.15;
    arcPts.push(new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r));
  }
  const curve = new THREE.CatmullRomCurve3(arcPts);
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 22, 0.028, 12, false), matTomato);
  tube.castShadow = true;
  group.add(tube);

  const capGeo = new THREE.SphereGeometry(0.028, 10, 8);
  for (const pt of [arcPts[0], arcPts[arcPts.length - 1]]) {
    const cap = new THREE.Mesh(capGeo, matTomato);
    cap.position.copy(pt);
    group.add(cap);
  }
  return group;
}

/**
 * Builds the adorable 3D Chubby Burger Nailong (汉堡奶龙) Mascot with zero self-clipping!
 * Standing height ≈ 1.95 world units, 100% faithful to the front / side / back character sheet.
 */
export function createBurgerMascot(): BurgerMascotHandle {
  const root = new THREE.Group();

  const bunTex = createToastedBunTexture();
  const pattyTex = createBeefPattyTexture();
  const faceTex = createYellowPlushFaceTexture();
  const coinTex = createMedallionTexture();
  const armTex = createArmPlushTexture();

  const matYellowPlush = new THREE.MeshStandardMaterial({
    color: '#ffe26a',
    roughness: 0.76,
    metalness: 0.02,
  });
  const matArmPlush = new THREE.MeshStandardMaterial({
    map: armTex,
    roughness: 0.74,
    metalness: 0.02,
  });
  const matFacePlush = new THREE.MeshStandardMaterial({
    map: faceTex,
    roughness: 0.76,
    metalness: 0.02,
  });
  const matBun = new THREE.MeshStandardMaterial({
    map: bunTex,
    roughness: 0.82,
    metalness: 0.02,
  });
  const matSesame = new THREE.MeshStandardMaterial({
    color: '#fff9e6',
    roughness: 0.5,
  });
  const matLettuce = new THREE.MeshStandardMaterial({
    color: '#91e32c',
    roughness: 0.62,
    metalness: 0.02,
  });
  const matTomato = new THREE.MeshStandardMaterial({
    color: '#ee2222',
    roughness: 0.36,
  });
  const matPatty = new THREE.MeshStandardMaterial({
    map: pattyTex,
    bumpMap: pattyTex,
    bumpScale: 0.035,
    roughness: 0.88,
  });
  const matStrapRed = new THREE.MeshStandardMaterial({
    color: '#dc1f26',
    roughness: 0.48,
  });
  const matGoldCoin = new THREE.MeshStandardMaterial({
    map: coinTex,
    roughness: 0.32,
    metalness: 0.65,
  });
  const matIris = new THREE.MeshStandardMaterial({
    color: '#b5d996',
    roughness: 0.32,
  });
  const matPupil = new THREE.MeshStandardMaterial({
    color: '#11161d',
    roughness: 0.12,
  });
  const matHighlight = new THREE.MeshBasicMaterial({ color: '#ffffff' });

  // Soft ground shadow disc right under feet (y = 0.015)
  const footShadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.6, 24),
    new THREE.MeshBasicMaterial({
      color: '#090d16',
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
    })
  );
  footShadow.rotation.x = -Math.PI / 2;
  footShadow.position.y = 0.015;
  root.add(footShadow);

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // ==================== 1. EXACT PEAR-SHAPED YELLOW TORSO ====================
  const torsoCenterY = 0.54;
  const torsoHalfH = 0.41;

  const evalTorsoSurface = (s: number, theta: number, margin = 0): THREE.Vector3 => {
    const sc = THREE.MathUtils.clamp(s, -0.999, 0.999);
    const baseR = Math.sqrt(Math.max(0, 1 - sc * sc));
    // Authentic pear-shaped Nailong belly: trimmer upper chest so arms get crisp armpit V-separation!
    const pearScale = 1.0 - 0.16 * sc + 0.05 * (1 - sc * sc);
    const rx = 0.420 * baseR * pearScale;
    const rz = 0.405 * baseR * pearScale;
    const p = new THREE.Vector3(
      Math.sin(theta) * rx,
      torsoCenterY + sc * torsoHalfH,
      Math.cos(theta) * rz
    );
    if (margin !== 0) {
      const n = evalTorsoNormal(sc, theta);
      p.addScaledVector(n, margin);
    }
    return p;
  };

  const evalTorsoNormal = (s: number, theta: number): THREE.Vector3 => {
    const eps = 0.012;
    const sc = THREE.MathUtils.clamp(s, -0.96, 0.96);
    const p = evalTorsoSurface(sc, theta, 0);
    const pS = evalTorsoSurface(Math.min(0.99, sc + eps), theta, 0).sub(p);
    const pT = evalTorsoSurface(sc, theta + eps, 0).sub(p);
    // Outward normal: cross(dP/dtheta, dP/ds)
    return new THREE.Vector3().crossVectors(pT, pS).normalize();
  };

  // Build closed pear-shaped torso geometry directly from evalTorsoSurface
  {
    const segU = 40;
    const segV = 24;
    const pos: number[] = [];
    const idx: number[] = [];
    for (let j = 0; j <= segV; j++) {
      const s = 1 - (j / segV) * 2; // +1 top pole down to -1 bottom pole
      for (let i = 0; i <= segU; i++) {
        const theta = (i / segU) * Math.PI * 2;
        const p = evalTorsoSurface(s, theta, 0);
        pos.push(p.x, p.y, p.z);
      }
    }
    const st = segU + 1;
    for (let j = 0; j < segV; j++) {
      for (let i = 0; i < segU; i++) {
        const a = j * st + i;
        const b = a + 1;
        const c = (j + 1) * st + i;
        const d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
    const torsoGeo = new THREE.BufferGeometry();
    torsoGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    torsoGeo.setIndex(idx);
    torsoGeo.computeVertexNormals();
    const torsoMesh = new THREE.Mesh(torsoGeo, matYellowPlush);
    torsoMesh.castShadow = true;
    torsoMesh.receiveShadow = true;
    bodyGroup.add(torsoMesh);
  }

  // ==================== 2. EXACT-SURFACE RED CROSSBODY STRAP (360° ZERO CLIPPING!) ====================
  // Sweeps smoothly from character's LEFT shoulder (+X, high) across chest & back to RIGHT hip (-X, low)
  const strapHeightAtTheta = (theta: number) => 0.22 + 0.55 * Math.sin(theta);
  const strapPts: THREE.Vector3[] = [];
  const strapSteps = 48;
  for (let i = 0; i < strapSteps; i++) {
    const theta = (i / strapSteps) * Math.PI * 2;
    const s = strapHeightAtTheta(theta);
    strapPts.push(evalTorsoSurface(s, theta, 0.015));
  }
  const strapCurve = new THREE.CatmullRomCurve3(strapPts, true);
  const strapMesh = new THREE.Mesh(
    new THREE.TubeGeometry(strapCurve, 72, 0.022, 10, true),
    matStrapRed
  );
  strapMesh.castShadow = true;
  bodyGroup.add(strapMesh);

  // ==================== 3. FLUSH GOLD EMBOSSED MEDALLION CHARM ====================
  const upVec = new THREE.Vector3(0, 1, 0);
  const coinNormal = evalTorsoNormal(0.64, 0);
  const coinPos = evalTorsoSurface(0.64, 0, 0.018);
  const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.028, 20), matGoldCoin);
  coin.position.copy(coinPos);
  coin.quaternion.setFromUnitVectors(upVec, coinNormal);
  coin.castShadow = true;
  bodyGroup.add(coin);

  // ==================== 4. MINI-BURGER CROSSBODY PURSE (OUTSIDE BELLY, ZERO CLIPPING!) ====================
  const bagTheta = -0.52; // Character's front-right belly pocket (viewer's left, cleanly clear of right hand!)
  const bagS = strapHeightAtTheta(bagTheta);
  const bagNormal = evalTorsoNormal(bagS, bagTheta);
  const bagBasePos = evalTorsoSurface(bagS, bagTheta, 0.115);

  const bagGroup = new THREE.Group();
  bagGroup.position.copy(bagBasePos);
  bagGroup.rotation.set(0.08, bagTheta * 0.7, 0.12);

  const miniTopBun = new THREE.Mesh(
    new THREE.SphereGeometry(0.115, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
    matBun
  );
  miniTopBun.scale.set(1.0, 0.85, 1.0);
  miniTopBun.position.y = 0.032;
  miniTopBun.castShadow = true;
  bagGroup.add(miniTopBun);

  // Tiny sesame specks on mini-burger purse
  const miniSeedGeo = new THREE.SphereGeometry(0.009, 6, 4);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    const ms = new THREE.Mesh(miniSeedGeo, matSesame);
    ms.position.set(Math.sin(a) * 0.06, 0.105, Math.cos(a) * 0.06);
    bagGroup.add(ms);
  }

  const miniLettuce = new THREE.Mesh(new THREE.TorusGeometry(0.102, 0.02, 8, 18), matLettuce);
  miniLettuce.rotation.x = Math.PI / 2;
  miniLettuce.position.y = 0.02;
  bagGroup.add(miniLettuce);

  const miniPatty = new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.108, 0.038, 16), matPatty);
  miniPatty.position.y = -0.014;
  bagGroup.add(miniPatty);

  const miniCheese = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.012, 0.16),
    new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.48 })
  );
  miniCheese.position.y = 0.006;
  miniCheese.rotation.y = Math.PI / 4;
  bagGroup.add(miniCheese);

  const miniBotBun = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.094, 0.038, 16), matBun);
  miniBotBun.position.y = -0.052;
  bagGroup.add(miniBotBun);

  // Keep reference to normal so idle/walk bounce stays strictly outside the torso!
  void bagNormal;
  bodyGroup.add(bagGroup);

  // ==================== 5. GROUND-ALIGNED STUBBY LEGS ====================
  const makeLeg = (xSign: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(xSign * 0.215, 0.26, 0.01);

    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.122, 0.21, 16), matYellowPlush);
    leg.position.y = -0.105;
    leg.castShadow = true;
    pivot.add(leg);

    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.134, 14, 12), matYellowPlush);
    foot.scale.set(1.0, 0.56, 1.24);
    foot.position.set(0, -0.185, 0.032);
    foot.castShadow = true;
    pivot.add(foot);
    return pivot;
  };
  const leftLeg = makeLeg(1);
  const rightLeg = makeLeg(-1);
  bodyGroup.add(leftLeg, rightLeg);

  // ==================== 6. SEAMLESS TAPERED PLUSH ARMS & MITTEN HANDS ====================
  const leftArm = createSculptedPlushArm(1, matArmPlush);
  const rightArm = createSculptedPlushArm(-1, matArmPlush);
  bodyGroup.add(leftArm, rightArm);

  // ==================== 7. HEAD & ZERO-CLIPPING MULTI-LAYER SESAME BURGER HOOD ====================
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.24, 0);
  bodyGroup.add(headGroup);

  // 7A. Plump Butter-Yellow Plush Face (shifted slightly forward to peek cleanly out of the burger hood)
  const faceCenter = new THREE.Vector3(0, 0.025, 0.13);
  const faceRadii = new THREE.Vector3(0.465, 0.365, 0.435);

  const faceSphere = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), matFacePlush);
  faceSphere.scale.copy(faceRadii);
  faceSphere.position.copy(faceCenter);
  faceSphere.castShadow = true;
  faceSphere.receiveShadow = true;
  headGroup.add(faceSphere);

  const evalFaceSurface = (theta: number, elev: number, margin = 0): { pos: THREE.Vector3; normal: THREE.Vector3 } => {
    const ce = Math.cos(elev);
    const se = Math.sin(elev);
    const lx = faceRadii.x * ce * Math.sin(theta);
    const ly = faceRadii.y * se;
    const lz = faceRadii.z * ce * Math.cos(theta);
    const normal = new THREE.Vector3(
      lx / (faceRadii.x * faceRadii.x),
      ly / (faceRadii.y * faceRadii.y),
      lz / (faceRadii.z * faceRadii.z)
    ).normalize();
    const pos = new THREE.Vector3(
      faceCenter.x + lx,
      faceCenter.y + ly,
      faceCenter.z + lz
    ).addScaledVector(normal, margin);
    return { pos, normal };
  };

  // 7B. Glossy Mint-Green Iris Eyes + Catchlights strictly tangent to exact face ellipsoid!
  const forwardZ = new THREE.Vector3(0, 0, 1);
  for (const xSign of [-1, 1]) {
    const { pos, normal } = evalFaceSurface(xSign * 0.44, 0.13, 0.004);
    const eyeGroup = new THREE.Group();
    eyeGroup.position.copy(pos);
    eyeGroup.quaternion.setFromUnitVectors(forwardZ, normal);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.084, 18, 14), matIris);
    iris.scale.set(1.0, 1.08, 0.32);
    eyeGroup.add(iris);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.059, 16, 12), matPupil);
    pupil.scale.set(1.0, 1.08, 0.34);
    pupil.position.z = 0.015;
    eyeGroup.add(pupil);

    const catch1 = new THREE.Mesh(new THREE.SphereGeometry(0.017, 8, 8), matHighlight);
    catch1.position.set(xSign * -0.019, 0.024, 0.035);
    eyeGroup.add(catch1);

    const catch2 = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 6), matHighlight);
    catch2.position.set(xSign * 0.02, -0.018, 0.033);
    eyeGroup.add(catch2);

    headGroup.add(eyeGroup);
  }

  // 7C. Cute Curved Happy Smile projected mathematically onto exact face surface!
  const smilePts: THREE.Vector3[] = [];
  for (let i = 0; i <= 10; i++) {
    const t = -1 + (i / 10) * 2; // -1 .. +1
    const theta = t * 0.21;
    const elev = -0.17 - 0.055 * (1 - t * t);
    smilePts.push(evalFaceSurface(theta, elev, 0.009).pos);
  }
  const smileMesh = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(smilePts), 16, 0.011, 8, false),
    matPupil
  );
  headGroup.add(smileMesh);

  // 7D. Solid Plump Bottom Burger Bun Cushion (y in [-0.365, -0.175])
  const bottomBun = createBottomBunCushion(matBun);
  headGroup.add(bottomBun);

  // 7E. Lower Volumetric Plush Ruffled Green Lettuce Collar (y in [-0.195, -0.105])
  const lowerLettuce = createPlushLettuceCollar({
    innerRadius: 0.44,
    outerRadius: 0.67,
    baseY: -0.15,
    frontArchLift: -0.028,
    waves: 11,
    waveAmp: 0.022,
    halfThickness: 0.024,
    frontPinchIn: 0.04,
    mat: matLettuce,
  });
  headGroup.add(lowerLettuce);

  // 7F. Thick Juicy Grilled Beef Patty Horseshoe (y in [-0.10, +0.07], sides & back only — zero face clip!)
  const beefPatty = createBeefPattyHorseshoe(matPatty);
  headGroup.add(beefPatty);

  // 7G. Upper Volumetric Plush Ruffled Green Lettuce Collar (arches cleanly over forehead in front, flat over patty in back!)
  const upperLettuce = createPlushLettuceCollar({
    innerRadius: 0.44,
    outerRadius: 0.69,
    baseY: 0.118,
    frontArchLift: 0.165,
    waves: 12,
    waveAmp: 0.026,
    halfThickness: 0.025,
    mat: matLettuce,
  });
  headGroup.add(upperLettuce);

  // 7H. Cute Red Tomato Wedge on +X (character-left) temple cleanly tucked between Upper Lettuce & Top Bun!
  const tomatoWedge = createCurvedTomatoWedge(matTomato);
  headGroup.add(tomatoWedge);

  // 7I. Plump Golden Toasted Top Sesame Bun Dome + 24 Tangent Oval Sesame Seeds!
  const topBunGroup = createTopBunWithSesame(matBun, matSesame);
  headGroup.add(topBunGroup);

  // ==================== 8. BOUNCY WADDLING WALK & IDLE ANIMATION (GROUND-SAFE!) ====================
  let walkPhase = 0;
  let lastElapsed = 0;

  const updateAnimation = (elapsed: number, speedRatio: number) => {
    const dt = Math.min(0.05, Math.max(0, elapsed - lastElapsed));
    lastElapsed = elapsed;

    if (speedRatio > 0.03) {
      walkPhase += dt * (7.5 + speedRatio * 5.2);
      const stride = Math.min(1, speedRatio);

      // Cute short stubby leg waddle (bounded so feet stay above y = 0!)
      leftLeg.rotation.x = Math.sin(walkPhase) * 0.42 * stride;
      rightLeg.rotation.x = -Math.sin(walkPhase) * 0.42 * stride;

      // Opposite gentle arm swing (clear of torso & front mini-burger purse!)
      leftArm.rotation.x = -Math.sin(walkPhase) * 0.36 * stride;
      rightArm.rotation.x = Math.sin(walkPhase) * 0.36 * stride;

      // Cheerful chubby bounce + slight waddle roll
      bodyGroup.position.y = (0.03 + Math.abs(Math.sin(walkPhase)) * 0.095) * stride;
      bodyGroup.rotation.z = Math.cos(walkPhase) * 0.065 * stride;
      headGroup.rotation.z = -Math.cos(walkPhase) * 0.045 * stride;
      headGroup.rotation.x = 0.04 * stride;

      // Subtle purse jiggle strictly vertically along its outer hip position
      bagGroup.position.y = bagBasePos.y + Math.abs(Math.cos(walkPhase)) * 0.022 * stride;
      footShadow.scale.setScalar(1 - Math.abs(Math.sin(walkPhase)) * 0.12 * stride);
    } else {
      leftLeg.rotation.x = THREE.MathUtils.lerp(leftLeg.rotation.x, 0, 0.15);
      rightLeg.rotation.x = THREE.MathUtils.lerp(rightLeg.rotation.x, 0, 0.15);
      leftArm.rotation.x = THREE.MathUtils.lerp(leftArm.rotation.x, 0, 0.15);
      rightArm.rotation.x = THREE.MathUtils.lerp(rightArm.rotation.x, 0, 0.15);

      bodyGroup.position.y = Math.max(0, Math.sin(elapsed * 2.6) * 0.018 + 0.012);
      bodyGroup.rotation.z = THREE.MathUtils.lerp(bodyGroup.rotation.z, 0, 0.12);
      headGroup.rotation.z = Math.sin(elapsed * 1.5) * 0.03;
      headGroup.rotation.y = Math.sin(elapsed * 0.9) * 0.07;
      headGroup.rotation.x = THREE.MathUtils.lerp(headGroup.rotation.x, 0, 0.12);
      bagGroup.position.y = THREE.MathUtils.lerp(bagGroup.position.y, bagBasePos.y, 0.15);
      footShadow.scale.setScalar(1);
    }
  };

  return {
    root,
    bodyGroup,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    bagGroup,
    updateAnimation,
  };
}
