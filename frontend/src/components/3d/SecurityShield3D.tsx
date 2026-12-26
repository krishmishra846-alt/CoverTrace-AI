"use client";

import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import { ShieldCheck } from "lucide-react";

interface SecurityShield3DProps {
  size?: number;
  verified?: boolean;
  className?: string;
}

/**
 * Lightweight Three.js 3D Security Shield & Orbital Ring for auth & MFA screens.
 * Falls back cleanly to a crisp SVG shield icon if WebGL is unavailable.
 */
export function SecurityShield3D({
  size = 84,
  verified = true,
  className = "",
}: SecurityShield3DProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [fallback, setFallback] = React.useState(false);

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
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 20);
    camera.position.set(0, 0, 4.2);

    scene.add(new THREE.AmbientLight(0xffffff, 1.3));
    const key = new THREE.DirectionalLight(0xffffff, 1.8);
    key.position.set(2, 3, 4);
    scene.add(key);

    const coreGeo = new THREE.OctahedronGeometry(0.68, 0);
    const ringGeo = new THREE.TorusGeometry(1.08, 0.045, 16, 48);

    const coreMat = new THREE.MeshPhysicalMaterial({
      color: verified ? 0x087f75 : 0x142c3d,
      roughness: 0.2,
      metalness: 0.18,
      clearcoat: 0.9,
      transparent: true,
      opacity: 0.92,
    });
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x0ea59a,
      roughness: 0.25,
      metalness: 0.7,
    });

    const core = new THREE.Mesh(coreGeo, coreMat);
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 3;
    scene.add(core, ring);

    let rafId = 0;
    const start = performance.now();

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      if (!renderer || document.hidden) return;
      const t = (now - start) * 0.001;
      core.rotation.y = t * 0.8;
      ring.rotation.z = -t * 0.55;
      ring.rotation.y = Math.sin(t * 0.6) * 0.35;
      renderer.render(scene, camera);
    };

    if (reducedMotion) {
      renderer.render(scene, camera);
    } else {
      rafId = requestAnimationFrame(animate);
    }

    return () => {
      cancelAnimationFrame(rafId);
      coreGeo.dispose();
      ringGeo.dispose();
      coreMat.dispose();
      ringMat.dispose();
      if (renderer) {
        renderer.dispose();
        if (renderer.domElement.parentNode === host) {
          host.removeChild(renderer.domElement);
        }
      }
    };
  }, [size, verified]);

  if (fallback) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`flex items-center justify-center rounded-2xl bg-[#EAF5F2] text-[#087F75] ${className}`}
      >
        <ShieldCheck className="h-8 w-8" />
      </div>
    );
  }

  return (
    <div
      ref={hostRef}
      style={{ width: size, height: size }}
      className={`relative flex items-center justify-center ${className}`}
      aria-hidden="true"
    />
  );
}
