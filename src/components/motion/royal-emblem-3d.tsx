"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

/**
 * Dentra's 3D emblem, drawn in code with three.js: a faceted gold jewel in a
 * wire cage, two slowly orbiting gold rings and a cloud of gold dust, all
 * leaning gently toward the pointer. Decorative only (aria-hidden).
 *
 * Kept light: one draw loop, paused while the tab is hidden, a single still
 * frame when the OS asks for reduced motion, everything disposed on unmount.
 */
export function RoyalEmblem3D({ className }: { className?: string }) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
    } catch {
      return; // No WebGL: the panel simply shows without the emblem.
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(renderer.domElement);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = environment;

    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
    camera.position.set(0, 0, 10.5);

    const gold = new THREE.Color("#c99a3e");
    const disposables: { dispose(): void }[] = [pmrem, environment];
    const track = <T extends { dispose(): void }>(item: T) => {
      disposables.push(item);
      return item;
    };

    const emblem = new THREE.Group();
    scene.add(emblem);

    // The jewel: flat-shaded facets catch the light like a cut stone.
    const jewel = new THREE.Mesh(
      track(new THREE.DodecahedronGeometry(1.05, 0)),
      track(new THREE.MeshStandardMaterial({ color: gold, metalness: 1, roughness: 0.28, flatShading: true })),
    );
    emblem.add(jewel);

    // An emerald heart inside, seen through the facets' edges.
    const heart = new THREE.Mesh(
      track(new THREE.OctahedronGeometry(0.5, 0)),
      track(
        new THREE.MeshPhysicalMaterial({
          color: new THREE.Color("#1f7a5c"),
          metalness: 0.1,
          roughness: 0.05,
          transmission: 0.6,
          thickness: 0.6,
          emissive: new THREE.Color("#0b4d3b"),
          emissiveIntensity: 0.6,
          flatShading: true,
        }),
      ),
    );
    heart.scale.setScalar(0.9);
    emblem.add(heart);

    const cage = new THREE.LineSegments(
      track(new THREE.EdgesGeometry(track(new THREE.IcosahedronGeometry(1.55, 0)))),
      track(new THREE.LineBasicMaterial({ color: gold, transparent: true, opacity: 0.35 })),
    );
    emblem.add(cage);

    const ringMaterial = track(new THREE.MeshStandardMaterial({ color: gold, metalness: 1, roughness: 0.3 }));
    const ringA = new THREE.Mesh(track(new THREE.TorusGeometry(2.05, 0.02, 16, 220)), ringMaterial);
    ringA.rotation.set(Math.PI / 2.6, 0.2, 0);
    const ringB = new THREE.Mesh(track(new THREE.TorusGeometry(2.45, 0.012, 16, 240)), ringMaterial);
    ringB.rotation.set(-Math.PI / 3.2, -0.5, 0.3);
    emblem.add(ringA, ringB);

    // Gold dust: a loose shell of points around the emblem.
    const dustCount = 700;
    const positions = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      const r = 2.6 + Math.random() * 2.8;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta) * 0.7;
      positions[i * 3 + 2] = r * Math.cos(phi);
    }
    const dustGeometry = track(new THREE.BufferGeometry());
    dustGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const dust = new THREE.Points(
      dustGeometry,
      track(
        new THREE.PointsMaterial({
          color: new THREE.Color("#e9cf8a"),
          size: 0.03,
          transparent: true,
          opacity: 0.75,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      ),
    );
    scene.add(dust);

    const key = new THREE.DirectionalLight(new THREE.Color("#fff3d6"), 2.2);
    key.position.set(3, 4, 5);
    const rim = new THREE.DirectionalLight(new THREE.Color("#5fd3a6"), 1.2);
    rim.position.set(-4, -2, -3);
    scene.add(key, rim, new THREE.AmbientLight(0xffffff, 0.15));

    const resize = () => {
      const { width, height } = host.getBoundingClientRect();
      if (width === 0 || height === 0) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();

    const pointer = { x: 0, y: 0 };
    const onPointer = (event: PointerEvent) => {
      pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
      pointer.y = (event.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", onPointer, { passive: true });

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const clock = new THREE.Clock();
    const frame = () => {
      const t = clock.getElapsedTime();
      jewel.rotation.y = t * 0.35;
      jewel.rotation.x = Math.sin(t * 0.4) * 0.25;
      heart.rotation.y = -t * 0.6;
      cage.rotation.y = -t * 0.12;
      cage.rotation.z = t * 0.05;
      ringA.rotation.z = t * 0.18;
      ringB.rotation.z = -t * 0.12;
      dust.rotation.y = t * 0.03;
      emblem.position.y = Math.sin(t * 0.8) * 0.08;
      emblem.rotation.y += (pointer.x * 0.35 - emblem.rotation.y) * 0.04;
      emblem.rotation.x += (pointer.y * 0.25 - emblem.rotation.x) * 0.04;
      renderer.render(scene, camera);
    };

    if (reducedMotion) {
      frame();
    } else {
      renderer.setAnimationLoop(frame);
    }
    const onVisibility = () => {
      if (reducedMotion) return;
      renderer.setAnimationLoop(document.hidden ? null : frame);
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      renderer.setAnimationLoop(null);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pointermove", onPointer);
      observer.disconnect();
      for (const item of disposables) item.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return <div ref={hostRef} aria-hidden="true" className={className} />;
}
