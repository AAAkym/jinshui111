import * as THREE from 'three';
import skyUrl from './materials/outdoor-sky.webp?inline';

export function createOutdoorSky(
  scene: THREE.Scene,
  pmrem: THREE.PMREMGenerator,
  initial: { skyTop: THREE.Color; skyHorizon: THREE.Color; sunGlow: THREE.Color; sunPos: THREE.Vector3; nightFactor: number },
) {
  let disposed = false;
  let reflection: THREE.WebGLRenderTarget | undefined;
  const texture = new THREE.TextureLoader().load(skyUrl, (loaded) => {
    if (disposed) return;
    uniforms.hasSky.value = 1;
    // The full image is visible in the sky. Reflections need a much smaller
    // capture because the outdoor surfaces have substantial roughness.
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const context = canvas.getContext('2d');
    if (!context) return;
    context.drawImage(loaded.image, 0, 0, canvas.width, canvas.height);
    const lightMap = new THREE.CanvasTexture(canvas);
    lightMap.colorSpace = THREE.SRGBColorSpace;
    lightMap.mapping = THREE.EquirectangularReflectionMapping;
    reflection = pmrem.fromEquirectangular(lightMap);
    lightMap.dispose();
    scene.environment = reflection.texture;
  });
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.wrapS = THREE.RepeatWrapping;

  const uniforms = {
    sky: { value: texture },
    hasSky: { value: 0 },
    top: { value: initial.skyTop.clone() },
    horizon: { value: initial.skyHorizon.clone() },
    sunColor: { value: initial.sunGlow.clone() },
    sunDir: { value: initial.sunPos.clone().normalize() },
    daylight: { value: 1 - initial.nightFactor },
  };
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms,
    vertexShader: `
      varying vec3 vSkyDir;
      void main() {
        vSkyDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D sky;
      uniform vec3 top, horizon, sunColor, sunDir;
      uniform float hasSky, daylight;
      varying vec3 vSkyDir;
      void main() {
        vec3 direction = normalize(vSkyDir);
        float h = max(direction.y, 0.0);
        float sunlight = max(dot(direction, sunDir), 0.0);
        vec3 gradient = mix(horizon, top, pow(h, 0.58));
        gradient += sunColor * pow(sunlight, 32.0) * 0.15;
        vec2 uv = vec2(atan(direction.z, direction.x) * 0.15915494 + 0.39,
          asin(clamp(direction.y, -1.0, 1.0)) * 0.31830989 + 0.5);
        vec3 panorama = texture2D(sky, uv).rgb;
        float cloudBlend = smoothstep(0.015, 0.17, h) * smoothstep(0.15, 0.97, daylight);
        vec3 daylightSky = mix(gradient, panorama * 1.06, cloudBlend * hasSky);
        gl_FragColor = vec4(daylightSky, 1.0);
      }
    `,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(950, 32, 20), material);
  dome.frustumCulled = false;
  scene.add(dome);

  return {
    dome,
    uniforms,
    dispose() {
      disposed = true;
      reflection?.dispose();
      texture.dispose();
      dome.geometry.dispose();
      material.dispose();
    },
  };
}
