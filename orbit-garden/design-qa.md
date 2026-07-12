# Design QA

source visual truth path: `/var/folders/sj/rcyh54pd1qd54wnc71dn0clr0000gn/T/codex-clipboard-983ab9eb-c22e-46a8-99ac-bda9909b8889.png`

implementation screenshot path: `/tmp/orbit-garden-single-earth.png`

viewport: `1512 x 1042`

state: desktop first screen, Explore selected, challenge active, ISS satellite marker and callout visible, WebGL unavailable in test browser so the photoreal Earth backdrop is the movable scene and the canvas renders overlays only.

full-view comparison evidence: `/tmp/orbit-garden-single-earth.png`

focused region comparison evidence:
- UI chrome and mission panel checked against `/tmp/orbit-garden-single-earth.png`.
- ISS callout, visible ISS satellite marker, and scene composition checked against `/tmp/orbit-garden-single-earth.png`.
- Mobile layout checked against `/tmp/orbit-garden-single-earth-mobile.png`.
- Drag behavior checked with before/after captures at `/tmp/orbit-garden-move-bg-before.png` and `/tmp/orbit-garden-move-bg-after.png`.

## Findings

- No blocking P0/P1/P2 findings remain for this iteration.

## Fidelity Surfaces

- Fonts and typography: The app uses the existing compact sci-fi sans treatment with all-caps labels, heavy numeric metrics, and zero negative letter spacing. Copy fits desktop and mobile containers.
- Spacing and layout rhythm: Brand bar, left mission panel, ISS callout, source chip, and bottom dock now follow the reference hierarchy and viewport spacing. Mobile stacks the panel and dock without overlapping controls.
- Colors and visual tokens: Teal/gold/red challenge palette now matches the reference more closely, including the orange timer and darker glass panels.
- Image quality and asset fidelity: A generated photoreal Earth/orbit backdrop at `public/assets/orbit-garden-space-backdrop.png` is now the only Earth in fallback mode. The canvas no longer paints a second fake Earth on top; it only renders live Starlink dots, orbit trail, ISS satellite marker, and reticle overlays.
- Copy and content: First screen now reads as `Challenge active`, keeps the `00:48` opening timer in Explore, and starts the countdown when Challenge is selected.

## Patches Made

- Added a photoreal raster scene backdrop to match the proposed visual direction.
- Added drag/pan support for the WebGL scene and fallback canvas, with the photoreal Earth backdrop visibly moving in fallback mode.
- Improved ISS callout, reticle, and orbit trail treatment.
- Added a visible ISS satellite marker in fallback mode so the label is not the only ISS signal.
- Removed the redundant semi-transparent fallback Earth overlay.
- Fixed fallback canvas zero-size gradient error.
- Reworked the timer so the first screen displays `00:48` and the actual countdown starts from the Challenge flow.

## Verification

- `npm run build`: passed.
- Browser desktop capture: passed.
- Browser mobile capture: passed.
- Pointer drag test: passed.
- Fresh browser errors: none.

final result: passed
