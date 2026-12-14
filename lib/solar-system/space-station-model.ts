import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { findBody } from '../solar-data';
import { orbitalPosition } from './orbit-math';

export function createSpaceStationGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  function add(geometry: THREE.BufferGeometry, color: string, x: number, y: number, z: number) {
    geometry.translate(x, y, z);
    const tint = new THREE.Color(color);
    const colors = new Float32Array(geometry.getAttribute('position').count * 3);
    for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i);
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    parts.push(geometry);
  }

  add(new THREE.BoxGeometry(1.95, 0.055, 0.07), '#b6b9bf', 0, 0, 0);
  for (const z of [-0.28, -0.07, 0.15, 0.34]) {
    add(new THREE.CylinderGeometry(0.055, 0.055, 0.19, 12).rotateX(Math.PI / 2), '#e3e5e9', 0, 0, z);
  }
  for (const side of [-1, 1]) {
    add(new THREE.CylinderGeometry(0.047, 0.047, 0.23, 12).rotateZ(Math.PI / 2), '#d2d7df', side * 0.13, 0, 0.03);
    add(new THREE.BoxGeometry(0.16, 0.025, 0.17), '#d3d8e1', side * 0.22, 0.055, -0.16);
    for (const trussPosition of [0.58, 0.89]) {
      const x = side * trussPosition;
      add(new THREE.BoxGeometry(0.024, 0.022, 0.93), '#a4a9b5', x, 0, 0);
      for (const z of [-0.27, 0.27]) {
        add(new THREE.BoxGeometry(0.20, 0.014, 0.39), '#3a548a', x, 0, z);
        add(new THREE.BoxGeometry(0.012, 0.018, 0.39), '#ba914f', x, 0, z);
      }
    }
  }

  const geometry = mergeGeometries(parts)!;
  for (const part of parts) part.dispose();
  return geometry;
}

const station = findBody('International Space Station');
const normal = orbitalPosition(station, Math.PI / 2).cross(orbitalPosition(station, 0)).normalize();
const radial = new THREE.Vector3();
const tangent = new THREE.Vector3();
const attitude = new THREE.Matrix4();

export function orientSpaceStation(mesh: THREE.Mesh, position: THREE.Vector3, earth: THREE.Vector3): void {
  radial.subVectors(position, earth).normalize();
  tangent.crossVectors(normal, radial);
  mesh.quaternion.setFromRotationMatrix(attitude.makeBasis(normal, radial, tangent));
}
