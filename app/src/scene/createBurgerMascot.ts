import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export interface BurgerMascotHandle {
  root: THREE.Group;
  updateAnimation: (elapsed: number, speedRatio: number) => void;
}

/** A teal wayfinding robot with sesame-bun headgear and a route badge. */
export function createBurgerMascot(): BurgerMascotHandle {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const teal = new THREE.MeshStandardMaterial({ color: '#168b83', roughness: 0.47, metalness: 0.24 });
  const dark = new THREE.MeshStandardMaterial({ color: '#17343b', roughness: 0.65 });
  const cream = new THREE.MeshStandardMaterial({ color: '#f0e4c8', roughness: 0.58 });
  const screen = new THREE.MeshStandardMaterial({ color: '#142e36', roughness: 0.28, metalness: 0.30 });
  const light = new THREE.MeshStandardMaterial({ color: '#a2ffe9', emissive: '#4fdfc4', emissiveIntensity: 0.55 });
  const orange = new THREE.MeshStandardMaterial({ color: '#e5a04f', roughness: 0.65 });
  const crust = new THREE.MeshStandardMaterial({ color: '#772f1c', roughness: 0.8 });
  const leaf = new THREE.MeshStandardMaterial({ color: '#6e983d', roughness: 0.76 });

  function place(parent: THREE.Group, shape: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number) {
    const mesh = new THREE.Mesh(shape, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  }

  place(body, new RoundedBoxGeometry(0.63, 0.64, 0.44, 3, 0.12), teal, 0, 0.84, 0);
  place(body, new RoundedBoxGeometry(0.36, 0.32, 0.045, 2, 0.045), cream, 0, 0.88, 0.22);
  const arrow = new THREE.Shape();
  arrow.moveTo(-0.085, 0.045);
  arrow.lineTo(0.015, 0.045);
  arrow.lineTo(0.015, 0.09);
  arrow.lineTo(0.10, 0);
  arrow.lineTo(0.015, -0.09);
  arrow.lineTo(0.015, -0.045);
  arrow.lineTo(-0.085, -0.045);
  arrow.closePath();
  place(body, new THREE.ShapeGeometry(arrow), teal, 0, 0.88, 0.247);
  place(body, new RoundedBoxGeometry(0.34, 0.37, 0.17, 2, 0.06), dark, 0, 0.85, -0.27);
  place(body, new RoundedBoxGeometry(0.22, 0.16, 0.025, 2, 0.035), cream, 0, 0.86, -0.36);

  const head = new THREE.Group();
  head.position.y = 1.40;
  body.add(head);
  place(head, new RoundedBoxGeometry(0.77, 0.45, 0.54, 3, 0.13), cream, 0, 0, 0);
  place(head, new RoundedBoxGeometry(0.62, 0.28, 0.055, 3, 0.07), screen, 0, 0, 0.268);
  for (const side of [-1, 1]) {
    place(head, new RoundedBoxGeometry(0.09, 0.04, 0.016, 2, 0.02), light, side * 0.132, 0.023, 0.301);
    const cap = place(head, new THREE.CylinderGeometry(0.096, 0.096, 0.065, 18), teal, side * 0.386, 0, 0);
    cap.rotation.z = Math.PI / 2;
  }
  place(head, new RoundedBoxGeometry(0.09, 0.014, 0.014, 2, 0.007), light, 0, -0.055, 0.300);
  place(head, new THREE.CylinderGeometry(0.34, 0.29, 0.06, 28), orange, 0, 0.233, 0).scale.z = 0.84;
  place(head, new THREE.CylinderGeometry(0.37, 0.34, 0.044, 28), leaf, 0, 0.275, 0).scale.z = 0.86;
  place(head, new THREE.CylinderGeometry(0.34, 0.34, 0.042, 28), crust, 0, 0.311, 0).scale.z = 0.85;
  const bun = place(head, new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), orange, 0, 0.332, 0);
  bun.scale.set(0.37, 0.19, 0.325);
  const seedShape = new THREE.SphereGeometry(1, 10, 6);
  for (const [x, z, rotation] of [[-0.16, 0.04, 0.6], [0.14, 0.09, -0.7], [-0.02, 0.17, -0.2], [0.04, -0.14, 0.8], [-0.15, -0.13, -0.7]]) {
    const y = 0.332 + 0.19 * Math.sqrt(1 - (x / 0.37) ** 2 - (z / 0.325) ** 2);
    const seed = place(head, seedShape, cream, x, y, z);
    seed.scale.set(0.026, 0.009, 0.012);
    seed.rotation.y = rotation;
  }

  const arms: THREE.Group[] = [];
  const legs: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(side * 0.36, 1, 0);
    arm.rotation.z = side * 0.19;
    body.add(arm);
    place(arm, new THREE.SphereGeometry(0.09, 12, 8), dark, 0, 0, 0);
    place(arm, new RoundedBoxGeometry(0.17, 0.29, 0.18, 2, 0.05), teal, 0, -0.17, 0);
    place(arm, new RoundedBoxGeometry(0.18, 0.13, 0.18, 2, 0.04), cream, 0, -0.33, 0);
    arms.push(arm);

    const leg = new THREE.Group();
    leg.position.set(side * 0.17, 0.53, 0);
    body.add(leg);
    place(leg, new RoundedBoxGeometry(0.18, 0.36, 0.19, 2, 0.045), dark, 0, -0.18, 0);
    place(leg, new RoundedBoxGeometry(0.23, 0.16, 0.34, 2, 0.055), teal, 0, -0.40, 0.062);
    place(leg, new RoundedBoxGeometry(0.23, 0.05, 0.34, 2, 0.018), cream, 0, -0.48, 0.062);
    legs.push(leg);
  }

  let phase = 0;
  let previousTime = 0;
  return {
    root,
    updateAnimation(elapsed, speedRatio) {
      const delta = Math.min(0.05, Math.max(0, elapsed - previousTime));
      previousTime = elapsed;
      phase += delta * (7 + speedRatio * 5);
      const moving = speedRatio > 0.03;
      const swing = moving ? Math.sin(phase) * 0.46 * Math.min(speedRatio, 1) : 0;
      legs[0].rotation.x = THREE.MathUtils.lerp(legs[0].rotation.x, swing, 0.28);
      legs[1].rotation.x = THREE.MathUtils.lerp(legs[1].rotation.x, -swing, 0.28);
      arms[0].rotation.x = THREE.MathUtils.lerp(arms[0].rotation.x, -swing * 0.63, 0.28);
      arms[1].rotation.x = THREE.MathUtils.lerp(arms[1].rotation.x, swing * 0.63, 0.28);
      body.position.y = moving ? Math.abs(swing) * 0.14 : 0.012 + Math.sin(elapsed * 2.8) * 0.012;
      head.rotation.y = moving ? swing * 0.07 : Math.sin(elapsed * 0.9) * 0.10;
    },
  };
}
