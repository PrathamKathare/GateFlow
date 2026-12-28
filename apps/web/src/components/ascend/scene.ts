/*
 * The Ascend template's WebGL planet, ported to TypeScript. Values and shaders
 * are the template's. Three.js is pinned to 0.143.0 because the shader
 * injection relies on that version's shader chunks and colour API.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { CopyShader } from 'three/examples/jsm/shaders/CopyShader.js';
import { GammaCorrectionShader } from 'three/examples/jsm/shaders/GammaCorrectionShader.js';
import * as glsl from './shaders';

const CONFIG = {
  rimColor: '#c1faff',
  rimPower: 2.4,
  nightLights: 10,
  terrainDepth: 0.33,
  terrainShade: 1.3,
  oceanGlint: 0.45,
  oceanDeep: 0.12,
  oceanFlow: 3,
  oceanFlowSpeed: 0.8,
  oceanFlowScale: 2.1,
  glowColor: '#3a6cff',
  glowIntensity: 3.35,
  planetRadius: 1.95,
  spin: 0.03,
  initRotation: 2.07,
  tilt: 0.37,
  autoRotate: 0,
  cloud1Height: 1.005,
  cloud1Opacity: 0.6,
  cloud1Spin: 0.06,
  cloud2Height: 1.03,
  cloud2Opacity: 0.5,
  cloud2Spin: 0.14,
  cloud3Height: 1.075,
  cloud3Opacity: 0.5,
  cloud3Spin: 0.1,
  bgColor: '#040a1e',
  flameColor: '#3a6cff',
  flameColor2: '#c1faff',
  flameAmt: 0.15,
  atmoColor: '#9fc4ff',
  atmoCount: 320,
  atmoSize: 22,
  atmoSpeed: 0.8,
  starColor: '#cfe0ff',
  starCount: 1400,
  starSize: 1.6,
  starFlicker: 1,
  markerColor: '#ffd27a',
  markerCount: 60,
  markerSize: 16,
  markerSpeed: 0.5,
} as const;

const LAYERS = { NONE: 0, TORUS_SCENE: 1, BLOOM_SCENE: 2, ENTIRE_SCENE: 3 } as const;

const ASSETS = 'https://api.getlayers.ai/storage/v1/object/public/public/assets/ascend-d9857ad1f2';
const DRACO_DECODER = 'https://www.gstatic.com/draco/versioned/decoders/1.5.5/';

type Stop = { p: number; v: number };
const STOPS_X: Stop[] = [
  { p: 0, v: 0 },
  { p: 0.32, v: -3.1 },
  { p: 0.64, v: 3.2 },
  { p: 1, v: 0 },
];
const STOPS_Y: Stop[] = [
  { p: 0, v: -4.5 },
  { p: 0.32, v: 0.55 },
  { p: 0.64, v: 0.45 },
  { p: 1, v: 0.15 },
];
const STOPS_S: Stop[] = [
  { p: 0, v: 2.15 },
  { p: 0.32, v: 1.0 },
  { p: 0.64, v: 0.92 },
  { p: 1, v: 1.12 },
];
const ENTRY_DUR = 1.9;
const ENTRY_START_Y = -6.5;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function hexToVec3(hex: string): THREE.Vector3 {
  const n = parseInt(hex.slice(1), 16);
  return new THREE.Vector3(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

/** Smoothstep interpolation between keyframes. */
function sample(stops: Stop[], p: number): number {
  let previous = stops[0] ?? { p: 0, v: 0 };
  for (const stop of stops) {
    if (p <= stop.p) {
      const t = stop.p === previous.p ? 0 : clamp((p - previous.p) / (stop.p - previous.p), 0, 1);
      return lerp(previous.v, stop.v, t * t * (3 - 2 * t));
    }
    previous = stop;
  }
  return previous.v;
}

const onLayer = <T extends THREE.Object3D>(object: T): T => {
  object.layers.set(LAYERS.ENTIRE_SCENE);
  return object;
};

/** Mounts the planet behind the page. Returns a function that removes it. */
export function mountPlanet(container: HTMLElement): () => void {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let disposed = false;

  const renderer = new THREE.WebGL1Renderer({ antialias: true });
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 200);
  camera.position.set(0, 0, 8);
  camera.layers.enable(LAYERS.TORUS_SCENE);
  camera.layers.enable(LAYERS.BLOOM_SCENE);
  camera.layers.enable(LAYERS.ENTIRE_SCENE);
  scene.add(camera);

  const ambient = onLayer(new THREE.AmbientLight(0xffffff, 1.8));
  const sun = onLayer(new THREE.DirectionalLight(0xffffff, 0.8));
  sun.position.set(0, 10, 2);
  scene.add(ambient, sun);

  // --- composers ---------------------------------------------------------------
  const size = () => new THREE.Vector2(window.innerWidth, window.innerHeight);

  const torusComposer = new EffectComposer(renderer);
  torusComposer.renderToScreen = false;
  torusComposer.addPass(new RenderPass(scene, camera));
  torusComposer.addPass(new ShaderPass(GammaCorrectionShader));
  torusComposer.addPass(new UnrealBloomPass(size(), 0.22, 0.2, 0));
  torusComposer.addPass(new ShaderPass(CopyShader));

  const bloomComposer = new EffectComposer(renderer);
  bloomComposer.renderToScreen = false;
  bloomComposer.addPass(new RenderPass(scene, camera));
  bloomComposer.addPass(new UnrealBloomPass(size(), 0.5, 0.6, 0));
  bloomComposer.addPass(new ShaderPass(GammaCorrectionShader));

  const finalComposer = new EffectComposer(renderer);
  finalComposer.addPass(new RenderPass(scene, camera));
  const finalPass = new ShaderPass({
    uniforms: {
      iTime: { value: 0 },
      tDiffuse: { value: null },
      torusTexture: { value: null },
      bloomTexture: { value: null },
      haloTexture: { value: null },
      uBg: { value: hexToVec3(CONFIG.bgColor) },
      uFlameA: { value: hexToVec3(CONFIG.flameColor) },
      uFlameB: { value: hexToVec3(CONFIG.flameColor2) },
      uFlameAmt: { value: CONFIG.flameAmt },
    },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position, 1.0); }',
    fragmentShader: glsl.FINAL_FRAGMENT,
  });
  // Assigned after construction: ShaderPass clones uniforms, and a cloned render
  // target texture would no longer receive the rendered image.
  const uniform = (name: string) => finalPass.uniforms[name] as THREE.IUniform;
  uniform('bloomTexture').value = bloomComposer.renderTarget1.texture;
  uniform('torusTexture').value = torusComposer.renderTarget1.texture;
  finalComposer.addPass(finalPass);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.enablePan = false;
  controls.enabled = false; // never capture pointer or scroll
  controls.autoRotate = true;
  controls.autoRotateSpeed = CONFIG.autoRotate;
  controls.minDistance = 3.5;
  controls.maxDistance = 16;
  controls.target.set(0, 0, 0);
  // OrbitControls sets this, which would stop touch scrolling over the canvas.
  renderer.domElement.style.touchAction = 'auto';

  // --- shared uniforms ---------------------------------------------------------
  const planetTime = { value: 0 };
  const cloudTime = { value: 0 };
  const starTime = { value: 0 };
  const markerTime = { value: 0 };
  const moteTime = { value: 0 };
  const drawSize = () => size().multiplyScalar(window.devicePixelRatio);
  const uRes = { value: drawSize() };

  // --- hierarchy ---------------------------------------------------------------
  const worldGroup = new THREE.Group();
  const planetGroup = new THREE.Group();
  const cloudGroup = new THREE.Group();
  planetGroup.rotation.z = CONFIG.tilt;
  cloudGroup.rotation.z = CONFIG.tilt;
  cloudGroup.visible = false;
  worldGroup.add(planetGroup, cloudGroup);
  scene.add(worldGroup);

  const glow = onLayer(
    new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uGlow: { value: hexToVec3(CONFIG.glowColor) },
          uIntensity: { value: CONFIG.glowIntensity },
        },
        vertexShader:
          'varying vec2 vUv; void main(){ vUv=uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
        fragmentShader: glsl.GLOW_FRAGMENT,
      }),
    ),
  );
  glow.scale.setScalar(CONFIG.planetRadius * 2.3);
  worldGroup.add(glow);

  // --- cloud shells ------------------------------------------------------------
  const cloudTexture = new THREE.TextureLoader().load(`${ASSETS}/planet-clouds.png`);
  cloudTexture.wrapS = cloudTexture.wrapT = THREE.RepeatWrapping;
  cloudTexture.repeat.set(5, 5);
  const clouds = [
    { h: CONFIG.cloud1Height, o: CONFIG.cloud1Opacity, s: CONFIG.cloud1Spin, ry: 0.0, phase: 0.0 },
    { h: CONFIG.cloud2Height, o: CONFIG.cloud2Opacity, s: CONFIG.cloud2Spin, ry: 2.2, phase: 13.0 },
    { h: CONFIG.cloud3Height, o: CONFIG.cloud3Opacity, s: CONFIG.cloud3Spin, ry: 4.3, phase: 27.0 },
  ].map((layer) => {
    const material = new THREE.MeshStandardMaterial({
      map: cloudTexture,
      transparent: true,
      depthWrite: false,
    });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        uTime: cloudTime,
        noiseScale: { value: 20 },
        uSpeedX: { value: 1 },
        uSpeedY: { value: 2 },
        uSpeedZ: { value: 2 },
        uOpacity: { value: layer.o },
        uPhase: { value: layer.phase },
      });
      shader.vertexShader = `varying vec2 vCloudUv;\n${shader.vertexShader}`.replace(
        'void main() {',
        'void main() {\nvCloudUv = uv;',
      );
      shader.fragmentShader = [
        'varying vec2 vCloudUv;',
        'uniform float uTime; uniform float noiseScale; uniform float uSpeedX; uniform float uSpeedY;',
        'uniform float uSpeedZ; uniform float uOpacity; uniform float uPhase;',
        glsl.SNOISE,
        shader.fragmentShader.replace(
          '#include <dithering_fragment>',
          `#include <dithering_fragment>\n${glsl.CLOUD_FRAGMENT}`,
        ),
      ].join('\n');
    };
    const mesh = onLayer(
      new THREE.Mesh(new THREE.SphereGeometry(CONFIG.planetRadius * layer.h, 64, 64), material),
    );
    mesh.rotation.y = layer.ry;
    mesh.renderOrder = 2;
    cloudGroup.add(mesh);
    return { mesh, spin: layer.s };
  });

  // --- ambient motes -----------------------------------------------------------
  const points = (
    count: number,
    attributes: Record<string, (i: number) => number[]>,
    material: THREE.ShaderMaterial,
  ) => {
    const geometry = new THREE.BufferGeometry();
    for (const [name, make] of Object.entries(attributes)) {
      const values = Array.from({ length: count }, (_, i) => make(i));
      const itemSize = values[0]?.length ?? 1;
      geometry.setAttribute(name, new THREE.Float32BufferAttribute(values.flat(), itemSize));
    }
    const cloud = onLayer(new THREE.Points(geometry, material));
    cloud.frustumCulled = false;
    return cloud;
  };
  const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };

  const motes = points(
    CONFIG.atmoCount,
    {
      position: () => [Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1],
      size: () => [CONFIG.atmoSize * (0.4 + Math.random())],
      seed: () => [Math.random()],
    },
    new THREE.ShaderMaterial({
      ...additive,
      depthTest: false,
      uniforms: { uTime: moteTime, uRes, uColor: { value: hexToVec3(CONFIG.atmoColor) } },
      vertexShader: glsl.MOTE_VERTEX,
      fragmentShader: glsl.MOTE_FRAGMENT,
    }),
  );
  motes.onBeforeRender = () => {
    const seconds = performance.now() / 1000;
    moteTime.value = seconds * CONFIG.atmoSpeed * 8;
    motes.position.copy(camera.position);
    uniform('iTime').value = seconds;
  };
  scene.add(motes);

  // --- starfield ---------------------------------------------------------------
  scene.add(
    points(
      CONFIG.starCount,
      {
        position: () => new THREE.Vector3().randomDirection().multiplyScalar(90).toArray(),
        seed: () => [Math.random() * Math.PI * 2],
        bright: () => [0.35 + Math.random() * 0.65],
      },
      new THREE.ShaderMaterial({
        ...additive,
        depthTest: true,
        uniforms: {
          uTime: starTime,
          uSize: { value: CONFIG.starSize },
          uFlicker: { value: CONFIG.starFlicker },
          uColor: { value: hexToVec3(CONFIG.starColor) },
          uRes,
        },
        vertexShader: glsl.STAR_VERTEX,
        fragmentShader: glsl.STAR_FRAGMENT,
      }),
    ),
  );

  // --- land markers ------------------------------------------------------------
  /** Picks random points on land: blue-dominated pixels of the colour map are ocean. */
  function addMarkers(mesh: THREE.Mesh, map: THREE.Texture): void {
    const image = map.image as HTMLImageElement | ImageBitmap;
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    const positions = mesh.geometry.getAttribute('position');
    const uvs = mesh.geometry.getAttribute('uv');
    const index = mesh.geometry.getIndex();
    if (!context) return;
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;

    const corner = (i: number) => (index ? index.getX(i) : i);
    const triangles = (index ? index.count : positions.count) / 3;
    const cumulative = new Float64Array(triangles);
    const triangle = new THREE.Triangle();
    const load = (t: number) => {
      triangle.a.fromBufferAttribute(positions, corner(t * 3));
      triangle.b.fromBufferAttribute(positions, corner(t * 3 + 1));
      triangle.c.fromBufferAttribute(positions, corner(t * 3 + 2));
    };
    let area = 0;
    for (let t = 0; t < triangles; t++) {
      load(t);
      area += triangle.getArea();
      cumulative[t] = area;
    }

    const found: THREE.Vector3[] = [];
    for (let tries = 0; found.length < CONFIG.markerCount && tries < 5000; tries++) {
      // Larger triangles are chosen more often: binary search on cumulative area.
      const target = Math.random() * area;
      let low = 0;
      let high = triangles - 1;
      while (low < high) {
        const middle = (low + high) >> 1;
        if ((cumulative[middle] ?? 0) < target) low = middle + 1;
        else high = middle;
      }
      let a = Math.random();
      let b = Math.random();
      if (a + b > 1) [a, b] = [1 - a, 1 - b];
      const weights = [1 - a - b, a, b];
      let u = 0;
      let v = 0;
      weights.forEach((weight, k) => {
        u += uvs.getX(corner(low * 3 + k)) * weight;
        v += uvs.getY(corner(low * 3 + k)) * weight;
      });
      const x = Math.floor((((u % 1) + 1) % 1) * (canvas.width - 1));
      const y = Math.floor((((v % 1) + 1) % 1) * (canvas.height - 1));
      const offset = (y * canvas.width + x) * 4;
      const [r = 0, g = 0, blue = 0] = pixels.subarray(offset, offset + 3);
      if (blue > r + 6 && blue > g + 6) continue;
      load(low);
      found.push(
        new THREE.Vector3()
          .addScaledVector(triangle.a, weights[0] ?? 0)
          .addScaledVector(triangle.b, weights[1] ?? 0)
          .addScaledVector(triangle.c, weights[2] ?? 0)
          .multiplyScalar(1.012),
      );
    }
    if (found.length === 0) return;

    mesh.add(
      points(
        found.length,
        { position: (i) => found[i]?.toArray() ?? [0, 0, 0], seed: () => [Math.random()] },
        new THREE.ShaderMaterial({
          ...additive,
          depthTest: true,
          uniforms: {
            uTime: markerTime,
            uColor: { value: hexToVec3(CONFIG.markerColor) },
            uSize: { value: CONFIG.markerSize },
            uSpeed: { value: CONFIG.markerSpeed },
            uRes,
          },
          vertexShader: glsl.MARKER_VERTEX,
          fragmentShader: glsl.MARKER_FRAGMENT,
        }),
      ),
    );
  }

  // --- planet ------------------------------------------------------------------
  const draco = new DRACOLoader();
  draco.setDecoderPath(DRACO_DECODER);
  const loader = new GLTFLoader();
  loader.setDRACOLoader(draco);

  const firstMesh = (root: THREE.Object3D): THREE.Mesh => {
    let found: THREE.Mesh | undefined;
    root.traverse((child) => {
      if (!found && child instanceof THREE.Mesh) found = child;
    });
    if (!found) throw new Error('model has no mesh');
    return found;
  };

  let entryStart: number | undefined;
  let loaded = false;

  async function loadPlanet(): Promise<void> {
    const lights = await loader.loadAsync(`${ASSETS}/planet-lights.glb`);
    const nightTexture = (firstMesh(lights.scene).material as THREE.MeshStandardMaterial).map;
    const gltf = await loader.loadAsync(`${ASSETS}/planet.glb`);
    if (disposed) return;

    const mesh = firstMesh(gltf.scene);
    mesh.geometry.computeBoundingSphere();
    mesh.scale.setScalar(CONFIG.planetRadius / (mesh.geometry.boundingSphere?.radius ?? 1));
    const material = (mesh.material as THREE.MeshStandardMaterial).clone();
    material.metalness = 0;
    material.roughness = 1;
    material.envMapIntensity = 0;
    const uniforms = {
      time: planetTime,
      noiseScale: { value: 30 },
      speedX: { value: 1.5 },
      speedY: { value: 2.0 },
      speedZ: { value: 2.5 },
      rimColor: { value: hexToVec3(CONFIG.rimColor) },
      rimPower: { value: CONFIG.rimPower },
      nightBlendTexture: { value: nightTexture },
      nightLights: { value: CONFIG.nightLights },
      terrainDepth: { value: CONFIG.terrainDepth },
      terrainShade: { value: CONFIG.terrainShade },
      oceanGlint: { value: CONFIG.oceanGlint },
      oceanDeep: { value: CONFIG.oceanDeep },
      oceanFlow: { value: CONFIG.oceanFlow },
      oceanFlowSpeed: { value: CONFIG.oceanFlowSpeed },
      oceanFlowScale: { value: CONFIG.oceanFlowScale },
    };
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = `varying vec2 vCustomUv;\n${shader.vertexShader}`.replace(
        'void main() {',
        'void main() {\nvCustomUv = uv;',
      );
      const declarations = Object.keys(uniforms).map((name) => {
        const type =
          name === 'rimColor' ? 'vec3' : name === 'nightBlendTexture' ? 'sampler2D' : 'float';
        return `uniform ${type} ${name};`;
      });
      shader.fragmentShader = [
        'varying vec2 vCustomUv;',
        ...declarations,
        glsl.SNOISE,
        shader.fragmentShader.replace(
          '#include <dithering_fragment>',
          `#include <dithering_fragment>\n${glsl.PLANET_FRAGMENT}`,
        ),
      ].join('\n');
    };
    mesh.material = material;
    planetGroup.add(onLayer(mesh));
    if (material.map) addMarkers(mesh, material.map);
    cloudGroup.visible = true;
    loaded = true;
  }
  loadPlanet().catch((error: unknown) => {
    // The page stays fully usable over the plain background.
    console.warn('planet could not be loaded', error);
  });

  // --- loop --------------------------------------------------------------------
  const progress = () =>
    clamp(
      window.scrollY / Math.max(1, document.documentElement.scrollHeight - window.innerHeight),
      0,
      1,
    );
  let curP = progress();
  let curX = sample(STOPS_X, curP);
  let curY = sample(STOPS_Y, curP);
  let curS = sample(STOPS_S, curP);
  let spinPhase = 0;
  let previous = performance.now();
  let frame = 0;

  worldGroup.position.set(curX, curY, 0);
  worldGroup.scale.setScalar(curS);

  function tick(now: number): void {
    const dt = Math.min(0.05, Math.max(0, (now - previous) / 1000));
    previous = now;

    curP += (progress() - curP) * Math.min(1, dt * 4.5);
    const sideScale = clamp(window.innerWidth / 1200, 0.5, 1);
    const k = Math.min(1, dt * 3.2);
    curX += (sample(STOPS_X, curP) * sideScale - curX) * k;
    curY += (sample(STOPS_Y, curP) - curY) * k;
    curS += (sample(STOPS_S, curP) - curS) * k;

    let entryY = 0;
    if (!reducedMotion) {
      if (loaded) entryStart ??= now;
      const t = entryStart === undefined ? 0 : clamp((now - entryStart) / 1000 / ENTRY_DUR, 0, 1);
      entryY = ENTRY_START_Y * (1 - (1 - (1 - t) ** 3));
    }
    worldGroup.position.set(curX, curY + entryY, 0);
    worldGroup.scale.setScalar(curS);
    spinPhase += dt * CONFIG.spin;
    planetGroup.rotation.y = CONFIG.initRotation + spinPhase + curP * Math.PI * 1.6;
    for (const cloud of clouds) cloud.mesh.rotation.y += dt * cloud.spin;
    glow.quaternion.copy(camera.quaternion);

    planetTime.value += dt / 12;
    cloudTime.value += dt / 20;
    starTime.value += dt;
    markerTime.value += dt;
    controls.update();

    camera.layers.set(LAYERS.TORUS_SCENE);
    torusComposer.render();
    camera.layers.set(LAYERS.BLOOM_SCENE);
    // An odd number of buffer swaps would otherwise alternate which target holds the result.
    bloomComposer.readBuffer = bloomComposer.renderTarget2;
    bloomComposer.writeBuffer = bloomComposer.renderTarget1;
    bloomComposer.render();
    camera.layers.set(LAYERS.ENTIRE_SCENE);
    finalComposer.render();
    frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(tick);

  function resize(): void {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight);
    for (const composer of [torusComposer, bloomComposer, finalComposer]) {
      composer.setPixelRatio(window.devicePixelRatio);
      composer.setSize(window.innerWidth, window.innerHeight);
    }
    uRes.value.copy(drawSize());
  }
  window.addEventListener('resize', resize);

  return () => {
    disposed = true;
    cancelAnimationFrame(frame);
    window.removeEventListener('resize', resize);
    controls.dispose();
    draco.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    renderer.domElement.remove();
  };
}
