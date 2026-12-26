"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";

interface CoverTraceHeroCanvasProps {
  pointerOffset?: { x: number; y: number };
  className?: string;
}

/**
 * Interactive Three.js WebGL 3D composition for the CoverTrace Hero.
 * Features:
 * - Procedural PBR paper sheets (Policy, Invoice, Settlement) with bevel-like depth
 * - Frosted teal glass shield prism & central CoverTrace emblem ring
 * - Studio key / fill / rim lighting
 * - DevicePixelRatio capped at 1.5 for smooth performance
 * - Pauses automatically when offscreen, tab hidden, or prefers-reduced-motion
 * - Full geometry/material/renderer disposal on unmount + graceful WebGL fallback
 */
export function CoverTraceHeroCanvas({
  pointerOffset = { x: 0, y: 0 },
  className = "",
}: CoverTraceHeroCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pointerRef = useRef(pointerOffset);
  const [webglReady, setWebglReady] = useState(true);

  useEffect(() => {
    pointerRef.current = pointerOffset;
  }, [pointerOffset]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglReady(false);
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    renderer.setPixelRatio(dpr);
    renderer.setSize(container.clientWidth || 480, container.clientHeight || 420);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      38,
      (container.clientWidth || 480) / (container.clientHeight || 420),
      0.1,
      50
    );
    camera.position.set(0, 0.25, 6.2);

    // Studio Lighting (Key, Fill, Rim)
    const ambient = new THREE.AmbientLight(0xf5f8f8, 1.25);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.8);
    keyLight.position.set(4, 6, 5);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xeaf5f2, 1.1);
    fillLight.position.set(-5, 2, 4);
    scene.add(fillLight);

    const rimLight = new THREE.PointLight(0x087f75, 2.4, 15);
    rimLight.position.set(0, -1.5, 3.2);
    scene.add(rimLight);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // Shared PBR Materials
    const paperMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.42,
      metalness: 0.02,
      clearcoat: 0.15,
      clearcoatRoughness: 0.4,
    });

    const mintGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x087f75,
      roughness: 0.18,
      metalness: 0.08,
      transmission: 0.55,
      thickness: 0.4,
      transparent: true,
      opacity: 0.86,
      clearcoat: 0.8,
    });

    const navyMat = new THREE.MeshPhysicalMaterial({
      color: 0x142c3d,
      roughness: 0.28,
      metalness: 0.35,
      clearcoat: 0.5,
    });

    const metallicRingMat = new THREE.MeshStandardMaterial({
      color: 0x0ea59a,
      roughness: 0.22,
      metalness: 0.72,
    });

    const amberAccentMat = new THREE.MeshStandardMaterial({
      color: 0xd9822b,
      roughness: 0.35,
      metalness: 0.2,
    });

    // Helper for rounded-feel layered document slab
    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [
      paperMat,
      mintGlassMat,
      navyMat,
      metallicRingMat,
      amberAccentMat,
    ];

    const docGeo = new THREE.BoxGeometry(1.75, 2.25, 0.06);
    const barGeo = new THREE.BoxGeometry(1.15, 0.08, 0.02);
    const badgeGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.04, 24);
    geometries.push(docGeo, barGeo, badgeGeo);

    // 1. Back Policy Sheet
    const policyGroup = new THREE.Group();
    const policyMesh = new THREE.Mesh(docGeo, paperMat);
    policyGroup.add(policyMesh);
    const policyBar = new THREE.Mesh(barGeo, mintGlassMat);
    policyBar.position.set(-0.12, 0.75, 0.04);
    policyGroup.add(policyBar);
    policyGroup.position.set(-1.05, 0.35, -0.75);
    policyGroup.rotation.set(0.08, 0.22, 0.12);
    rootGroup.add(policyGroup);

    // 2. Right Hospital Invoice Sheet
    const invoiceGroup = new THREE.Group();
    const invoiceMesh = new THREE.Mesh(docGeo, paperMat);
    invoiceGroup.add(invoiceMesh);
    const invoiceAccent = new THREE.Mesh(barGeo, amberAccentMat);
    invoiceAccent.position.set(0, 0.72, 0.04);
    invoiceGroup.add(invoiceAccent);
    invoiceGroup.position.set(1.08, -0.1, -0.25);
    invoiceGroup.rotation.set(-0.06, -0.25, -0.09);
    rootGroup.add(invoiceGroup);

    // 3. Central CoverTrace Glass Emblem & Orbital Rings
    const coreGroup = new THREE.Group();
    const emblemGeo = new THREE.OctahedronGeometry(0.42, 1);
    const ringGeo1 = new THREE.TorusGeometry(0.76, 0.022, 16, 64);
    const ringGeo2 = new THREE.TorusGeometry(1.05, 0.015, 16, 72);
    geometries.push(emblemGeo, ringGeo1, ringGeo2);

    const emblemMesh = new THREE.Mesh(emblemGeo, mintGlassMat);
    const ring1 = new THREE.Mesh(ringGeo1, metallicRingMat);
    ring1.rotation.set(Math.PI / 3, 0.3, 0);
    const ring2 = new THREE.Mesh(ringGeo2, navyMat);
    ring2.rotation.set(-Math.PI / 4, -0.4, 0.2);

    coreGroup.add(emblemMesh, ring1, ring2);
    coreGroup.position.set(0, 0.15, 0.45);
    rootGroup.add(coreGroup);

    // 4. Orbital Evidence Nodes (3 small spheres representing EN / HI / MR)
    const nodeGeo = new THREE.SphereGeometry(0.09, 20, 20);
    geometries.push(nodeGeo);
    const nodePositions: [number, number, number][] = [
      [-1.35, -0.75, 0.65],
      [1.3, 0.9, 0.55],
      [0.1, -1.25, 0.7],
    ];
    const orbitalNodes = nodePositions.map((pos, idx) => {
      const m = new THREE.Mesh(nodeGeo, idx === 0 ? amberAccentMat : metallicRingMat);
      m.position.set(...pos);
      rootGroup.add(m);
      return m;
    });

    // Resize Observer
    const handleResize = () => {
      if (!container || !renderer) return;
      const w = container.clientWidth || 480;
      const h = container.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    // Pause when offscreen or tab hidden
    let isVisible = true;
    const io = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 }
    );
    io.observe(container);

    const handleVisibility = () => {
      if (document.hidden) isVisible = false;
      else isVisible = true;
    };
    document.addEventListener("visibilitychange", handleVisibility);

    let rafId = 0;
    const startTime = performance.now();

    const renderFrame = (now: number) => {
      rafId = requestAnimationFrame(renderFrame);
      if (!isVisible || !renderer) return;

      const t = (now - startTime) * 0.001;
      const px = pointerRef.current.x;
      const py = pointerRef.current.y;

      // Smoothly interpolate root group toward mouse parallax
      const targetRotY = px * 0.28 + (reducedMotion ? 0 : Math.sin(t * 0.45) * 0.08);
      const targetRotX = -py * 0.2 + (reducedMotion ? 0 : Math.cos(t * 0.35) * 0.04);
      rootGroup.rotation.y += (targetRotY - rootGroup.rotation.y) * 0.06;
      rootGroup.rotation.x += (targetRotX - rootGroup.rotation.x) * 0.06;

      if (!reducedMotion) {
        policyGroup.position.y = 0.35 + Math.sin(t * 0.9) * 0.07;
        invoiceGroup.position.y = -0.1 + Math.cos(t * 0.8) * 0.08;
        emblemMesh.rotation.y = t * 0.45;
        emblemMesh.rotation.x = Math.sin(t * 0.3) * 0.2;
        ring1.rotation.z = t * 0.28;
        ring2.rotation.z = -t * 0.2;

        orbitalNodes.forEach((node, i) => {
          node.position.y = nodePositions[i][1] + Math.sin(t * 1.1 + i * 2) * 0.09;
        });
      }

      renderer.render(scene, camera);
    };

    if (reducedMotion) {
      renderer.render(scene, camera);
    } else {
      rafId = requestAnimationFrame(renderFrame);
    }

    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener("visibilitychange", handleVisibility);
      io.disconnect();
      resizeObserver.disconnect();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      if (renderer) {
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      }
    };
  }, []);

  if (!webglReady) {
    return null;
  }

  return (
    <div
      ref={containerRef}
      className={`pointer-events-none absolute inset-0 h-full w-full opacity-85 ${className}`}
      aria-hidden="true"
    />
  );
}
