import * as THREE from 'three';

const direction = new THREE.Vector3();
const inverse = new THREE.Quaternion();
export type DistantLabelPlacement = { x: number; y: number; offscreen: boolean };

// Project actual object positions without the renderer's far-plane limit.
// Off-screen and rear objects are hidden, never moved onto the viewport edge.
export function projectDistantLabel(position: THREE.Vector3, camera: THREE.PerspectiveCamera, width: number, height: number, target: DistantLabelPlacement): void {
  direction.subVectors(position, camera.position).applyQuaternion(inverse.copy(camera.quaternion).invert());
  const tangent = Math.tan(camera.getEffectiveFOV() * Math.PI / 360);
  const depth = Math.max(Math.abs(direction.z), 1e-12);
  const x = direction.x / (depth * tangent * camera.aspect);
  const y = -direction.y / (depth * tangent);
  target.offscreen = direction.z >= 0 || Math.abs(x) > 1 || Math.abs(y) > 1;
  target.x = (x + 1) * width / 2;
  target.y = (y + 1) * height / 2;
}
