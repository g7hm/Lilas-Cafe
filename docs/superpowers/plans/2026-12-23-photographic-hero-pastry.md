# Photographic Hero Pâtisserie Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make every pastry in the LILAS hero a real, sharp photograph instead of a 3D model, keeping the petals, wordmark, floating motion and scroll/pointer parallax.

**Architecture:** Real pastries are cut out of free Pexels photographs (BiRefNet background removal, done offline) and shipped as WebP with alpha in `public/images/pastry/`. In the existing Three.js scene each one is a camera-facing card (`MeshBasicMaterial`, `toneMapped: false`, mipmapped, anisotropic) placed where the 3D pieces were, so depth, occlusion by the 3D letters, floating, entrance and parallax all keep working. The depth-of-field pass is removed, because its blur and re-tone-mapping were the source of the softness.

**Tech Stack:** Three.js 0.188, GSAP 3, Vite, sharp (export), rembg/BiRefNet (offline cut-outs).

**Spec:** the user's brief of 2026-12-23 ("Final Visual Quality Upgrade"): photoreal, sharp, keep the petals and parallax.

## Global Constraints

- Keep: rose petals and their page drift, the 3D wordmark, pointer and scroll parallax, the entrance, reduced-motion behaviour.
- Pastries must render at or above 1:1 texel to device pixel on desktop (DPR ≤ 2) and mobile.
- No new runtime dependencies.

## Review Focus

- Photos load after the first frame: cards stay invisible and cast no shadow until their texture arrives.
- Pointer parallax tilts the scene: cards must stay facing the camera (billboarded every frame).
- The L-counter fits still hold a piece clear of the letters (pistachio macaron, raspberry).
- `file://` builds: images are plain relative URLs, so they still load.
- Disposal: textures, depth materials and shared geometry are released on unmount.

---

### Task 1: Photo cards replace the 3D pastry

**Files:**
- Modify: `src/lib/pastry/scene.ts` (remove the GLB/scan loaders, plate, macaron/raspberry builders, dust and depth of field; add `photo(name, aspect, height, lift?)` returning a `THREE.Group` holding a billboarded card)
- Modify: `src/lib/pastry/builders.ts` (keep only `buildPetal`)
- Delete: `src/lib/pastry/dof.ts`, the unused models/textures and their Blender scripts
- Create: `public/images/pastry/{tart,stack,pistachio,berry-a,berry-b,berry-c}.webp`
- Modify: `CREDITS.md`

- [ ] Step 1: `npx tsc -b` passes.
- [ ] Step 2: Run the site; capture 1440×900 and 390×844 at the top, 0.5 screens and 1.3 screens down; no console errors.
- [ ] Step 3: Inspect the shots for sharpness, edges, placement and overlap with the type; iterate.
- [ ] Step 4: `npm run build` succeeds; commit.
