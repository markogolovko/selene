import * as THREE from 'three';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { type BodyName, isDistantStar } from '../solar-data';
import { orbitRadius } from './orbit-math';
import type { BodyScene } from './body-scene';

export type FocusCameraPlan = { near: number; distance: number; transitionThreshold: number; minDistance: number; offset: [number, number, number] };
export function calculateFocusCameraPlan(input: { selected: boolean; realScale: boolean; radius: number; displayRadius: number; currentDistance: number; homeVector: [number, number, number]; mobile: boolean; encounterSeparation?: number; systemRadius?: number }): FocusCameraPlan {
  const { selected, realScale, radius, displayRadius, currentDistance, homeVector, mobile, encounterSeparation } = input;
  const homeDistance = Math.hypot(...homeVector);
  const near = selected && (realScale || encounterSeparation !== undefined) ? Math.max(radius * 0.08, 0.000000001) : 0.1;
  let preferredDistance = selected ? realScale ? Math.max(radius * 8, 0.000001) : Math.max(displayRadius * 7, 4) : homeDistance;
  if (selected && encounterSeparation !== undefined) {
    preferredDistance = Math.min(preferredDistance, Math.max(encounterSeparation * 5, radius * 8));
  }
  if (selected && input.systemRadius !== undefined) preferredDistance = Math.max(preferredDistance, input.systemRadius * 3.5);
  const distance = selected ? Math.min(currentDistance, preferredDistance) : homeDistance;
  const transitionThreshold = Math.min(0.03, Math.max(distance * 0.005, 0.000000001));
  const minDistance = selected ? Math.max(radius * 1.8, near * 2.5) : 5;
  const scale = distance / Math.hypot(0.4, 0.6, 1);
  const offset: [number, number, number] = selected ? [0.4 * scale, 0.6 * scale, 1 * scale] : homeVector.map((value) => value * (mobile ? 1.4 : 1)) as [number, number, number];
  return { near, distance, transitionThreshold, minDistance, offset };
}

export type FocusCameraController = {
  focus: (name: BodyName | null, preserveView?: boolean) => void;
  focusStars: () => void;
  update: (target: THREE.Vector3 | null, elapsed: number, now: number) => void;
  cancel: () => void;
};

export function createFocusCameraController(options: {
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  bodyScene: BodyScene;
  home: THREE.Vector3;
  origin: THREE.Vector3;
  isRealScale: () => boolean;
  width: () => number;
  radiusFor: (name: BodyName) => number;
}): FocusCameraController {
  const { camera, controls, bodyScene, home, origin, isRealScale, width, radiusFor } = options;
  const offset = new THREE.Vector3();
  const lastTarget = new THREE.Vector3();
  const desired = new THREE.Vector3();
  const destination = new THREE.Vector3();
  const delta = new THREE.Vector3();
  const starCenter = new THREE.Vector3();
  const starDirection = new THREE.Vector3();
  const starBounds = new THREE.Box3();
  const starSpan = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  let starOverview = false;
  let wideView = false;
  let normalNear = 0.1;
  let transition = false;
  let transitionStartedAt = 0;
  let transitionThreshold = 0.03;
  let focusedName: BodyName | null = null;
  let preservedMinimumDistance: number | null = null;

  function focus(name: BodyName | null, preserveView = false) {
    starOverview = false;
    focusedName = name;
    const item = name ? bodyScene.objectByName.get(name) : undefined;
    const radius = item ? radiusFor(item.body.name) : 0;
    let encounterSeparation = name === 'International Space Station' ? 0 : undefined;
    if (!isRealScale() && item && (name === 'Earth' || name === 'Moon' || name === 'Apophis') && radius < item.body.radius) {
      encounterSeparation = name === 'Moon' ? 0
        : bodyScene.earth.group.position.distanceTo(bodyScene.objectByName.get('Apophis')!.group.position);
      // Earth frames the lunar system; Apophis frames the closer Earth flyby.
      if (name === 'Earth') encounterSeparation = Math.max(encounterSeparation, bodyScene.earth.group.position.distanceTo(bodyScene.moon.group.position));
    }
    const currentDistance = camera.position.distanceTo(controls.target);
    const systemRadius = item && isDistantStar(item.body)
      ? Math.max(0, ...bodyScene.objects.filter(({ body }) => 'parent' in body && body.parent === item.body.name).map(({ body }) => orbitRadius(body, isRealScale())))
      : undefined;
    const plan = calculateFocusCameraPlan({ selected: Boolean(item), realScale: isRealScale(), radius, displayRadius: item?.body.radius ?? 0, currentDistance, homeVector: [home.x, home.y, home.z], mobile: width() < 700, encounterSeparation, systemRadius });
    camera.near = plan.near;
    normalNear = plan.near;
    camera.updateProjectionMatrix();
    transitionThreshold = plan.transitionThreshold;
    const preserveNear = name === 'Apophis' ? Math.max(radius * 0.08, currentDistance * 0.001, 0.000000001) : plan.near;
    preservedMinimumDistance = preserveView
      ? Math.min(Math.max(radius * 1.8, preserveNear * 2.5), Math.max(currentDistance * 0.5, 0.000000001))
      : null;
    controls.minDistance = preservedMinimumDistance ?? plan.minDistance;
    if (preserveView) {
      // Changing display scale should keep the user's orbit view and zoom.
      const target = item ? item.group.position : origin;
      camera.position.add(delta.copy(target).sub(controls.target));
      controls.target.copy(target);
      lastTarget.copy(target);
      transition = false;
      return;
    }
    offset.set(...plan.offset);
    if (item?.body.name === 'International Space Station') {
      // Start above the station so its solar arrays are visible against Earth.
      delta.subVectors(item.group.position, bodyScene.earth.group.position).normalize();
      offset.multiplyScalar(0.25).addScaledVector(delta, plan.distance).setLength(plan.distance);
    }
    transition = true;
    transitionStartedAt = performance.now();
    lastTarget.copy(item ? item.group.position : origin);
  }

  function focusStars() {
    starBounds.makeEmpty();
    bodyScene.objects.forEach(({ body, group }) => {
      if (body.name === 'Sun' || isDistantStar(body)) starBounds.expandByPoint(group.position);
    });
    starBounds.getCenter(starCenter); starBounds.getSize(starSpan);
    const distance = calculateStarOverviewDistance(starSpan.length(), camera.fov, camera.aspect, width() < 700);
    starDirection.crossVectors(starSpan, up).normalize().negate();
    if (starDirection.lengthSq() === 0) starDirection.set(0, 0, 1);
    offset.copy(starDirection).multiplyScalar(distance);
    starOverview = true;
    focusedName = null;
    controls.minDistance = 5;
    normalNear = 0.1;
    transitionThreshold = distance * 0.0001;
    transition = true;
    transitionStartedAt = performance.now();
  }

  function update(target: THREE.Vector3 | null, elapsed: number, now: number) {
    desired.copy(starOverview ? starCenter : target ?? origin);
    if (transition) {
      const factor = 1 - Math.exp(-elapsed * 5);
      controls.target.lerp(desired, factor);
      destination.copy(desired).add(offset);
      camera.position.lerp(destination, factor);
      if (camera.position.distanceTo(destination) < transitionThreshold || now - transitionStartedAt > 1_500) {
        controls.target.copy(desired);
        camera.position.copy(destination);
        transition = false;
      }
    } else if (target) {
      camera.position.add(delta.copy(desired).sub(lastTarget));
      controls.target.copy(desired);
    }
    lastTarget.copy(desired);

    if (focusedName === 'Apophis' || (!isRealScale() && (focusedName === 'Earth' || focusedName === 'Moon'))) {
      const item = bodyScene.objectByName.get(focusedName)!;
      const radius = radiusFor(focusedName);
      // Recompute clipping and minimum distance after camera transitions move it.
      // Otherwise OrbitControls can apply the previous overview distance on the arrival frame.
      const viewNear = focusedName === 'Apophis' ? camera.position.distanceTo(controls.target) * 0.001 : 0;
      const near = isRealScale() || radius < item.body.radius ? Math.max(radius * 0.08, viewNear, 0.000000001) : 0.1;
      if (camera.near !== near) { camera.near = near; camera.updateProjectionMatrix(); }
      const minimumDistance = Math.max(radius * 1.8, near * 2.5);
      controls.minDistance = preservedMinimumDistance === null
        ? minimumDistance
        : Math.min(minimumDistance, preservedMinimumDistance);
    }
    const viewDistance = camera.position.distanceTo(controls.target);
    // Hand off to star markers before the local 2,500-unit far plane can
    // clip the focused system. The two visibility ranges must overlap.
    const wide = isRealScale() && viewDistance > 1_000;
    const far = wide ? Math.max(2500, viewDistance * 4) : 2500;
    const near = wide ? viewDistance / 100_000 : wideView ? normalNear : camera.near;
    if (camera.far !== far || camera.near !== near) {
      camera.far = far; camera.near = near; camera.updateProjectionMatrix();
    }
    wideView = wide;
  }
  const cancel = () => { transition = false; };
  return { focus, focusStars, update, cancel };
}

export function calculateStarOverviewDistance(separation: number, fovDegrees: number, aspect: number, mobile: boolean): number {
  // Fit the enclosing sphere inside the central space left by the panels.
  const usableTangent = Math.tan(fovDegrees * Math.PI / 360) * Math.min(aspect * (mobile ? 0.8 : 0.45), 0.6);
  return separation / 2 * Math.sqrt(1 + 1 / usableTangent ** 2) * 1.15;
}
