import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { updateLabelDepth } from '../lib/solar-system/label-depth';
import { projectDistantLabel } from '../lib/solar-system/distant-label';
import { findBody } from '../lib/solar-data';
import { orbitalPosition, bodyRadius } from '../lib/solar-system/orbit-math';
import { createFocusCameraController } from '../lib/solar-system/camera-controller';
import { updateBodyLabels, type BodyScene, type SceneBody } from '../lib/solar-system/body-scene';

function fixture(width: number, height: number) {
  const objects = (['Sun', 'Proxima Centauri'] as const).map((name): SceneBody => {
    const body = findBody(name);
    const mesh = new THREE.Mesh();
    mesh.scale.setScalar(bodyRadius(body, true));
    const classes = new Set<string>();
    const label = { hidden: false, textContent: '', style: { transform: '' }, setAttribute() {}, classList: {
      toggle(name: string, enabled: boolean) { if (enabled) classes.add(name); else classes.delete(name); },
      remove(...names: string[]) { names.forEach((name) => classes.delete(name)); },
      contains(name: string) { return classes.has(name); },
    } } as unknown as HTMLButtonElement;
    return { body, group: new THREE.Group(), mesh, label, ring: null, phase: 0 };
  });
  const proxima = objects[1];
  proxima.group.position.copy(orbitalPosition(proxima.body, 0, true));
  const scene = { objects, projected: new THREE.Vector3(), objectByName: new Map(objects.map((item) => [item.body.name, item])) } as BodyScene;
  const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 2500);
  camera.position.set(0, 64, 89);
  const controls = { target: new THREE.Vector3(), minDistance: 5 } as OrbitControls;
  const controller = createFocusCameraController({ camera, controls, bodyScene: scene, home: camera.position.clone(), origin: new THREE.Vector3(),
    isRealScale: () => true, width: () => width, radiusFor: (name) => bodyRadius(findBody(name), true) });
  return { camera, controls, controller, objects, scene };
}

describe('interstellar overview', () => {
  it('hides Eris behind Earth and restores its marker past the limb', () => {
    const { camera, objects, scene } = fixture(375, 667);
    const [earth, eris] = objects;
    earth.body = findBody('Earth');
    eris.body = findBody('Eris');
    const radius = bodyRadius(earth.body, true);
    earth.mesh.scale.setScalar(radius);
    eris.mesh.scale.setScalar(bodyRadius(eris.body, true));
    camera.near = radius * 0.08;
    camera.updateProjectionMatrix();
    camera.position.set(0, 0, 6 * radius);
    camera.updateMatrixWorld();
    eris.group.position.set(0, 0, -600);
    const update = () => updateBodyLabels(scene, { camera, observerMarkers: new Map(), earthObserver: null,
      selectedSystem: 'Earth', labels: true, realScale: true, width: 375, height: 667 });
    update();
    expect(eris.label.hidden).toBe(true);
    expect(earth.label.hidden).toBe(false);
    eris.group.position.x = 110;
    update();
    expect(eris.label.hidden).toBe(false);
    expect(eris.label.classList.contains('object-marker')).toBe(true);
  });

  it('changes the front-most marker when real OrbitControls rotate around the stars', () => {
    const { camera, scene, objects } = fixture(1280, 720);
    const controls = new OrbitControls(camera);
    const controller = createFocusCameraController({ camera, controls, bodyScene: scene, home: camera.position.clone(), origin: new THREE.Vector3(),
      isRealScale: () => true, width: () => 1280, radiusFor: (name) => bodyRadius(findBody(name), true) });
    controller.focusStars(); controller.update(null, 0.016, performance.now() + 2000);
    controls.update(); controller.cancel();
    const entries = objects.map(({ group, label }) => ({ position: group.position, label, depth: 0 }));
    const frontLabels: HTMLButtonElement[] = [];
    for (const angle of [Math.PI / 2, -Math.PI]) {
      controls.rotateLeft(angle);
      controller.update(null, 0.016, performance.now() + 3000);
      controls.update(); camera.updateMatrixWorld();
      updateLabelDepth(camera, entries);
      const near = objects.map((object) => ({ label: object.label, depth: -object.group.position.clone().applyMatrix4(camera.matrixWorldInverse).z }))
        .sort((first, second) => first.depth - second.depth);
      expect(Number(near[0].label.style.zIndex)).toBeGreaterThan(Number(near[1].label.style.zIndex));
      frontLabels.push(near[0].label);
    }
    expect(frontLabels[0]).not.toBe(frontLabels[1]);
  });
  it('keeps user orbit input and lets either star move in front of the other', () => {
    const { camera, controls, controller, objects } = fixture(1280, 720);
    controller.focusStars(); controller.update(null, 0.016, performance.now() + 2000);
    const center = controls.target.clone();
    const initialOffset = camera.position.clone().sub(center);
    const depthDifferences: number[] = [];
    controller.cancel();
    for (const angle of [Math.PI / 2, -Math.PI / 2]) {
      camera.position.copy(initialOffset).applyAxisAngle(new THREE.Vector3(0, 1, 0), angle).add(center);
      camera.lookAt(center);
      const position = camera.position.clone(), orientation = camera.quaternion.clone();
      controller.update(null, 0.016, performance.now() + 3000);
      expect(camera.position.distanceTo(position)).toBeLessThan(1e-8);
      expect(camera.quaternion.equals(orientation)).toBe(true);
      expect(controls.target.distanceTo(center)).toBeLessThan(1e-8);
      depthDifferences.push(camera.position.distanceTo(objects[0].group.position) - camera.position.distanceTo(objects[1].group.position));
    }
    expect(depthDifferences[0] * depthDifferences[1]).toBeLessThan(0);
  });
  it('keeps the Sun visible through the local-to-global handoff in both zoom directions', () => {
    const { camera, controls, controller, objects, scene } = fixture(1280, 720);
    controller.focus('Sun');
    controller.update(objects[0].group.position, 0.016, performance.now() + 2000);
    const distances = [100, 999, 1000, 1001, 2499, 2500, 2501, 9999, 10_000, 10_001, 100_000];
    for (const distance of [...distances, ...distances.toReversed()]) {
      camera.position.copy(controls.target).add(new THREE.Vector3(0, 0, distance));
      controller.update(objects[0].group.position, 0.016, performance.now());
      camera.lookAt(controls.target);
      camera.updateMatrixWorld();
      updateBodyLabels(scene, { camera, observerMarkers: new Map(), earthObserver: null, selectedSystem: 'Sun', labels: true,
        realScale: true, width: 1280, height: 720 });
      expect(objects[0].label.hidden, `Sun label at distance ${distance}`).toBe(false);
      expect(objects[0].label.classList.contains('object-marker')).toBe(true);
      if (distance > 1000) {
        const placement = { x: 0, y: 0, offscreen: false };
        projectDistantLabel(objects[1].group.position, camera, 1280, 720, placement);
        expect(objects[1].label.hidden).toBe(placement.offscreen);
      }
    }
  });

  it('uses identical labels for stars and hides objects outside any viewport edge or behind the camera', () => {
    const { camera, controls, controller, objects, scene } = fixture(1280, 720);
    controller.focusStars(); controller.update(null, 0.016, performance.now() + 2000);
    camera.lookAt(controls.target); camera.updateMatrixWorld();
    const update = (labels = true) => updateBodyLabels(scene, { camera, observerMarkers: new Map(), earthObserver: null, selectedSystem: null,
      labels, realScale: true, width: 1280, height: 720 });
    update();
    for (const object of objects) {
      expect(object.label.hidden).toBe(false);
      expect(object.label.classList.contains('object-marker')).toBe(true);
    }
    for (const point of [[1e9, 0, -1], [-1e9, 0, -1], [0, 1e9, -1], [0, -1e9, -1], [0, 0, 1e9]]) {
      objects[0].group.position.set(...point as [number, number, number]).applyQuaternion(camera.quaternion).add(camera.position);
      update();
      expect(objects[0].label.hidden).toBe(true);
    }
    update(false);
    expect(objects.every((object) => object.label.hidden)).toBe(true);
  });

  it.each([[1280, 720], [390, 844]])('fits both stars inside the usable viewport at %s × %s', (width, height) => {
    const { camera, controls, controller, objects } = fixture(width, height);
    controller.focusStars();
    controller.update(null, 0.016, performance.now() + 2000);
    camera.lookAt(controls.target);
    camera.updateMatrixWorld();
    expect(controls.target.distanceTo(objects[1].group.position.clone().multiplyScalar(0.5))).toBeLessThan(1e-8);
    expect(camera.far).toBeGreaterThan(1_000_000);
    for (const item of objects) {
      const projected = item.group.position.clone().project(camera);
      expect(Math.abs(projected.x)).toBeLessThan(width < 700 ? 0.8 : 0.45);
      expect(Math.abs(projected.y)).toBeLessThan(0.6);
      expect(projected.z).toBeGreaterThan(-1);
      expect(projected.z).toBeLessThan(1);
    }
  });

  it('restores local clipping when returning to a star and when manually zooming back in', () => {
    const { camera, controls, controller, objects } = fixture(1280, 720);
    controller.focusStars();
    controller.update(null, 0.016, performance.now() + 2000);
    controller.focus('Sun');
    controller.update(objects[0].group.position, 0.016, performance.now() + 2000);
    const localNear = bodyRadius(findBody('Sun'), true) * 0.08;
    expect(camera.near).toBeCloseTo(localNear, 12);
    expect(camera.far).toBe(2500);
    camera.position.copy(controls.target).add(new THREE.Vector3(0, 0, 4_000_000));
    controller.update(objects[0].group.position, 0.016, performance.now());
    expect(camera.far).toBe(16_000_000);
    expect(camera.near).toBe(40);
    camera.position.copy(controls.target).add(new THREE.Vector3(0, 0, 1));
    controller.update(objects[0].group.position, 0.016, performance.now());
    expect(camera.far).toBe(2500);
    expect(camera.near).toBeCloseTo(localNear, 12);
  });
});
