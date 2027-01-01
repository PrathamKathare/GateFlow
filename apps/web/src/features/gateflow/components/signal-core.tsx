'use client';
import { Canvas, useFrame } from '@react-three/fiber';
import { useInView, useReducedMotion } from 'motion/react';
import { Component, useMemo, useRef, type ReactNode, type RefObject } from 'react';
import * as THREE from 'three';
import { useMotionSignal } from '../hooks/use-motion-signal';
import { LANES, TRACK_GLSL, trackPoint } from '../lib/tracks';

// Progress 0 is the gate. Before it (0.5 to 1) a request is undecided; after it, allowed
// requests carry on along their track and rejected ones are thrown off it.
const VERTEX = `
uniform float uTime;
uniform float uSize;
attribute float aProgress;
attribute float aSpeed;
attribute float aLane;
attribute float aAllowed;
attribute vec3 aScatter;
varying vec3 vColor;
varying float vAlpha;
varying float vRejected;
${TRACK_GLSL}
void main() {
  float p = fract(aProgress + uTime * aSpeed);
  vec3 position3 = track(p, aLane);
  float passed = step(p, 0.5);
  vRejected = passed * (1.0 - aAllowed);
  float thrown = vRejected * p;
  position3 += aScatter * thrown * 5.0;
  vec3 undecided = vec3(0.91, 0.93, 0.95);
  vec3 decided = mix(vec3(1.0, 0.30, 0.37), vec3(0.24, 0.96, 0.69), aAllowed);
  vColor = mix(undecided, decided, passed);
  vAlpha = (1.0 - vRejected * smoothstep(0.02, 0.2, p)) * mix(0.75, 1.0, passed);
  vec4 view = modelViewMatrix * vec4(position3, 1.0);
  gl_Position = projectionMatrix * view;
  gl_PointSize = uSize * (1.0 + vRejected * 0.6) * (5.0 / -view.z);
}`;

// Rejected requests are crosses, so the difference does not rest on colour.
const FRAGMENT = `
varying vec3 vColor;
varying float vAlpha;
varying float vRejected;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float shape = vRejected > 0.5
    ? step(min(abs(c.x - c.y), abs(c.x + c.y)), 0.13)
    : 1.0 - smoothstep(0.25, 0.5, length(c));
  if (shape * vAlpha < 0.01) discard;
  gl_FragColor = vec4(vColor, shape * vAlpha);
}`;

/** A repeatable 0..1 value, so particles do not jump between renders. */
const noise = (n: number) => {
  const value = Math.sin(n * 127.1) * 43758.5453;
  return value - Math.floor(value);
};

function Field({
  signal,
  reduced,
  count,
}: {
  signal: RefObject<{ velocity: number; x: number; y: number }>;
  reduced: boolean;
  count: number;
}) {
  const group = useRef<THREE.Group>(null);
  const material = useRef<THREE.ShaderMaterial>(null);
  const boost = useRef(0);

  const particles = useMemo(() => {
    const data = {
      position: new Float32Array(count * 3),
      progress: new Float32Array(count),
      speed: new Float32Array(count),
      lane: new Float32Array(count),
      allowed: new Float32Array(count),
      scatter: new Float32Array(count * 3),
    };
    for (let i = 0; i < count; i += 1) {
      data.progress[i] = noise(i + 1);
      data.speed[i] = 0.035 + noise(i + 2.3) * 0.045;
      data.lane[i] = i % LANES;
      data.allowed[i] = noise(i + 5.7) < 0.72 ? 1 : 0;
      for (let axis = 0; axis < 3; axis += 1) {
        data.scatter[i * 3 + axis] = (noise(i * 3 + axis + 9) - 0.5) * (axis === 0 ? 0.3 : 1);
      }
    }
    return data;
  }, [count]);

  const filaments = useMemo(
    () =>
      Array.from(
        { length: LANES },
        (_, lane) =>
          new THREE.CatmullRomCurve3(
            Array.from({ length: 120 }, (_, i) => new THREE.Vector3(...trackPoint(i / 120, lane))),
            true,
          ),
      ),
    [],
  );
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uSize: { value: 7 } }), []);

  useFrame((state, delta) => {
    const step = Math.min(delta, 0.05);
    boost.current = THREE.MathUtils.damp(boost.current, Math.abs(signal.current.velocity), 3, step);
    signal.current.velocity *= 0.92;
    if (material.current) {
      const { uTime, uSize } = material.current.uniforms;
      if (uTime && !reduced) uTime.value = (uTime.value as number) + step * (1 + boost.current * 3);
      if (uSize) uSize.value = (7 + boost.current) * state.viewport.dpr;
    }
    const tilt = group.current;
    if (!tilt || reduced) return;
    tilt.rotation.x = THREE.MathUtils.damp(
      tilt.rotation.x,
      0.15 + signal.current.y * 0.18,
      3,
      step,
    );
    tilt.rotation.y = THREE.MathUtils.damp(
      tilt.rotation.y,
      -0.62 + signal.current.x * 0.22,
      3,
      step,
    );
  });

  return (
    <group ref={group} rotation={[0.15, -0.62, -0.08]}>
      {filaments.map((curve, i) => (
        <mesh key={i}>
          <tubeGeometry args={[curve, 160, 0.004, 4, true]} />
          <meshBasicMaterial color="#8795A1" transparent opacity={0.22} />
        </mesh>
      ))}
      {/* The gate, facing along the direction of travel, with a soft halo. */}
      <group rotation={[0, Math.PI / 2, 0]}>
        <mesh>
          <torusGeometry args={[0.52, 0.022, 12, 120]} />
          <meshBasicMaterial color="#E9EEF2" />
        </mesh>
        {[0.06, 0.13].map((tube) => (
          <mesh key={tube}>
            <torusGeometry args={[0.52, tube, 12, 120]} />
            <meshBasicMaterial
              color="#3DF5B0"
              transparent
              opacity={0.08}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
        ))}
      </group>
      <points frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[particles.position, 3]} />
          <bufferAttribute attach="attributes-aProgress" args={[particles.progress, 1]} />
          <bufferAttribute attach="attributes-aSpeed" args={[particles.speed, 1]} />
          <bufferAttribute attach="attributes-aLane" args={[particles.lane, 1]} />
          <bufferAttribute attach="attributes-aAllowed" args={[particles.allowed, 1]} />
          <bufferAttribute attach="attributes-aScatter" args={[particles.scatter, 3]} />
        </bufferGeometry>
        <shaderMaterial
          ref={material}
          uniforms={uniforms}
          vertexShader={VERTEX}
          fragmentShader={FRAGMENT}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </group>
  );
}

/** Shows a drawn ring if WebGL is missing or the scene fails. */
class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    return this.state.failed ? <div className="gateflow-core-fallback" /> : this.props.children;
  }
}

export default function SignalCore() {
  const ref = useRef<HTMLDivElement>(null);
  const visible = useInView(ref, { margin: '100px' });
  const reduced = useReducedMotion() ?? false;
  const signal = useMotionSignal();
  // Rendered only in the browser (ssr: false), so the screen width is known.
  const count = window.innerWidth < 768 ? 700 : 2200;
  return (
    <div ref={ref} className="gateflow-core" aria-hidden="true">
      <Boundary>
        <Canvas
          camera={{ position: [0, 0, 5.6], fov: 46 }}
          dpr={[1, 1.5]}
          frameloop={reduced ? 'demand' : visible ? 'always' : 'never'}
          gl={{ alpha: true, antialias: true }}
          fallback={<div className="gateflow-core-fallback" />}
        >
          <Field signal={signal} reduced={reduced} count={count} />
        </Canvas>
      </Boundary>
    </div>
  );
}
