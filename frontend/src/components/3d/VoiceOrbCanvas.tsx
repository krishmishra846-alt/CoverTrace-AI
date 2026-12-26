"use client";

import React, { useEffect, useRef } from "react";
import * as THREE from "three";

export type VoiceOrbState = "idle" | "listening" | "processing" | "speaking" | "error";

interface VoiceOrbCanvasProps {
  state: VoiceOrbState;
  size?: number;
}

/**
 * Interactive 3D translucent teal Voice Orb for Talk to CoverTrace.
 * Reacts smoothly to idle, listening, processing, speaking, and error states.
 */
export function VoiceOrbCanvas({ state, size = 40 }: VoiceOrbCanvasProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef<VoiceOrbState>(state);
  const [fallback, setFallback] = React.useState(false);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setFallback(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(size, size);
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 20);
    camera.position.set(0, 0, 3.6);

    scene.add(new THREE.AmbientLight(0xffffff, 1.4));
    const light = new THREE.DirectionalLight(0xffffff, 1.6);
    light.position.set(2, 3, 4);
    scene.add(light);

    const sphereGeo = new THREE.IcosahedronGeometry(0.82, 2);
    const ringGeo = new THREE.TorusGeometry(1.12, 0.04, 12, 40);

    const sphereMat = new THREE.MeshPhysicalMaterial({
      color: 0x087f75,
      roughness: 0.16,
      metalness: 0.1,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.92,
    });

    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x142c3d,
      roughness: 0.25,
      metalness: 0.6,
    });

    const sphere = new THREE.Mesh(sphereGeo, sphereMat);
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 3;
    scene.add(sphere, ring);

    let rafId = 0;
    const start = performance.now();

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      if (!renderer || document.hidden) return;
      const t = (now - start) * 0.001;
      const st = stateRef.current;

      if (st === "error") {
        sphereMat.color.setHex(0xa62b1f);
        ringMat.color.setHex(0xa62b1f);
      } else if (st === "listening") {
        sphereMat.color.setHex(0xd9822b);
        ringMat.color.setHex(0x087f75);
      } else {
        sphereMat.color.setHex(0x087f75);
        ringMat.color.setHex(0x142c3d);
      }

      const speed =
        st === "processing" ? 2.8 : st === "speaking" ? 1.8 : st === "listening" ? 1.4 : 0.45;
      const pulse =
        st === "speaking"
          ? 1 + Math.sin(t * 7) * 0.1
          : st === "listening"
          ? 1 + Math.sin(t * 4) * 0.12
          : 1 + Math.sin(t * 1.5) * 0.03;

      sphere.scale.setScalar(pulse);
      sphere.rotation.y = t * speed;
      ring.rotation.z = -t * speed * 0.7;
      ring.rotation.x = Math.PI / 3 + Math.sin(t * 0.9) * 0.25;

      renderer.render(scene, camera);
    };

    if (reducedMotion) {
      renderer.render(scene, camera);
    } else {
      rafId = requestAnimationFrame(animate);
    }

    return () => {
      cancelAnimationFrame(rafId);
      sphereGeo.dispose();
      ringGeo.dispose();
      sphereMat.dispose();
      ringMat.dispose();
      if (renderer) {
        renderer.dispose();
        if (renderer.domElement.parentNode === host) {
          host.removeChild(renderer.domElement);
        }
      }
    };
  }, [size]);

  if (fallback) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`flex items-center justify-center rounded-full shadow-inner ${
          state === "error"
            ? "bg-[#A62B1F]"
            : state === "listening"
            ? "bg-[#9A5B00]"
            : "bg-gradient-to-br from-[#087E78] to-[#17343B]"
        }`}
      >
        <span className="h-3 w-3 rounded-full bg-white/90" />
      </div>
    );
  }

  return (
    <div
      ref={hostRef}
      style={{ width: size, height: size }}
      className="shrink-0"
      aria-hidden="true"
    />
  );
}
