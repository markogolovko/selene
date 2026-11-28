import * as THREE from 'three';
import type { SolarBody } from '../solar-data';
import type { ResourceRegistry } from './resources';

// All diagram coordinates are in units of the body's physical radius.
const impact = 1.2;
const extent = 4;
const segments = 128;

export function relativityModel(body: SolarBody) {
  if (!body.massKg || body.radiusBasis === 'Illustrative') return null;
  const rs = 2 * 6.67430e-11 * body.massKg / (299_792_458 ** 2 * body.physicalRadiusKm * 1000);
  const angle = 2 * rs / impact; // 4GM/(bc²), in radians, for a distant source and observer.
  return {
    rs,
    arcseconds: angle * 180 / Math.PI * 3600,
    // Shared display scales preserve comparisons at equal multiples of body radius.
    heightGain: 250,
    bendGain: 20_000,
  };
}

type Model = NonNullable<ReturnType<typeof relativityModel>>;

// First-order transverse null-ray equation integrated along the incoming line:
// y'' = -rs*b/(x²+b²)^(3/2), with zero incoming slope at infinity.
export function rayHeight(x: number, model: Model) {
  return impact - model.bendGain * model.rs / impact * (Math.hypot(x, impact) + x);
}

export function createGravityField(resources: ResourceRegistry) {
  const group = new THREE.Group();
  const gridRadii: number[] = [];
  const vertices: number[] = [];
  function point(r: number, phi: number) {
    vertices.push(r * Math.cos(phi), 0, r * Math.sin(phi));
    gridRadii.push(r);
  }
  for (let ring = 0; ring <= 12; ring++) {
    const r = 1 + ring / 4;
    for (let i = 0; i < 96; i++) {
      point(r, i * Math.PI / 48);
      point(r, (i + 1) * Math.PI / 48);
      if (ring < 12 && i % 4 === 0) {
        point(r, i * Math.PI / 48);
        point(r + 0.25, i * Math.PI / 48);
      }
    }
  }
  const gridGeometry = resources.geometry(new THREE.BufferGeometry());
  const gridPositions = new THREE.Float32BufferAttribute(vertices, 3);
  gridGeometry.setAttribute('position', gridPositions);
  group.add(new THREE.LineSegments(gridGeometry, resources.material(new THREE.LineBasicMaterial({
    color: '#75ceca', transparent: true, opacity: 0.58, depthWrite: false,
  }))));

  const experiment = new THREE.Group();
  group.add(experiment);
  const referenceGeometry = resources.geometry(new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-extent, impact, 0), new THREE.Vector3(extent, impact, 0),
  ]));
  const reference = new THREE.Line(referenceGeometry, resources.material(new THREE.LineDashedMaterial({
    color: '#b4b9c6', dashSize: 0.12, gapSize: 0.1,
  })));
  reference.computeLineDistances();
  experiment.add(reference);
  const rayGeometry = resources.geometry(new THREE.BufferGeometry());
  const rayPositions = new THREE.Float32BufferAttribute(new Float32Array((segments + 1) * 3), 3);
  rayGeometry.setAttribute('position', rayPositions);
  const rayMaterial = resources.material(new THREE.LineBasicMaterial({ color: '#ffcd65', toneMapped: false }));
  experiment.add(new THREE.Line(rayGeometry, rayMaterial));
  const pulse = new THREE.Mesh(resources.geometry(new THREE.SphereGeometry(0.048, 12, 8)),
    resources.material(new THREE.MeshBasicMaterial({ color: '#fff1b0', toneMapped: false })));
  experiment.add(pulse);

  group.visible = experiment.visible = false;
  let source: SolarBody | undefined;
  let model: Model | null = null;
  let progress = 0;
  return {
    group,
    update(body: SolarBody | undefined, elapsed: number) {
      if (source !== body) {
        source = body;
        model = body ? relativityModel(body) : null;
        group.visible = Boolean(model);
        experiment.visible = false;
        if (model) {
          for (let i = 0; i < gridRadii.length; i++) {
            // Schwarzschild spatial embedding, translated to zero height at the surface.
            const height = 2 * Math.sqrt(model.rs) * (Math.sqrt(gridRadii[i] - model.rs) - Math.sqrt(1 - model.rs));
            gridPositions.setY(i, height * model.heightGain);
          }
          gridPositions.needsUpdate = true;
          gridGeometry.computeBoundingSphere();
          for (let i = 0; i <= segments; i++) {
            const x = extent * (2 * i / segments - 1);
            rayPositions.setXYZ(i, x, rayHeight(x, model), 0);
          }
          rayPositions.needsUpdate = true;
          rayGeometry.computeBoundingSphere();
        }
      }
      if (!experiment.visible || !model) return;
      progress = Math.min(1, progress + elapsed / 5);
      const x = extent * (2 * progress - 1);
      pulse.position.set(x, rayHeight(x, model), 0);
      rayGeometry.setDrawRange(0, 1 + Math.floor(progress * segments));
    },
    sendRay() {
      progress = 0;
      experiment.visible = Boolean(model);
    },
  };
}
