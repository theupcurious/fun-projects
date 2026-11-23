# Prototype Instructions

Run the local server yourself and open the preview in the in-app browser. Do not give the user server-start instructions when you can run it.

Before making substantial visual changes, use the Product Design plugin's `get-context` skill when the visual source is unclear or no longer matches the current goal. When the user gives durable prototype-specific design feedback, preferences, or decisions, record them in `AGENTS.md`.

When implementing from a selected generated mock, treat that image as the source of truth for layout, component anatomy, density, spacing, color, typography, visible content, and hierarchy.

## Design decisions

- In WebGL mode the Earth is a real rotatable 3D globe textured with NASA Blue/Black Marble maps (`public/assets/earth-day.jpg`, `earth-night.jpg`, `earth-clouds.png`, `earth-topology.png`) — no raster backdrop behind it. The day/night terminator comes from the scene sun light; city lights are the emissive night map. Sphere UVs align with `latLonAltitudeToVector`, so satellites sit over their true ground positions. The photoreal backdrop image (`orbit-garden-space-backdrop.png`) is used ONLY by the 2D canvas fallback.
- ISS marker anatomy per mock: white corner-bracket reticle on the marker, callout card offset up-right with a gold leader line, rows as muted label + white value (ALT / VEL).
- Control dock per mock: rounded container with a top notch handle (≡), thin dividers between buttons, active button is a rounded teal-outlined glowing tile (Live at 1x, FF/Rewind when engaged).
- Brand mark is the bare teal orbit glyph (no boxed circle). Compass in the mission panel shows the real heading with a rotating arrow.
- Rendering is an HDR pipeline: EffectComposer → RenderPass → UnrealBloomPass (0.5 / 0.65 / 0.6) → OutputPass (ACES + sRGB happen only in the final pass). All emissives (sun, city lights, beacons, trail, atmosphere) bloom softly; don't add glow sprites to fake this.
- Sky is a Milky Way panorama (`public/assets/stars-milky-way.jpg`, Solar System Scope, CC BY 4.0, downscaled to 4k) on an inside-out sphere with `fog: false`, oriented via quaternion so the galactic core band crosses the visible upper-right sky; procedural point stars stay on top for parallax. Keep the galaxy subtle — it must not compete with the HUD.
- The terminator has a warm sunset band injected into the globe material via `onBeforeCompile` (object-space normal · sun direction, band half-width ≈ 0.085 in dot space). The sun uniform shares the `sunVector` instance updated by the sim clock.
- The Moon (`public/assets/moon.jpg`, Solar System Scope CC BY 4.0) sits at its real earth-fixed direction from `moonPosition()` (truncated lunar ephemeris in `orbit-data.js`) and is lit by the scene sun, so its phase is real — near a new moon it is intentionally almost invisible. Distance is compressed to 15 scene units and the disk slightly oversized.
- Lens flare (three.js `Lensflare`) rides a sun anchor with canvas-generated soft-ring ghost textures; keep ghost alphas low (≤ ~0.14 peak) and sizes small so ghosts read as optics, not UI blobs.
- The ISS is a hand-built high-def model (`buildIssModel`): ribbed pressurized module stack + gold-foil module + node sphere + cross module + cupola + docking cone, a segmented integrated truss with SARJ joints and masts, white radiators, and 8 photovoltaic blankets textured with a canvas cell-grid (`makeSolarPanelTexture`). Keep the invisible `SphereGeometry(0.16)` hit proxy and the gold halo sprite that live in `issGroup` (added outside `buildIssModel`).
- Aurora ovals are scrolling-curtain `ShaderMaterial` bands on partial spheres near each pole, gated to the night side via object-space normal · sunVector and to the "Night side" layer toggle. Additive SrcAlpha blending multiplies rgb by alpha once, so output full-bright colour with the falloff in the alpha channel (NOT premultiplied into rgb, or it double-darkens to invisible).
- Cloud shadow is a dark cloud-map sphere just above the surface, rotated a few degrees behind the cloud layer. It MUST use normal blending, not MultiplyBlending — the cloud PNG has black RGB where alpha is 0, and multiply ignores alpha, which blackens the whole globe.
- Shooting stars: a single reusable additive 2-point line that fires every ~14–34s. Spawn positions are unprojected from NDC (upper sky) so they are guaranteed on-camera — do NOT place them at large world Y, which lands above the ~36° view frustum and is never seen.
- Cinematic idle camera: after `IDLE_DELAY` (15s) with no canvas pointer/wheel input, the camera eases into a slow sway around the home framing (amplitude ridden by `idleWeight`); any canvas interaction resets `lastInteractionAt`. Chase cam takes priority.
- HUD glass: panels are translucent (`rgba(...,0.66)`) with `backdrop-filter: blur() saturate()` so the globe glows through; `.spaceGlow` carries a radial vignette + a faint SVG-noise grain overlay; the countdown value is a keyed `.tickValue` span that rolls on each change (respects `prefers-reduced-motion`).
- Bundled CC BY 4.0 textures from Solar System Scope: `stars-milky-way.jpg` (sky) and `moon.jpg`.
