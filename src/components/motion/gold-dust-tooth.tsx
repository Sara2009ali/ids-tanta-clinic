"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { buildSurface, DUST_LOOP, dustSpread, scatterOnSurface, toothDistance } from "./tooth-geometry";

/** Enough for the laptop panel; the small phone band needs far fewer to look full. */
const GRAINS_LARGE = 14000;
const GRAINS_SMALL = 5000;

const vertexShader = /* glsl */ `
  attribute vec3 away;
  attribute float seed;
  uniform float time, spread, pixelRatio;
  varying float glow;

  void main() {
    // Grains leave and return at slightly different moments, so the shape dissolves instead of jumping.
    float s = smoothstep(seed * 0.45, seed * 0.45 + 0.55, spread);
    vec3 p = mix(position, away, s);
    p += 0.018 * sin(vec3(1.3, 1.7, 1.1) * time + seed * 40.0);
    p.x += s * 0.25 * sin(time * 0.6 + seed * 20.0);

    vec4 view = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * view;
    float twinkle = 0.55 + 0.45 * sin(time * 2.0 + seed * 60.0);
    glow = twinkle * (1.0 - 0.55 * s) * smoothstep(-9.2, -6.6, view.z);
    gl_PointSize = pixelRatio * (1.7 + seed * seed * 3.4) * 7.0 / -view.z;
  }
`;

const fragmentShader = /* glsl */ `
  varying float glow;

  void main() {
    float alpha = smoothstep(0.5, 0.05, length(gl_PointCoord - 0.5));
    gl_FragColor = vec4(mix(vec3(0.86, 0.56, 0.14), vec3(1.0, 0.88, 0.55), glow), alpha * min(1.0, glow * 1.5));
  }
`;

/**
 * The login page's 3D scene, drawn in code with three.js: thousands of grains
 * of gold dust that gather into a tooth, hold, then drift apart and gather
 * again, turning gently toward the pointer. Decorative only (aria-hidden).
 *
 * Kept light: a single draw call moved by the graphics card, paused while the
 * tab is hidden, one still frame of the whole tooth when the OS asks for
 * reduced motion, everything disposed on unmount.
 */
export function GoldDustTooth({ className }: { className?: string }) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    // The login page has one spot for laptops and one for phones: the hidden one does no work.
    if (!host || host.clientWidth === 0) return;
    const grains = host.clientHeight < 340 ? GRAINS_SMALL : GRAINS_LARGE;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, powerPreference: "low-power" });
    } catch {
      return; // No WebGL: the panel simply shows without the tooth.
    }
    const pixelRatio = Math.min(window.devicePixelRatio, 2);
    renderer.setPixelRatio(pixelRatio);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
    camera.position.set(0, -0.1, 7.6);

    const home = scatterOnSurface(buildSurface(toothDistance, [-1.4, -1.6, -0.9], [1.4, 1.6, 0.9], 0.07), grains, Math.random);
    const away = new Float32Array(grains * 3);
    const seeds = new Float32Array(grains);
    for (let i = 0; i < grains; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 1.2 + Math.random() * 1.9;
      away[i * 3] = Math.cos(angle) * radius;
      away[i * 3 + 1] = home[i * 3 + 1] * 1.15 + (Math.random() - 0.5) * 1.6;
      away[i * 3 + 2] = Math.sin(angle) * radius * 0.8;
      seeds[i] = Math.random();
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(home, 3));
    geometry.setAttribute("away", new THREE.BufferAttribute(away, 3));
    geometry.setAttribute("seed", new THREE.BufferAttribute(seeds, 1));
    const material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      uniforms: { time: { value: 0 }, spread: { value: 1 }, pixelRatio: { value: pixelRatio } },
    });
    const dust = new THREE.Points(geometry, material);
    dust.frustumCulled = false; // The shader moves grains beyond the bounds three.js would measure.
    scene.add(dust);

    const pointer = { x: 0, y: 0 };
    const onPointer = (event: PointerEvent) => {
      pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
      pointer.y = (event.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", onPointer, { passive: true });

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const startedAt = performance.now();
    const frame = () => {
      const t = reducedMotion ? DUST_LOOP / 2 : (performance.now() - startedAt) / 1000;
      material.uniforms.time.value = t;
      material.uniforms.spread.value = dustSpread(t);
      if (!reducedMotion) {
        dust.rotation.y += (pointer.x * 0.4 + Math.sin(t * 0.4) * 0.55 - dust.rotation.y) * 0.05;
        dust.rotation.x += (pointer.y * 0.2 + 0.06 - dust.rotation.x) * 0.05;
      }
      renderer.render(scene, camera);
    };

    const resize = () => {
      const { width, height } = host.getBoundingClientRect();
      if (width === 0 || height === 0) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      // Finer grains on a smaller scene, so the tooth stays dust instead of a solid blob.
      material.uniforms.pixelRatio.value = pixelRatio * Math.min(1, Math.max(0.6, height / 544));
      if (reducedMotion) frame();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();

    if (!reducedMotion) renderer.setAnimationLoop(frame);
    const onVisibility = () => {
      if (!reducedMotion) renderer.setAnimationLoop(document.hidden ? null : frame);
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      renderer.setAnimationLoop(null);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pointermove", onPointer);
      observer.disconnect();
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return <div ref={hostRef} aria-hidden="true" className={className} />;
}
