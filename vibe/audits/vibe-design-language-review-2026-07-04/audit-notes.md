# Vibe Design Language Review

Date: 2026-07-04
Scope: Current `/vibe/` app experience from welcome screen through guided selection, editor customization, prompt preview, and mobile editor states.
Evidence: Screenshots captured from the local app at `http://127.0.0.1:3000`.

## User Goal

Help someone who is vibe coding identify a usable design language, understand why it fits their project, preview it in context, and export instructions that make AI coding tools produce less generic UI.

## Captured Steps

1. `01-welcome-gallery.png` - Welcome gallery.
   General health: visually strong, but it behaves more like a preset picker than a discovery tool.

2. `02-guided-pick-vibe.png` - Guided style selection.
   General health: usable and scannable on desktop, but still asks users to self-diagnose from design labels.

3. `03-guided-light-dark.png` - Light/dark selection.
   General health: clean, but too shallow for a guided flow.

4. `04-editor-default.png` - Main editor.
   General health: solid split-view foundation; preview and export are visible, but the left panel carries too much repeated preset browsing.

5. `05-customize-color.png` - Color customization.
   General health: good token-level controls; missing interpretation and coaching.

6. `06-generated-prompt.png` - Generated prompt panel.
   General health: useful token prompt; too generic to reliably guide agents for a specific product type.

7. `07-mobile-controls.png` - Mobile controls.
   General health: functional, but crowded; header and controls compete for a narrow viewport.

8. `08-mobile-preview.png` - Mobile preview with prompt open.
   General health: weak; prompt overlay covers the preview and makes comparison hard.

## Strengths

- The tool has a clear core loop: pick a mood, inspect a live preview, copy a prompt.
- Preset cards are visually distinct enough to show that choices matter.
- The editor includes the right primitive dimensions: palette, typography, radius, density, shadows, borders, component styles, and theme mode.
- The export formats are practical for vibe coding: Markdown, system prompt, and Cursor rules.
- URL state and share links match how people actually pass design settings around.

## UX Risks

1. The first screen optimizes for choosing a preset, not discovering a language.
   Evidence: `01-welcome-gallery.png`.
   Users are asked to pick from labels like Neon, Editorial, Brutalist, Candy, and Luxury. That works for people who already know the vocabulary, but not for people trying to discover their vocabulary.

2. The guided flow is not really guided yet.
   Evidence: `02-guided-pick-vibe.png`, `03-guided-light-dark.png`.
   It asks for a style and theme mode only. It does not ask what the user is building, who it is for, what tone it should avoid, or whether the app is a dashboard, portfolio, landing page, tool, game, content site, or ecommerce flow.

3. The preview is too generic for the job.
   Evidence: `04-editor-default.png`.
   The preview is a polished landing page for the tool itself. It proves visual styling, but it does not help a user know whether the language will work for the actual thing they are vibe coding.

4. Customization exposes tokens before meaning.
   Evidence: `05-customize-color.png`.
   The color panel has good token names, but it does not explain the effect of changes in plain design language: sharper, warmer, more editorial, more playful, more technical, more premium, more utilitarian, and so on.

5. The generated prompt is useful but underspecified.
   Evidence: `06-generated-prompt.png`.
   It exports tokens and broad aesthetic notes, but it lacks project context, example screen guidance, do/don't rules, hierarchy rules, density guidance by screen type, and explicit anti-default instructions beyond a few font/color notes.

6. Mobile is usable but cramped.
   Evidence: `07-mobile-controls.png`, `08-mobile-preview.png`.
   The header wraps, the Surprise button splits text, and the prompt panel can obscure the preview. This matters because users may run the tool beside a coding session or on a narrow split screen.

## Accessibility Risks

- Several chrome labels use very low-contrast text such as white at low opacity on near-black backgrounds. This is visible in the welcome eyebrow, helper copy, inactive tabs, and metadata text.
- Many controls use small text, especially preset descriptions, hint text, and export format hints. This may become hard to read at zoom or on mobile.
- The preset cards rely heavily on color dots and visual style. They need stronger text descriptions for users who cannot distinguish the swatches.
- The mobile header has crowded controls and wrapped labels, increasing target confusion.
- The prompt overlay changes the visible working area significantly. Keyboard focus behavior and escape/close behavior still need direct testing.
- Screenshot review cannot confirm screen reader names, tab order, or full keyboard support.

## Recommendations

### 1. Reframe the product as a design language interview

Change the main CTA from `Get more styles` to something like `Find my style` or `Build my design language`.

Add a short guided flow:

- What are you building? `SaaS app`, `dashboard`, `portfolio`, `landing page`, `content site`, `commerce`, `creative tool`, `game`.
- What should it feel like? Use paired choices such as `calm / energetic`, `editorial / utilitarian`, `warm / cool`, `sharp / soft`, `premium / approachable`, `dense / airy`, `classic / futuristic`.
- What should it avoid? `AI SaaS default`, `purple gradients`, `glass cards`, `Inter everywhere`, `beige minimalism`, `overly playful`, `corporate blue`.
- Pick a starting direction, then let users refine.

### 2. Add a design-language summary panel

Show a live summary near the editor:

```text
Your design language
Editorial restraint

Pillars:
- Serif-led hierarchy
- Warm neutral surface system
- Low-radius, low-shadow components
- Generous spacing
- One confident accent

Avoid:
- Generic SaaS gradients
- Rounded card-heavy layouts
- Decorative illustration
```

This gives users vocabulary they can reuse outside the tool.

### 3. Make the preview match the selected project type

Keep the landing page preview, but add preview templates for:

- App dashboard
- Product/marketing landing page
- Portfolio/editorial page
- Form-heavy tool
- Content/newsletter page

The same design language should render across at least two templates so users can see whether it survives outside one hero layout.

### 4. Improve the generated prompt from token dump to operating brief

Add sections to the generated prompt:

- Project type and audience
- Design principles
- Visual hierarchy rules
- Component behavior rules
- Layout density rules
- Do/don't examples
- Accessibility guardrails
- Tailwind/CSS variable tokens
- A short "first instruction to paste into Cursor/Claude"

For vibe coding, include negative constraints such as:

```text
Do not use generic blue-purple gradients, oversized white cards, stock SaaS hero layouts, or Inter as the main personality font unless explicitly specified.
```

### 5. Reduce left-panel overload after a style is selected

Once the user chooses a mood, collapse the full preset grid into a compact `Change direction` control. Use the freed space for:

- Live language summary
- Fit score/readability warnings
- Project-type preview selector
- Export checklist

### 6. Make customization controls teach design vocabulary

Instead of only `Primary`, `Secondary`, `Accent`, add microcopy like:

- `Primary: interaction color`
- `Accent: personality signal`
- `Surface: perceived material`
- `Radius: sharp vs friendly`
- `Spacing: dense tool vs editorial space`
- `Shadow: flat, tactile, or dramatic`

Also show a short live interpretation after changes:

```text
This is becoming warmer, quieter, and more editorial.
```

### 7. Fix mobile and narrow-window behavior

- Shorten the header on mobile to `Vibe` plus one menu/action control.
- Make `Surprise me` an icon button or move it under the controls tab.
- Turn prompt preview into a full-screen sheet on mobile rather than a partial overlay.
- Keep the export action sticky, but do not let the prompt panel cover the live preview.

## Suggested Next Design Direction

The strongest product direction is:

```text
Vibe is not a theme picker. It is a 60-second design-language generator for AI-built products.
```

That means the first screen should shift from a gallery of styles to a guided workspace:

- Left: project and taste questions.
- Center/right: live preview.
- Bottom/right: generated language summary and export.
- Presets remain useful, but as starting points and examples, not the core model.

## Evidence Limits

- Screenshots support visual, hierarchy, responsive, and interaction-flow observations.
- I did not run a full keyboard, screen reader, or automated accessibility audit.
- I did not test every preset or every control combination.
- Browser DOM snapshot was unavailable in the in-app browser, so element inspection used screenshots, visible text extraction, and source review.
