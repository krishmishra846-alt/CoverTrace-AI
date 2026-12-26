# CoverTrace AI — Localization Audit (EN / HI / MR)

## 1. Automated Dictionary Parity Check
- Command: `node frontend/scripts/check-i18n.mjs`
- Result: **PASSED** — `97` domain keys verified with 100% parity across `en`, `hi`, and `mr`.

## 2. Real Browser Verification (`/`, `/how-it-works`, `HeroScene3D`, `LandingScrollStory`)
- Switched language interactively in headless Chrome between `EN`, `हिन्दी`, and `मराठी`.
- **Landing (`/`) & `/how-it-works`:** Confirmed Devanagari rendering and full translation of hero copy, 3D floating card overlays (`स्रोत पडताळलेला`, `रुग्णालयाचे बिल`, `स्रोत सत्यापित`, `अस्पताल बिल`), `/how-it-works` title (`CoverTrace प्रत्येक कपातीचा तपास कसा करते`), and all 5 `LandingScrollStory` walkthrough cards.
- **No Text Baked Into 3D Textures:** All 3D WebGL meshes remain geometry-only; labels are rendered dynamically in React HTML overlays via `useLanguage()`.
