# Phase 20 — Art foundation + Blender pipeline

Base: Phase19-C-H (231/231 SHA256 before edits). Scope: visual foundation, not a completed bespoke 3D art production.

- New self-contained SVG hero, porcelain sprite and six stylized finger sprites; no remote requests or third-party assets. Runtime loads these with Image; if unavailable, retains the old Canvas drawing. New art is cosmetic, board resolution and coordinates are unchanged; arrows and words are still drawn from authoritative state. The live hand illustration is a stylized approximation, not anatomically precise.
- Dark ritual CSS theme across home/lobby, play, secret dialogs and vote/result; mobile safe areas and landscape layout. No authority, shared protocol, physics, signaling or cloudflare modifications. Main footer: PHASE 20 · ART FOUNDATION.
- Blender integration: optional local background renderer (`assets/blender/render_phase20.py`), PowerShell wrapper `scripts/render-phase20-blender.ps1`. Generates 8 PNG files under public/art/blender, an editable hero .blend under assets/blender, and switches `art-paths.ts` only after all files are generated. Blender does not have to run during gameplay. No MCP required. Blender is not installed in the packaging environment; Blender API calls and rendered output have not been executed or visually verified. Python syntax can be checked independently, but that is not a Blender test. Hand meshes are stylized geometry proxies; the hero scene has an illustrative blank grid, not actual live word layout.

## Optional Windows renderer

From the project root (after ZIP verification):

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/render-phase20-blender.ps1
```

If not auto-detected, add `-BlenderExe 'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe'` with your actual path. This is a CPU Cycles offline render, not a GPU/live connection. The default vector assets work without it. Inspect each rendered PNG before use. To switch back, restore `apps/web/src/art-paths.ts` from this package. Running the renderer intentionally changes the manifest-covered art-paths.ts and adds PNGs; archive hash verification is intended BEFORE rendering. Keep this archive manifest as a record of the distributed base, not the local customized art output.

## Validation limits

No full browser/device screenshot inspection, Vite build, Vitest, Blender render or real multiplayer visual test available in this packaging environment. Run local gated tests prior to deployment. Existing GUI tests use DOM/canvas stubs; those cannot prove final rendering quality. See test results in delivery message.
