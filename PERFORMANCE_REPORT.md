# CoverTrace AI — Performance Report

## 1. Production Bundle Sizes (`npm run build`, Next.js 15.5.31)
- Shared First Load JS: `103 kB`
- `/` (with lazy-loaded `CoverTraceHeroCanvas`): `5.58 kB` route / `189 kB` First Load JS
- `/how-it-works`: `1.97 kB` route / `186 kB` First Load JS
- `/demo`: `6.88 kB` route / `177 kB` First Load JS
- `/guest`: `5.25 kB` route / `175 kB` First Load JS
- `/workspace/[caseId]/audit`: `5.33 kB` route / `191 kB` First Load JS

## 2. WebGL & Runtime Optimizations
- 3D canvases (`CoverTraceHeroCanvas`, `SecurityShield3D`, `VoiceOrbCanvas`) are lazy-loaded via `next/dynamic(..., { ssr: false })` so SSR remains fast and lightweight.
- `WebGLRenderer` caps `devicePixelRatio` at `1.5`, pauses `requestAnimationFrame` when offscreen (`IntersectionObserver`) or when the browser tab is hidden (`visibilitychange`), respects `prefers-reduced-motion`, and disposes all geometries, materials, and renderer contexts on unmount.
- Local GPU verified via `nvidia-smi`: `NVIDIA GeForce RTX 3050 6GB Laptop GPU` (`6144 MiB` total / `5614 MiB` free VRAM).
