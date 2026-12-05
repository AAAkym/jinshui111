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
  /** Call every frame with delta time & current movement speed (0 = idle, >0 = walking/running) */
  updateAnimation: (elapsed: number, speedRatio: number) => void;
}

function createToastedBunTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(128, 100, 18, 128, 128, 135);
  grad.addColorStop(0, '#f3a74c');
  grad.addColorStop(0.55, '#e2882d');
  grad.addColorStop(1, '#c46b1a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Soft plush/baked crumb micro-texture
  for (let i = 0; i < 1800; i++) {
    const x = ((i * 73) % 251) + 2;
    const y = ((i * 137) % 251) + 2;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 224, 170, 0.14)' : 'rgba(130, 58, 12, 0.12)';
    ctx.fillRect(x, y, 2.5, 2.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBeefPattyTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#5c2410';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1500; i++) {
    const x = (i * 59) % size;
    const y = (i * 113) % size;
    const r = 2 + (i % 4);
    ctx.fillStyle =
      i % 3 === 0 ? '#3e1608' : i % 3 === 1 ? '#783318' : '#4d1d0c';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Creates a wavy sinusoidal ruffled green lettuce collar ring */
function createLettuceFrillMesh(
  innerRadius: number,
  outerRadius: number,
  waves: number,
  waveAmp: number,
  thickness: number,
  mat: THREE.Material
): THREE.Mesh {
  const radialSegs = 72;
  const ringSegs = 6;
  const geo = new THREE.BufferGeometry();
  const positions: number[] = [];
  const indices: number[] = [];

  for (let j = 0; j <= ringSegs; j++) {
    const v = j / ringSegs;
    const r = THREE.MathUtils.lerp(innerRadius, outerRadius, v);
    const ampScale = Math.pow(v, 1.35);
    for (let i = 0; i <= radialSegs; i++) {
      const u = (i / radialSegs) * Math.PI * 2;
      const ripple =
        Math.sin(u * waves) * waveAmp * ampScale +
        Math.cos(u * waves * 2 + 0.7) * (waveAmp * 0.35) * ampScale;
      const rad = r + Math.sin(u * waves * 1.5) * 0.04 * ampScale;
      const x = Math.cos(u) * rad;
      const z = Math.sin(u) * rad;
      const y = ripple;
      positions.push(x, y, z);
    }
  }

  const stride = radialSegs + 1;
  for (let j = 0; j < ringSegs; j++) {
    for (let i = 0; i < radialSegs; i++) {
      const a = j * stride + i;
      const b = a + 1;
      const c = (j + 1) * stride + i;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  // Give lettuce slight thickness by pairing two offset shells in a single mesh group wrapper or thick double-side
  const mesh = new THREE.Mesh(geo, mat);
  mesh.scale.y = 1 + thickness;
  mesh.castShadow = true;
  return mesh;
}

/**
 * Builds the adorable 3D Chubby Sesame-Burger Mascot matching the front/side/back reference sheet!
 * Total standing height ≈ 1.85 world units (clearly visible on street & cozy inside shops).
 */
export function createBurgerMascot(): BurgerMascotHandle {
  const root = new THREE.Group();

  const bunTex = createToastedBunTexture();
  const pattyTex = createBeefPattyTexture();

  const matYellowPlush = new THREE.MeshStandardMaterial({
    color: '#ffe066',
    roughness: 0.78,
    metalness: 0.02,
  });
  const matBun = new THREE.MeshStandardMaterial({
    map: bunTex,
    roughness: 0.82,
    metalness: 0.02,
  });
  const matSesame = new THREE.MeshStandardMaterial({
    color: '#fff9e6',
    roughness: 0.55,
  });
  const matLettuce = new THREE.MeshStandardMaterial({
    color: '#8ce02c',
    roughness: 0.65,
    side: THREE.DoubleSide,
  });
  const matTomato = new THREE.MeshStandardMaterial({
    color: '#ef2323',
    roughness: 0.38,
  });
  const matPatty = new THREE.MeshStandardMaterial({
    map: pattyTex,
    bumpMap: pattyTex,
    bumpScale: 0.04,
    roughness: 0.9,
  });
  const matStrapRed = new THREE.MeshStandardMaterial({
    color: '#dc1f26',
    roughness: 0.5,
  });
  const matGoldCoin = new THREE.MeshStandardMaterial({
    color: '#f5c542',
    roughness: 0.3,
    metalness: 0.78,
  });
  const matIris = new THREE.MeshStandardMaterial({
    color: '#b7d99b',
    roughness: 0.35,
  });
  const matPupil = new THREE.MeshStandardMaterial({
    color: '#11161d',
    roughness: 0.12,
  });
  const matHighlight = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const matBlush = new THREE.MeshBasicMaterial({
    color: '#fb923c',
    transparent: true,
    opacity: 0.28,
  });

  // Soft ground shadow disc right under the mascot's feet
  const footShadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.62, 24),
    new THREE.MeshBasicMaterial({
      color: '#090d16',
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    })
  );
  footShadow.rotation.x = -Math.PI / 2;
  footShadow.position.y = 0.03;
  root.add(footShadow);

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // ==================== 1. STUBBY LEGS ====================
  const makeLeg = (xSign: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(xSign * 0.23, 0.32, 0);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.145, 0.16, 8, 14), matYellowPlush);
    leg.position.y = -0.14;
    leg.castShadow = true;
    pivot.add(leg);

    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), matYellowPlush);
    foot.scale.set(1.0, 0.62, 1.22);
    foot.position.set(0, -0.25, 0.04);
    foot.castShadow = true;
    pivot.add(foot);
    return pivot;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  bodyGroup.add(leftLeg, rightLeg);

  // ==================== 2. PLUMP PEAR-SHAPED YELLOW TORSO ====================
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.46, 24, 20), matYellowPlush);
  torso.scale.set(1.02, 0.96, 0.92);
  torso.position.set(0, 0.56, 0);
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyGroup.add(torso);

  // Gold embossed medallion charm gleaming right below burger bun chin
  const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.032, 18), matGoldCoin);
  coin.rotation.x = Math.PI / 2 - 0.14;
  coin.position.set(0, 0.77, 0.445);
  bodyGroup.add(coin);

  // Red diagonal crossbody strap from left shoulder (+X, high) down to mini-burger purse (-X, hip)!
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.462, 0.026, 10, 40), matStrapRed);
  strap.position.set(0, 0.59, 0.01);
  strap.rotation.order = 'ZXY';
  strap.rotation.y = Math.PI / 2;
  strap.rotation.z = -0.66;
  strap.scale.set(0.95, 1.04, 1.02);
  bodyGroup.add(strap);

  // Cute Mini-Burger Crossbody Purse on front-right hip!
  const bagGroup = new THREE.Group();
  bagGroup.position.set(-0.34, 0.44, 0.31);
  bagGroup.rotation.set(0.1, -0.35, 0.18);

  const miniTopBun = new THREE.Mesh(
    new THREE.SphereGeometry(0.125, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
    matBun
  );
  miniTopBun.position.y = 0.03;
  bagGroup.add(miniTopBun);

  const miniLettuce = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.024, 8, 16), matLettuce);
  miniLettuce.rotation.x = Math.PI / 2;
  miniLettuce.position.y = 0.02;
  bagGroup.add(miniLettuce);

  const miniPatty = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.118, 0.045, 14), matPatty);
  miniPatty.position.y = -0.015;
  bagGroup.add(miniPatty);

  const miniCheese = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.015, 0.18),
    new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.5 })
  );
  miniCheese.position.y = 0.008;
  miniCheese.rotation.y = Math.PI / 4;
  bagGroup.add(miniCheese);

  const miniBotBun = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.10, 0.045, 14), matBun);
  miniBotBun.position.y = -0.055;
  bagGroup.add(miniBotBun);

  bodyGroup.add(bagGroup);

  // ==================== 3. CUTE STUBBY ARMS ====================
  const makeArm = (xSign: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(xSign * 0.43, 0.72, 0.02);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.2, 8, 12), matYellowPlush);
    arm.position.set(xSign * 0.07, -0.14, 0);
    arm.rotation.z = xSign * 0.36;
    arm.castShadow = true;
    pivot.add(arm);
    return pivot;
  };
  const leftArm = makeArm(1);
  const rightArm = makeArm(-1);
  bodyGroup.add(leftArm, rightArm);

  // ==================== 4. HEAD & MULTI-LAYER SESAME BURGER HOOD ====================
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.24, 0);
  bodyGroup.add(headGroup);

  // Inner round butter-yellow plush head shifted slightly forward (+z is forward!)
  const faceSphere = new THREE.Mesh(new THREE.SphereGeometry(0.50, 28, 24), matYellowPlush);
  faceSphere.scale.set(1.06, 0.92, 0.98);
  faceSphere.position.set(0, 0.0, 0.12);
  faceSphere.castShadow = true;
  headGroup.add(faceSphere);

  // Eyes (+z front face: big mint-green iris + glossy dark pupil + white catchlights!)
  for (const xSign of [-1, 1]) {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(xSign * 0.21, 0.06, 0.58);
    eyeGroup.rotation.y = xSign * 0.28;
    eyeGroup.rotation.x = -0.08;

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.088, 16, 14), matIris);
    iris.scale.set(1, 1.08, 0.38);
    eyeGroup.add(iris);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 12), matPupil);
    pupil.scale.set(1, 1.08, 0.42);
    pupil.position.z = 0.018;
    eyeGroup.add(pupil);

    const catchlight1 = new THREE.Mesh(new THREE.SphereGeometry(0.019, 8, 8), matHighlight);
    catchlight1.position.set(xSign * -0.02, 0.026, 0.042);
    eyeGroup.add(catchlight1);

    const catchlight2 = new THREE.Mesh(new THREE.SphereGeometry(0.01, 6, 6), matHighlight);
    catchlight2.position.set(xSign * 0.022, -0.02, 0.04);
    eyeGroup.add(catchlight2);

    // Rosy cheek blush
    const blush = new THREE.Mesh(new THREE.CircleGeometry(0.085, 14), matBlush);
    blush.position.set(xSign * 0.11, -0.11, 0.01);
    blush.rotation.y = xSign * 0.22;
    eyeGroup.add(blush);

    headGroup.add(eyeGroup);
  }

  // Cute curved happy smile arc on front face
  const smileCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-0.085, -0.055, 0.605),
    new THREE.Vector3(0, -0.095, 0.625),
    new THREE.Vector3(0.085, -0.055, 0.605)
  );
  const smileMesh = new THREE.Mesh(
    new THREE.TubeGeometry(smileCurve, 14, 0.012, 6, false),
    matPupil
  );
  headGroup.add(smileMesh);

  // Bottom Burger Bun Collar Ring wrapping around neck & back
  const bottomBun = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.155, 14, 32), matBun);
  bottomBun.rotation.x = Math.PI / 2 + 0.06;
  bottomBun.scale.set(1.12, 1.06, 0.72);
  bottomBun.position.set(0, -0.29, -0.02);
  bottomBun.castShadow = true;
  headGroup.add(bottomBun);

  // Lower Ruffled Green Lettuce Frill
  const lowerLettuce = createLettuceFrillMesh(0.36, 0.66, 11, 0.055, 0.2, matLettuce);
  lowerLettuce.position.set(0, -0.19, -0.02);
  lowerLettuce.rotation.x = 0.06;
  headGroup.add(lowerLettuce);

  // Thick Juicy Grilled Beef Patty Ring (visible on sides & back, framing the yellow face in front!)
  const pattyArc = new THREE.Mesh(
    new THREE.TorusGeometry(0.46, 0.135, 14, 32, Math.PI * 1.48),
    matPatty
  );
  pattyArc.rotation.x = Math.PI / 2;
  // Center the open gap of the torus at +Z (front face) so patty wraps left, back, and right!
  pattyArc.rotation.z = Math.PI * 0.76;
  pattyArc.scale.set(1.12, 1.1, 0.82);
  pattyArc.position.set(0, -0.07, -0.04);
  pattyArc.castShadow = true;
  headGroup.add(pattyArc);

  // Upper Ruffled Green Lettuce Frill (arching gracefully above the eyes in front & rippling around back!)
  const upperLettuce = createLettuceFrillMesh(0.38, 0.72, 12, 0.075, 0.25, matLettuce);
  upperLettuce.position.set(0, 0.13, -0.01);
  upperLettuce.rotation.x = -0.18;
  headGroup.add(upperLettuce);

  // Cute Red Tomato Slice tucked under upper bun on left-front side (matching turnaround!)
  const tomato = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.055, 18), matTomato);
  tomato.position.set(-0.38, 0.20, 0.16);
  tomato.rotation.z = 0.42;
  tomato.rotation.x = -0.24;
  headGroup.add(tomato);

  // Top Golden Toasted Sesame Burger Bun Dome!
  const topBun = new THREE.Mesh(
    new THREE.SphereGeometry(0.64, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.54),
    matBun
  );
  topBun.scale.set(1.06, 0.86, 1.04);
  topBun.position.set(0, 0.11, -0.02);
  topBun.rotation.x = -0.14;
  topBun.castShadow = true;
  headGroup.add(topBun);

  // 22 Cream-White Oval Sesame Seeds lying flat & tangent on Top Bun Dome!
  const seedGeo = new THREE.SphereGeometry(0.028, 8, 6);
  seedGeo.scale(0.85, 0.32, 1.55); // Y is thin thickness axis, Z is oval length
  const upVec = new THREE.Vector3(0, 1, 0);
  const seedAngles: [number, number][] = [
    [0.18, 0.0], [0.22, 1.2], [0.20, 2.5], [0.21, 3.8], [0.19, 5.1],
    [0.42, 0.4], [0.45, 1.1], [0.43, 1.9], [0.46, 2.7], [0.44, 3.5],
    [0.45, 4.3], [0.41, 5.0], [0.44, 5.8],
    [0.64, 0.2], [0.66, 0.9], [0.63, 1.6], [0.66, 2.3], [0.65, 3.1],
    [0.64, 3.9], [0.65, 4.7], [0.63, 5.5], [0.08, 0.8],
  ];
  for (const [phi, theta] of seedAngles) {
    const seed = new THREE.Mesh(seedGeo, matSesame);
    const r = 0.642;
    const localPos = new THREE.Vector3(
      r * Math.sin(phi) * Math.cos(theta) * 1.06,
      r * Math.cos(phi) * 0.86,
      r * Math.sin(phi) * Math.sin(theta) * 1.04
    );
    localPos.applyAxisAngle(new THREE.Vector3(1, 0, 0), -0.14);
    const normal = localPos.clone().normalize();
    seed.quaternion.setFromUnitVectors(upVec, normal);
    seed.position.set(localPos.x, localPos.y + 0.11, localPos.z - 0.02);
    headGroup.add(seed);
  }

  // ==================== 5. BOUNCY WADDLING WALK & IDLE ANIMATION ====================
  let walkPhase = 0;
  let lastElapsed = 0;

  const updateAnimation = (elapsed: number, speedRatio: number) => {
    const dt = Math.min(0.05, Math.max(0, elapsed - lastElapsed));
    lastElapsed = elapsed;

    if (speedRatio > 0.03) {
      walkPhase += dt * (7.5 + speedRatio * 5.5);
      const stride = Math.min(1, speedRatio);

      // Alternating stubby leg waddle
      leftLeg.rotation.x = Math.sin(walkPhase) * 0.62 * stride;
      rightLeg.rotation.x = -Math.sin(walkPhase) * 0.62 * stride;

      // Opposite stubby arm swing
      leftArm.rotation.x = -Math.sin(walkPhase) * 0.55 * stride;
      rightArm.rotation.x = Math.sin(walkPhase) * 0.55 * stride;

      // Joyful chubby waddle bounce & side-to-side roll!
      bodyGroup.position.y = Math.abs(Math.sin(walkPhase)) * 0.11 * stride;
      bodyGroup.rotation.z = Math.cos(walkPhase) * 0.075 * stride;
      headGroup.rotation.z = -Math.cos(walkPhase) * 0.05 * stride;
      headGroup.rotation.x = 0.05 * stride;

      // Mini-burger purse bounce
      bagGroup.position.y = 0.44 + Math.abs(Math.cos(walkPhase)) * 0.035 * stride;
      footShadow.scale.setScalar(1 - Math.abs(Math.sin(walkPhase)) * 0.12 * stride);
    } else {
      // Cute gentle idle breathing & curious head sway
      leftLeg.rotation.x = THREE.MathUtils.lerp(leftLeg.rotation.x, 0, 0.15);
      rightLeg.rotation.x = THREE.MathUtils.lerp(rightLeg.rotation.x, 0, 0.15);
      leftArm.rotation.x = THREE.MathUtils.lerp(leftArm.rotation.x, 0, 0.15);
      rightArm.rotation.x = THREE.MathUtils.lerp(rightArm.rotation.x, 0, 0.15);

      bodyGroup.position.y = Math.sin(elapsed * 2.6) * 0.025;
      bodyGroup.rotation.z = THREE.MathUtils.lerp(bodyGroup.rotation.z, 0, 0.12);
      headGroup.rotation.z = Math.sin(elapsed * 1.5) * 0.035;
      headGroup.rotation.y = Math.sin(elapsed * 0.9) * 0.08;
      headGroup.rotation.x = THREE.MathUtils.lerp(headGroup.rotation.x, 0, 0.12);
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
