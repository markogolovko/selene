import { lunarCycles } from '../astronomy/saros';
import * as THREE from 'three';
import type { LunarCycle } from '../astronomy/lunar-cycle';
import { findBody } from '../solar-data';
import { KILOMETERS_PER_AU, SCENE_AU, orbitalPosition } from './orbit-math';
import type { ResourceRegistry } from './resources';

export const lunarGuideRadius = 421_000 / KILOMETERS_PER_AU * SCENE_AU;

// Scale heliocentric coordinates uniformly so the displayed Sun stays at
// the focus of the same Kepler ellipse that drives Earth's motion.
export const studyOrbitScale = lunarGuideRadius * 1.87 / SCENE_AU;

export function createLunarCycleGuide(resources: ResourceRegistry) {
  const group = new THREE.Group();
  group.visible = false;
  const earthBody = findBody('Earth');
  const orbitPoints = Array.from({ length: 256 }, (_, i) =>
    orbitalPosition(earthBody, i / 256 * Math.PI * 2, true).multiplyScalar(studyOrbitScale));
  const earthOrbit = new THREE.LineLoop(resources.geometry(new THREE.BufferGeometry().setFromPoints(orbitPoints)),
    resources.material(new THREE.LineBasicMaterial({ color: 0xf2b186, transparent: true, opacity: 0.8 })));
  group.add(earthOrbit);
  const plane = new THREE.Mesh(resources.geometry(new THREE.CircleGeometry(lunarGuideRadius, 128)),
    resources.material(new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: `
        varying vec2 vPlane;
        void main() {
          vPlane = uv * 2.0 - 1.0;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        varying vec2 vPlane;
        void main() {
          float radius = length(vPlane);
          vec2 cell = vPlane * 6.0;
          vec2 edge = abs(fract(cell + 0.5) - 0.5);
          vec2 pixels = max(fwidth(cell), vec2(0.001));
          vec2 lines = 1.0 - smoothstep(vec2(0.0), pixels * 1.25, edge);
          float grid = max(lines.x, lines.y);
          float rim = smoothstep(0.91, 1.0, radius);
          float border = smoothstep(0.984, 0.996, radius);
          vec3 color = mix(vec3(0.05, 0.28, 0.55), vec3(0.33, 0.79, 1.0), max(grid, rim));
          gl_FragColor = vec4(color, 0.10 + grid * 0.19 + rim * 0.16 + border * 0.42);
        }`,
    })));
  plane.rotation.x = -Math.PI / 2;
  function makeRay(color: number) {
    const positions = new THREE.BufferAttribute(new Float32Array(6), 3);
    const line = new THREE.Line(resources.geometry(new THREE.BufferGeometry().setAttribute('position', positions)),
      resources.material(new THREE.LineBasicMaterial({ color })));
    line.frustumCulled = false;
    group.add(line);
    return { line, positions };
  }
  const fixedLongitude = makeRay(0xe4e9ff);
  const sunlight = makeRay(0xffc569);
  const distance = makeRay(0x69e3bd);
  const crossing = makeRay(0x9bdcff);
  const planePoint = new THREE.Mesh(resources.geometry(new THREE.SphereGeometry(lunarGuideRadius * 0.018, 12, 8)),
    resources.material(new THREE.MeshBasicMaterial({ color: 0x9bdcff })));
  group.add(plane, planePoint);
  // The graduated rings count mean months since the starting eclipse.
  // Their common index is fixed in the scene, independent of the solar ray.
  const clock = new THREE.Group();
  const hands = lunarCycles.map(({ color }, index) => {
    const radius = lunarGuideRadius * (1.13 + index * 0.14);
    const points: THREE.Vector3[] = [];
    const ticks: THREE.Vector3[] = [];
    for (let i = 0; i < 120; i++) {
      const angle = i * Math.PI / 60;
      const x = Math.sin(angle), z = -Math.cos(angle);
      points.push(new THREE.Vector3(radius * x, 0, radius * z));
      if (i % 2 === 0) {
        const inner = radius - lunarGuideRadius * (i % 10 === 0 ? 0.045 : 0.02);
        ticks.push(points[i], new THREE.Vector3(inner * x, 0, inner * z));
      }
    }
    const metal = resources.material(new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.68 }));
    clock.add(new THREE.LineLoop(resources.geometry(new THREE.BufferGeometry().setFromPoints(points)), metal));
    clock.add(new THREE.LineSegments(resources.geometry(new THREE.BufferGeometry().setFromPoints(ticks)), metal));
    const marker = new THREE.Mesh(resources.geometry(new THREE.OctahedronGeometry(lunarGuideRadius * 0.052)),
      resources.material(new THREE.MeshBasicMaterial({ color, toneMapped: false })));
    const hand = new THREE.Group();
    marker.position.z = -radius;
    hand.add(marker);
    clock.add(hand);
    return hand;
  });
  clock.add(new THREE.Line(resources.geometry(new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, -lunarGuideRadius * 1.02), new THREE.Vector3(0, 0, -lunarGuideRadius * 1.5),
  ])), resources.material(new THREE.LineBasicMaterial({ color: 0xffffff }))));
  group.add(clock);
  const end = new THREE.Vector3();
  return { group, setStartingLongitude(earth: THREE.Vector3, moon: THREE.Vector3) {
    end.subVectors(moon, earth);
    end.y = 0;
    end.setLength(lunarGuideRadius * 1.65);
    fixedLongitude.positions.setXYZ(1, end.x, 0, end.z);
    fixedLongitude.positions.needsUpdate = true;
  }, update(kind: LunarCycle | 'all' | 'months', earth: THREE.Vector3, moon: THREE.Vector3, elapsedDays = 0) {
    fixedLongitude.line.visible = kind === 'months';
    clock.visible = kind === 'all';
    if (clock.visible) {
      for (let i = 0; i < hands.length; i++) hands[i].rotation.y = -2 * Math.PI * (elapsedDays / lunarCycles[i].days % 1);
    }
    group.position.copy(earth);
    earthOrbit.position.copy(earth).negate();
    plane.visible = kind === 'all' || kind === 'node';
    sunlight.line.visible = kind === 'all' || kind === 'phase' || kind === 'months';
    distance.line.visible = kind === 'all' || kind === 'distance' || kind === 'months';
    end.copy(earth).negate().setLength(lunarGuideRadius * 1.35);
    sunlight.positions.setXYZ(1, end.x, end.y, end.z);
    sunlight.positions.needsUpdate = true;
    end.subVectors(moon, earth);
    distance.positions.setXYZ(1, end.x, end.y, end.z);
    distance.positions.needsUpdate = true;
    crossing.line.visible = planePoint.visible = plane.visible;
    if (plane.visible) {
      planePoint.position.set(end.x, 0, end.z);
      crossing.positions.setXYZ(0, end.x, 0, end.z);
      crossing.positions.setXYZ(1, end.x, end.y, end.z);
      crossing.positions.needsUpdate = true;
    }
  } };
}
