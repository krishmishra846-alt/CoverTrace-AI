# CoverTrace AI — Visual & 3D Implementation Report

## 1. Hardware & 3D Engine Notes
- **Local GPU:** `NVIDIA GeForce RTX 3050 6GB Laptop GPU` (Driver `617.42`, `6144 MiB` total / `5614 MiB` free VRAM).
- **Blender Status:** `blender` CLI is not installed on this system (`winget` lists `BlenderFoundation.Blender 5.3.1` as available). Rather than installing external binaries, all 3D scenes were implemented natively using **Three.js WebGL** (`three` + `@types/three`) with procedural PBR materials (`MeshPhysicalMaterial` / `MeshStandardMaterial`) and studio key/fill/rim lighting.

## 2. Implemented 3D & Dimensional Components
1. **`CoverTraceHeroCanvas.tsx`** (`frontend/src/components/3d/CoverTraceHeroCanvas.tsx`):
   - Layered 3D Policy & Hospital Invoice slabs, frosted-teal CoverTrace octahedron emblem, dual orbital rings, and 3 language nodes.
   - Mouse-parallax camera interpolation, `dpr <= 1.5`, `IntersectionObserver` + `document.hidden` pause, `prefers-reduced-motion` static frame mode, WebGL fallback, and full `.dispose()` cleanup.
2. **`SecurityShield3D.tsx`** (`frontend/src/components/3d/SecurityShield3D.tsx`):
   - Embedded across `/auth/login`, `/auth/sign-up`, `/auth/verify-email`, `/auth/setup-mfa`, and `/auth/mfa-challenge` (keeping TOTP QR code static and crisp).
3. **`VoiceOrbCanvas.tsx`** (`frontend/src/components/3d/VoiceOrbCanvas.tsx`):
   - Embedded in `TalkToCoverTrace.tsx`; color and rotation/pulse respond to `idle`, `listening`, `processing`, `speaking`, and `error`.
4. **`AgentGraph.tsx`** (`frontend/src/components/AgentGraph.tsx`):
   - 9-node bounded supervisor graph with animated SVG signal rail driven strictly by real backend `ToolEvent` states.
5. **Level-3 Tactile CSS Buttons** (`frontend/src/app/globals.css`):
   - `.ct-btn-primary`, `.ct-btn-secondary`, `.ct-btn-destructive`, `.ct-btn-icon`, `.ct-btn-pill` with hover lift, active press depth, and focus outlines.
