import * as THREE from 'three';
import type { SceneBody } from './body-scene';
import type { ResourceRegistry } from './resources';

export function createLightPulse(resources: ResourceRegistry, pixelRatio: number) {
  const group = new THREE.Group();
  group.visible = false;
  const waveMaterial = resources.material(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { strength: { value: 1 } },
    vertexShader: `
      varying vec3 viewNormal;
      varying vec3 viewPosition;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.0);
        viewNormal = normalMatrix * normal;
        viewPosition = p.xyz;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      varying vec3 viewNormal;
      varying vec3 viewPosition;
      uniform float strength;
      void main() {
        float rim = 1.0 - abs(dot(normalize(viewNormal), normalize(viewPosition)));
        vec3 color = mix(vec3(0.08, 0.46, 0.62), vec3(0.48, 0.98, 1.0), rim * rim);
        gl_FragColor = vec4(color, strength * (0.012 + 0.65 * pow(rim, 4.0)));
      }`,
  }));
  const wave = new THREE.Mesh(resources.geometry(new THREE.SphereGeometry(1, 96, 64)), waveMaterial);
  group.add(wave);

  // A screen-sized core keeps a pulse legible even on true-scale routes.
  const count = 32;
  const offsets = Array.from({ length: count }, (_, i) => i / (count - 1));
  const trailGeometry = resources.geometry(new THREE.BufferGeometry());
  trailGeometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(count * 3), 3));
  trailGeometry.setAttribute('lag', new THREE.Float32BufferAttribute(offsets, 1));
  const trailMaterial = resources.material(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { tail: { value: new THREE.Vector3() }, pixelRatio: { value: pixelRatio }, arrival: { value: 0 }, opacity: { value: 1 } },
    vertexShader: `
      attribute float lag;
      uniform vec3 tail;
      uniform float pixelRatio;
      uniform float arrival;
      varying float head;
      varying float weight;
      void main() {
        head = 1.0 - step(0.001, lag);
        weight = 1.0 - lag;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(-lag * tail, 1.0);
        gl_PointSize = pixelRatio * mix(3.0 + weight * 7.0, 32.0 + 18.0 * arrival, head);
      }`,
    fragmentShader: `
      varying float head;
      varying float weight;
      uniform float arrival;
      uniform float opacity;
      void main() {
        float r = length(gl_PointCoord * 2.0 - 1.0);
        float core = exp(-40.0*r*r);
        float glow = max(0.0, exp(-5.0*r*r) - 0.007);
        float ring = exp(-80.0 * abs(r - 0.74)) * arrival * head;
        vec3 color = mix(vec3(1.0, 0.48, 0.12), vec3(1.0, 0.99, 0.82), core);
        float alpha = (core + 0.55*glow + ring) * mix(0.3*weight, 1.0, head);
        gl_FragColor = vec4(color, min(alpha, 1.0) * opacity);
      }`,
  }));
  const packet = new THREE.Points(trailGeometry, trailMaterial);
  packet.frustumCulled = false;
  group.add(packet);
  const direction = new THREE.Vector3();
  return {
    group,
    update(from: SceneBody, to: SceneBody, progress: number, opacity: number) {
      group.position.copy(from.group.position);
      direction.subVectors(to.group.position, from.group.position);
      const distance = direction.length();
      direction.normalize();
      const start = Math.min(from.mesh.scale.x, distance);
      const travel = Math.max(0, distance - start - to.mesh.scale.x);
      const radius = start + progress * travel;
      wave.scale.setScalar(Math.max(radius, 1e-12));
      waveMaterial.uniforms.strength.value = (1 - 0.65 * progress) * opacity;
      trailMaterial.uniforms.opacity.value = opacity;
      packet.position.copy(direction).multiplyScalar(radius);
      trailMaterial.uniforms.tail.value.copy(direction).multiplyScalar(Math.min(progress, 0.12) * travel);
      trailMaterial.uniforms.arrival.value = THREE.MathUtils.smoothstep(progress, 0.96, 1);
    },
  };
}
