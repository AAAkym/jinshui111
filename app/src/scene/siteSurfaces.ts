import * as THREE from 'three';
import brickColor from './materials/brick-color.webp?inline';
import brickNormal from './materials/brick-normal.webp?inline';
import pavingColor from './materials/paving-color.webp?inline';
import pavingNormal from './materials/paving-normal.webp?inline';
import rustColor from './materials/rust-color.webp?inline';
import rustNormal from './materials/rust-normal.webp?inline';
import tileColor from './materials/tile-color.webp?inline';
import tileGrey from './materials/tile-grey.webp?inline';
import tileNormal from './materials/tile-normal.webp?inline';
import facadeColor from './materials/facade-brick-color.webp?inline';
import facadeNormal from './materials/facade-brick-normal.webp?inline';
import aggregateColor from './materials/aggregate-color.webp?inline';
import aggregateNormal from './materials/aggregate-normal.webp?inline';
import barkColor from './materials/bark-color.webp?inline';
import canopyColor from './materials/canopy-leaves.webp?inline';

export function loadSiteSurfaces() {
  const loader = new THREE.TextureLoader();
  function load(url: string, color: boolean) {
    const map = loader.load(url);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.anisotropy = 8;
    if (color) map.colorSpace = THREE.SRGBColorSpace;
    return map;
  }

  const brick = load(brickColor, true);
  const brickRelief = load(brickNormal, false);
  const tileRelief = load(tileNormal, false);
  const paving = load(pavingColor, true);
  const pavingRelief = load(pavingNormal, false);
  const rust = load(rustColor, true);
  const rustRelief = load(rustNormal, false);

  return {
    brick: new THREE.MeshStandardMaterial({
      map: brick, normalMap: brickRelief, normalScale: new THREE.Vector2(0.58, 0.58), roughness: 0.91,
    }),
    facadeBrick: new THREE.MeshStandardMaterial({
      map: load(facadeColor, true), normalMap: load(facadeNormal, false),
      normalScale: new THREE.Vector2(0.54, 0.54), roughness: 0.93,
    }),
    tile: new THREE.MeshStandardMaterial({
      map: load(tileColor, true), normalMap: tileRelief, normalScale: new THREE.Vector2(0.4, 0.4), roughness: 0.88,
    }),
    greyTile: new THREE.MeshStandardMaterial({
      map: load(tileGrey, true), normalMap: tileRelief, normalScale: new THREE.Vector2(0.4, 0.4), roughness: 0.88,
    }),
    paving: new THREE.MeshStandardMaterial({
      map: paving, normalMap: pavingRelief, normalScale: new THREE.Vector2(0.36, 0.36), roughness: 0.94,
    }),
    rust: new THREE.MeshStandardMaterial({
      map: rust, normalMap: rustRelief, normalScale: new THREE.Vector2(0.48, 0.48), roughness: 0.79, metalness: 0.23,
    }),
    aggregate: new THREE.MeshStandardMaterial({
      map: load(aggregateColor, true), normalMap: load(aggregateNormal, false), roughness: 0.96,
      normalScale: new THREE.Vector2(0.42, 0.42), color: '#bfc0bb',
    }),
    bark: new THREE.MeshStandardMaterial({
      map: load(barkColor, true), color: '#a59d82', roughness: 0.96,
    }),
    leaves: new THREE.MeshStandardMaterial({
      map: load(canopyColor, true),
      alphaTest: 0.39,
      side: THREE.DoubleSide,
      roughness: 0.89,
      emissive: '#43502a',
      emissiveIntensity: 0.18,
    }),
  };
}

export function brickBox(width: number, height: number, depth: number, tileWidth = 1.25, tileHeight = 0.95) {
  const geometry = new THREE.BoxGeometry(width, height, depth);
  const faceSizes = [[depth, height], [depth, height], [width, depth], [width, depth], [width, height], [width, height]];
  const uv = geometry.attributes.uv;
  const index = geometry.index!;
  geometry.groups.forEach(({ start, count }, face) => {
    const [u, v] = faceSizes[face];
    const vertices = new Set<number>();
    for (let i = start; i < start + count; i++) vertices.add(index.getX(i));
    for (const vertex of vertices) uv.setXY(vertex, uv.getX(vertex) * u / tileWidth, uv.getY(vertex) * v / (face === 2 || face === 3 ? tileWidth : tileHeight));
  });
  return geometry;
}

export function scaleUV(geometry: THREE.BufferGeometry, uScale: number, vScale: number) {
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * uScale, uv.getY(i) * vScale);
  return geometry;
}

export function planarUV(geometry: THREE.BufferGeometry, tileSize: number) {
  const positions = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, positions.getX(i) / tileSize, positions.getY(i) / tileSize);
}

/** Broad stains and paving repairs continue across the small repeating scan. */
export function weatherPaving(material: THREE.MeshStandardMaterial) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vPavingPosition;')
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vPavingPosition = (modelMatrix * vec4(transformed, 1.0)).xz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vPavingPosition;
        float spotHash(vec2 lattice) {
          return fract(sin(dot(lattice, vec2(127.1, 311.7))) * 43758.5);
        }
        float spotField(vec2 p) {
          vec2 i = floor(p);
          vec2 t = fract(p);
          t *= t * (3.0 - 2.0 * t);
          return mix(mix(spotHash(i), spotHash(i + vec2(1.0, 0.0)), t.x),
            mix(spotHash(i + vec2(0.0, 1.0)), spotHash(i + 1.0), t.x), t.y);
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float moisture = spotField(vPavingPosition * 0.41) * 0.55 + spotField(vPavingPosition * 1.12) * 0.45;
        float repairs = spotField(vPavingPosition * vec2(0.18, 0.32) + 5.7);
        diffuseColor.rgb *= mix(vec3(0.86, 0.89, 0.91), vec3(1.07, 1.05, 1.01), smoothstep(0.14, 0.88, moisture));
        diffuseColor.rgb *= mix(0.94, 1.03, smoothstep(0.27, 0.81, repairs));`);
  };
  material.customProgramCacheKey = () => 'paving-variation';
}
