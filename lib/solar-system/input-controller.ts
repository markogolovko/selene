import { englishMessage } from '../language';
import * as THREE from 'three';
import type { BodyName } from '../solar-data';
import type { EarthObserverView } from './earth-observer-view';
import type { BodyScene } from './body-scene';
import type { Landmark } from './types';
import { earthLandmarkAt, readEarthGridAt } from './earth-overlays';

export type SceneInputController = { dispose(): void };

export function bindSceneInput(options: {
  canvas: HTMLCanvasElement;
  host: HTMLDivElement;
  camera: THREE.Camera;
  bodyScene: BodyScene;
  observerView: EarthObserverView;
  selectionLocked: () => boolean;
  focus: (name: BodyName) => void;
  zoomObserver: (delta: number) => void;
  onSelect: (name: BodyName | null) => void;
  onLandmarkSelect: (selection: { landmark: Landmark; x: number; y: number } | null) => void;
  onContextLost: () => void;
  onError: (message: string) => void;
}): SceneInputController {
  const { canvas, host, camera, bodyScene, observerView, focus, zoomObserver, onSelect, onLandmarkSelect, onContextLost, onError } = options;
  const pointer = new THREE.Vector2(), start = new THREE.Vector2(), end = new THREE.Vector2();
  let pointerLabel: BodyName | null = null;
  const labelPointerDown = (event: PointerEvent) => {
    if (options.selectionLocked() || observerView.active || event.button !== 0) return;
    const label = event.target instanceof Element ? event.target.closest('button.planet-label') : null;
    if (!label) { pointerLabel = null; return; }
    const item = bodyScene.objects.find((candidate) => candidate.label === label);
    if (!item?.mesh.visible) return;
    pointerLabel = item.body.name;
    // Let OrbitControls capture this real pointer on the canvas. Subsequent
    // movement rotates the camera; a short click still selects the label.
    canvas.dispatchEvent(new PointerEvent('pointerdown', {
      pointerId: event.pointerId, pointerType: event.pointerType, isPrimary: event.isPrimary,
      clientX: event.clientX, clientY: event.clientY, button: event.button, buttons: event.buttons,
      ctrlKey: event.ctrlKey, metaKey: event.metaKey, shiftKey: event.shiftKey, altKey: event.altKey,
      bubbles: false, cancelable: true,
    }));
    event.preventDefault();
  };
  const raycaster = new THREE.Raycaster();
  const bodyMeshes = bodyScene.objects.map(({ mesh }) => mesh);
  const gridTooltip = document.createElement('div'); gridTooltip.className = 'earth-grid-tooltip'; gridTooltip.hidden = true; host.appendChild(gridTooltip);
  const setPointerFromEvent = (event: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    return rect;
  };
  const pointerDown = (event: PointerEvent) => {
    start.set(event.clientX, event.clientY);
    if (!observerView.active) return;
    observerView.beginDrag(event.clientX, event.clientY);
    canvas.setPointerCapture?.(event.pointerId);
    gridTooltip.hidden = true;
  };
  const pointerMove = (event: PointerEvent) => {
    if (options.selectionLocked()) { gridTooltip.hidden = true; return; }
    if (observerView.active) {
      observerView.moveDrag(event.clientX, event.clientY);
      gridTooltip.hidden = true;
      return;
    }
    if (event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;
    const rect = setPointerFromEvent(event);
    const hit = raycaster.intersectObjects(bodyMeshes, false).find(({ object }) => object.visible);
    const reading = hit?.object === bodyScene.earth.mesh
      ? readEarthGridAt(bodyScene.earth.mesh.worldToLocal(hit.point).normalize()) : null;
    if (!reading) { gridTooltip.hidden = true; return; }
    gridTooltip.textContent = reading.label;
    const measurement = document.createElement('span'); measurement.className = reading.className; measurement.textContent = reading.measurement;
    gridTooltip.appendChild(measurement);
    gridTooltip.style.left = `${event.clientX - rect.left + 14}px`;
    gridTooltip.style.top = `${event.clientY - rect.top + 14}px`;
    gridTooltip.hidden = false;
  };
  const pointerLeave = () => { observerView.endDrag(); gridTooltip.hidden = true; };
  const pointerUp = (event: PointerEvent) => {
    if (observerView.active) {
      observerView.endDrag();
      if (canvas.hasPointerCapture?.(event.pointerId)) canvas.releasePointerCapture?.(event.pointerId);
      return;
    }
    if (options.selectionLocked()) { pointerLabel = null; return; }
    end.set(event.clientX, event.clientY);
    const clickedLabel = pointerLabel;
    pointerLabel = null;
    if (start.distanceTo(end) > 5) return;
    if (clickedLabel) {
      if (!bodyScene.objectByName.get(clickedLabel)?.mesh.visible) return;
      onLandmarkSelect(null); focus(clickedLabel); onSelect(clickedLabel); return;
    }
    setPointerFromEvent(event);
    const hit = raycaster.intersectObjects(bodyMeshes, false).find(({ object }) => object.visible);
    const landmark = hit?.object === bodyScene.earth.mesh
      ? earthLandmarkAt(bodyScene.earth.mesh.worldToLocal(hit.point).normalize()) : undefined;
    if (landmark) {
      const rect = canvas.getBoundingClientRect();
      const popupWidth = Math.min(280, rect.width - 24);
      const x = Math.max(12, Math.min(event.clientX - rect.left + 14, rect.width - popupWidth - 12));
      const y = Math.max(12, Math.min(event.clientY - rect.top + 14, rect.height - 210));
      onSelect('Earth'); onLandmarkSelect({ landmark, x, y });
      return;
    }
    onLandmarkSelect(null);
    if (hit) { const name = hit.object.userData.name as BodyName; focus(name); onSelect(name); }
  };
  const pointerCancel = (event: PointerEvent) => {
    pointerLabel = null;
    observerView.endDrag();
    if (canvas.hasPointerCapture?.(event.pointerId)) canvas.releasePointerCapture?.(event.pointerId);
  };
  const wheel = (event: WheelEvent) => {
    if (!observerView.active) return;
    event.preventDefault(); zoomObserver(Math.sign(event.deltaY) * 4);
  };
  const contextLost = (event: Event) => {
    event.preventDefault(); onContextLost();
    onError(englishMessage('sceneError.contextLost'));
  };
  canvas.addEventListener('pointerdown', pointerDown);
  host.addEventListener('pointerdown', labelPointerDown);
  canvas.addEventListener('pointermove', pointerMove);
  canvas.addEventListener('pointerleave', pointerLeave);
  canvas.addEventListener('pointerup', pointerUp);
  canvas.addEventListener('pointercancel', pointerCancel);
  canvas.addEventListener('wheel', wheel, { passive: false });
  canvas.addEventListener('webglcontextlost', contextLost);
  return {
    dispose() {
      host.removeEventListener('pointerdown', labelPointerDown);
      canvas.removeEventListener('pointerdown', pointerDown); canvas.removeEventListener('pointermove', pointerMove);
      canvas.removeEventListener('pointerleave', pointerLeave); canvas.removeEventListener('pointerup', pointerUp);
      canvas.removeEventListener('pointercancel', pointerCancel); canvas.removeEventListener('wheel', wheel);
      canvas.removeEventListener('webglcontextlost', contextLost); gridTooltip.remove();
    },
  };
}
