# Prototype Instructions

Run the local server yourself and open the preview in the in-app browser. Do not give the user server-start instructions when you can run it.

Before making substantial visual changes, use the Product Design plugin's `get-context` skill when the visual source is unclear or no longer matches the current goal. When the user gives durable prototype-specific design feedback, preferences, or decisions, record them in `AGENTS.md`.

When implementing from a selected generated mock, treat that image as the source of truth for layout, component anatomy, density, spacing, color, typography, visible content, and hierarchy.

## Design decisions

- In WebGL mode the Earth is a real rotatable 3D globe textured with NASA Blue/Black Marble maps (`public/assets/earth-day.jpg`, `earth-night.jpg`, `earth-clouds.png`, `earth-topology.png`) — no raster backdrop behind it. The day/night terminator comes from the scene sun light; city lights are the emissive night map. Sphere UVs align with `latLonAltitudeToVector`, so satellites sit over their true ground positions. The photoreal backdrop image (`orbit-garden-space-backdrop.png`) is used ONLY by the 2D canvas fallback.
- ISS marker anatomy per mock: white corner-bracket reticle on the marker, callout card offset up-right with a gold leader line, rows as muted label + white value (ALT / VEL).
- Control dock per mock: rounded container with a top notch handle (≡), thin dividers between buttons, active button is a rounded teal-outlined glowing tile (Live at 1x, FF/Rewind when engaged).
- Brand mark is the bare teal orbit glyph (no boxed circle). Compass in the mission panel shows the real heading with a rotating arrow.
