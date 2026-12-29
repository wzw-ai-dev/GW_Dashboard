# Repair and verification notes

## Changes to uploaded v29
- Updated the browser document title to `Rocket Plume Thermal Analyst Tool` (the uploaded title still stated v25).
- Hardened the top **Generate Full Report** handler with visible error feedback and explicit navigation to the Outputs workspace.
- Corrected a stale note that said cooling intervals were not modelled; v29's implicit solver has configurable cooling convection.
- Retained the original HTML unmodified in `original_v29_uploaded.html`.

## Changes for the GW Dashboard (Simulators page)
- Added a hidden "← Simulators" link in the header `top-actions` box, with a one-line script that shows it only
  when the page is opened under `/simulators/` (the GW Dashboard). Opened directly from disk, the tool is unchanged.
  No equations, materials, coefficients or correlations were touched.
- Checked when served by the dashboard at `/simulators/rocket-plume/`: page loads with no JavaScript errors,
  Calculate, Inputs/Outputs tab switching, the Perspective Setup View and Generate Full Report all work, and
  the Download report HTML button appears. At phone width (375 px) the layout is wider than the screen
  (desktop layout, unchanged from v29).
- Added a visual theme layer so the tool matches the GW Dashboard (dark map-grid background, gold accent,
  Jost headings and numbers, Zilla Slab text). It is one block at the end of `index.html`, between
  `<!-- GW-THEME-START -->` and `<!-- GW-THEME-END -->` (a Google Fonts link plus `<style id="gw-dashboard-theme">`).
  CSS only: no HTML structure, scripts, equations, materials or coefficients changed. Charts, diagrams and the
  on-page report keep a light "paper" background so plots stay readable; the downloaded report keeps its original
  styling. Delete that block to restore the original v29 look. Offline, the fonts fall back to system fonts.
- Checked after the theme: no JavaScript errors; Calculate, tab switching, perspective view, temperature charts,
  damage/opening-edge table, Generate Full Report and the download button all work, and results are unchanged
  (e.g. maximum localized deflector surface temperature 198.92 °C with the default inputs).

## Verification performed
- Parsed all 13 inline JavaScript blocks with Node.js syntax checks.
- Loaded the uploaded HTML in headless Chromium using Playwright `page.set_content`: no JavaScript page errors, initial localized surface temperature and perspective SVG rendered.
- Clicked **Generate Full Report** in the uploaded HTML: generated report content and revealed the download button.
- Repeated checks on the repaired package; see test results in the delivery message.

## Not established
- No independent numerical convergence, benchmark agreement, heat-flux measurement comparison or rocket-specific validation.
- Browser tests cover representative workflows, not every geometry/material combination.
