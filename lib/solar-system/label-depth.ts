import type * as THREE from 'three';

export type LabelDepth = { position: THREE.Vector3; label: HTMLButtonElement; depth: number };

// Reuse these records each frame. Larger z-index means nearer to the camera,
// independent of catalog order or the order in which buttons were created.
export function updateLabelDepth(camera: THREE.Camera, entries: LabelDepth[]): void {
  const matrix = camera.matrixWorldInverse.elements;
  for (const entry of entries) {
    const { x, y, z } = entry.position;
    entry.depth = -(matrix[2] * x + matrix[6] * y + matrix[10] * z + matrix[14]);
  }
  entries.sort((first, second) => second.depth - first.depth);
  entries.forEach((entry, index) => {
    const order = String(index + 1);
    if (entry.label.style.zIndex !== order) entry.label.style.zIndex = order;
  });
}
