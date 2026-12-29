# Warhead Effects Simulator (first cut)

A browser tool for preliminary warhead effects studies against a wall or plate. It is plain HTML and
JavaScript with no build step. It runs on its own, and the GW Dashboard also serves it unchanged from its
Simulators page at `/simulators/warhead-effects/` (where a "← Simulators" link appears in the header).

## Run it

On its own, from the `GW Dashboard` folder:

```
py -m http.server 8791 --directory blast_tool
```

Then open http://localhost:8791. Through the dashboard, run `py app.py` and open
http://localhost:5000/simulators. Chart.js loads from cdnjs, so the charts need an internet connection.

## How to use it

The set-up is a four-step sequence. Each step stays locked (collapsed to one line) until the one before it
is done, and fields inside a step unlock in order too.

1. **Warhead type**: Blast or Fragmentation. Penetration and shaped-charge warheads are deliberately out of
   scope: they would be warhead performance estimators rather than wall-effects screening.
2. **Payload**: explosive fill, then payload mass (kg, t, kt or Mt), then warhead radius. The tool shows the
   TNT equivalent in kg, t, kt and Mt, plus the body length needed to hold the fill at that radius.
   A Fragmentation warhead also needs a steel casing thickness and a design-fragment confidence level
   (default 95%, as in the UFC example). The fill then sits inside the casing, and the tool previews the
   casing mass, fragment count, fragment speed and design fragment size.
3. **Target**: choose the wall material (RHA, mild steel, aluminium armour 5083, reinforced concrete 30 or
   50 MPa, brick), then its thickness. Material properties and damage limits are under "Advanced".
   In this draft the wall panel is fixed at 3 m high × 4 m wide, simply supported top and bottom.
4. **Placement**: distance from the warhead to the wall, orientation (nose-on or side-on), free-air or
   on-the-ground burst, and burst height.
5. **DETONATE** becomes available once steps 1–3 are done (or press Space; hold Shift to skip the
   countdown). It plays the animation (warhead → detonation → shock → wall response → breach, spall or
   blow-out debris). The wall-integrity bar drains as the wall is damaged, a banner calls the outcome, and the
   after-action report (the amber card) unlocks when the blast has played out. The pressure map and charts
   appear with the first result. **Save video** records the animation to a `.webm` file.

Also on the page: a sound toggle (remembered in your browser) and a **test log** of your last 12 runs in this
browser, each with a **Load** button that restores that set-up. The integrity percentage is a display aid
only; the numbers in the report come from the models below.

The results show the blast arriving at the wall (shock velocity and Mach number, air velocity, pressures,
impulse), the wall response (deflection, wall velocity, rotation, ductility, membrane strain for metals),
local damage (breach hole size and plug exit velocity, spall and fragment velocity) and debris (velocity,
mass, kinetic energy).

## Models

| Step | Model | File |
|---|---|---|
| Free-field airblast | Kingery–Bulmash, hemispherical TNT surface burst: SI coefficients of DDESB TP-20 Tables 2-3 to 2-8 (Swisdak 1994). A free-air burst of W is run as a surface burst of W/1.8. Outside each fit's Z range the curve is extended in log-log space and flagged | `js/blast.js` |
| Reflection | Kingery–Bulmash normal reflected pressure and impulse; oblique blend `Pr·cos²α + Ps(1+cos α−2cos²α)` for both (ConWep / LS-DYNA) | `js/blast.js` |
| Panel load | 24 × 24 cells on the wall face, each with its own pulse; integrated as cumulative impulse | `js/app.js` |
| Wall response | Biggs SDOF with UFC 3-340-02 factors; metals add Jones membrane action and fail at the rupture strain; concrete and brick blow out past the hazardous rotation | `js/sdof.js`, `js/materials.js` |
| Concrete spall / breach | UFC 3-340-02 §4-55, Eq. 4-178 (spall), 4-179 (breach), 4-180a/b (spall parameter Ψ, standoff / contact), 4-181a–c (Wadj = Bf·Cf·W). Damage area: the thresholds applied across the face at the normal-incidence range that gives the same reflected impulse (our extension; UFC gives no area) | `js/local.js` |
| Fragment velocity | UFC Eq. 4-185: v = i_b / m, from the average reflected impulse over the damaged area | `js/local.js` |
| Metal / masonry breach | Plug pushed by the local impulse, resisted by dynamic shear (0.55 fdy for metals); rear-face tension for spall. No UFC curve, so uncalibrated | `js/local.js` |
| Debris | Ballistic flight from the failure velocity, with gravity | `js/app.js` |
| Fragment speed | Gurney, cylinder: v0 = (2E')^½·[(W/Wc)/(1 + 0.5·W/Wc)]^½ with W = 1.2 × actual charge (UFC 3-340-02 Eq. 2-32, 2-33; constants Table 2-5) | `js/fragment.js` |
| Fragment sizes | Mott: MA = B·tc^(5/6)·di^(1/3)·(1 + tc/di), NT = 8Wc/MA², design fragment Wf = MA²·ln²(1 − CL), largest [MA·ln NT]² (Eq. 2-36 to 2-44; mild-steel casing constants, Table 2-7). Standard fragment shape, caliber density 0.186 lb/in³ (Fig. 2-245) | `js/fragment.js` |
| Fragment slowdown | vs = v0·exp(−0.004·R/Wf^(1/3)), R in ft and Wf in oz (Eq. 2-48) | `js/fragment.js` |
| Fragments into concrete | Eq. 4-200/4-201 penetration, corrected for f'c (4-202) and mild-steel fragments, k = 0.70 (4-203, Table 4-16); perforation thickness 4-204, residual speed 4-205/4-206, rear-spall thickness 4-207 | `js/fragment.js` |
| Fragments into steel | Mild-steel fragment into steel plate, Eq. 5-65; residual speed Eq. 5-66 | `js/fragment.js` |
| Fragment strikes on the wall | Side spray from the casing wall, radial to the charge axis. Side-on, the fan facing the wall covers a strip as long as the charge; nose-on, it runs parallel to the wall and misses (our geometric model; UFC gives no spatial distribution) | `js/fragment.js` |
| Fireball size | D = 4·W^⅓ (m, kg TNT): the "detonation and rapid combustion" bound to measured fireball data for energetic materials (MSIAC data in Covino et al., DDESB 2018, Fig. 3) | `js/thermal.js` |
| Fireball duration | td = 0.45·W^⅓ s (W < 37 t), 2.59·W^(1/6) above (HSE / Roberts, HSE RR1185 eq. 2–3). Fitted to fuel fireballs, so an upper-end estimate for explosives | `js/thermal.js` |
| Thermal flux | HSE static fireball method: q = E·τ·F, with view factor F = r²x/(x²+H²)^(3/2) (RR1185 eq. 6, 8). Surface emissive power E is a setting (default 308 kW/m², top of Pritchard's 180–308 range quoted by DNV). τ = 1 (no atmospheric absorption: conservative) | `js/thermal.js` |
| Thermal harm | Onset of second-degree burns t = 200·q^-1.46 (DoDM 6055.09-M, 2012 update); HSE dose thresholds 500/1000/1800 tdu; HSE building spontaneous ignition q = 25.6 + 167.6/td^(4/3) | `js/thermal.js` |

## Verification done

- Every SI Kingery–Bulmash row was checked against the English-unit row of the same table, converted to SI. They
  agree within 0.4 % at Z = 0.3 to 35 m/kg^⅓.
- UFC spall/breach: 111 kg TNT, free air, nose-on, 0.73 m to the charge centre, f'c = 30 MPa gives Ψ = 3.83 and
  a breach thickness of 0.562 m. This matches a hand calculation from Eq. 4-179 / 4-180a.
- Thermal: for 111 kg TNT, burst 1.5 m up, E = 308 kW/m², the model gives a fireball diameter of 19.2 m, a duration
  of 2.16 s, a burn-onset flux of 22.2 kW/m² and a second-degree burn radius of 33.8 m. This matches a hand calculation.
- Fragments, against UFC 3-340-02 worked examples:
  - Example 2A-13 (Comp B, 0.5 in casing, 12 in bore, 65 lb casing): MA 0.297 vs 0.294. The example rounds B to 0.22; Table 2-7 gives 0.222.
  - Example 4A-10 (30 oz at 3,500 fps into 18 in of 4,000 psi concrete): Tpf 15.18 in vs 15.20 in, no perforation.
  - Example 4A-11 (20 oz at 4,700 fps into 12 in of 4,500 psi concrete): X'f 13.0 in, Tpf 18.1 in and vr/vs 0.547 vs 0.55.
  - In-app case (10 kg Comp B, 100 mm radius, 10 mm casing): initial speed, design fragment, striking speed,
    concrete penetration and steel-plate exit speed all match hand calculations.

## Known limits

- Screening only: not validated, not for design.
- UFC spall and breach curves are upper bounds to the test data, so they lean conservative. They are valid for
  0.5 ≤ Ψ ≤ 14 (outside that range the result is flagged). They cover reinforced concrete only.
- Hole and spall diameters, and the metal and masonry breach models, are our own extensions with no test calibration.
- Blast is always run as a bare charge: energy taken up by a casing is not deducted (no verified source to hand),
  so blast results for a fragmentation warhead lean high. The casing weight Wc in Eq. 4-180a is also 0.
- Fragments: mild-steel cylindrical casing only, fragments from the side wall only (nose and tail caps ignored),
  normal impact of the standard fragment shape, and one design fragment rather than the full spread. Explosives
  missing from UFC Tables 2-5 and 2-7 use the TNT constants (flagged). Steel-plate equations are written for mild
  steel (conservative for RHA, not valid for aluminium); brick uses the concrete equations with f'c = 10 MPa
  (flagged, uncalibrated). Blast and fragment damage are reported side by side, not combined.
- Fireball and thermal results are indicative. The diameter comes from explosive test data, but the duration and
  emissive power come from fuel-fireball models, and explosive fireballs are much briefer. Radii assume open, flat
  ground with no shielding and no atmospheric absorption, and no afterburning (aluminised or enhanced-blast fills).
- Side-on cylinders get the UFC charge-shape factor Cf for spall and breach. The airblast itself is still spherical.
- The negative phase, edge clearing, other reflecting surfaces and two-way panel action are not modelled. A
  free-air burst ignores the ground.
- Kiloton and megaton inputs use chemical-explosive scaling only. Nuclear thermal and radiation effects
  are not modelled.

## References

- UFC 3-340-02, *Structures to Resist the Effects of Accidental Explosions* (5 Dec 2008 with Change 2; public release): §2-17 (primary fragments), §4-55 (spall/breach), §4-60 (fragments into concrete), §5-49 (fragments into steel)
- DDESB TP-20, *Blast Effects Computer Open (BEC-O)* (11 June 2018), Tables 2-3 to 2-8
- Swisdak (1994), *Simplified Kingery Airblast Calculations*
- Biggs, *Introduction to Structural Dynamics*; Jones, *Structural Impact*
- Covino et al., HD 1.3 combustion hazards paper (NDIA/DDESB Explosives Safety Seminar 2018), Fig. 3 and the DoDM 6055.09-M thermal criterion
- HSE RR1185, *Fireball mathematical models and experimental data: a literature review* (2015), Section 2
- DNV, *Phast fireball model: theory, review and validation*
- PDC-TR 06-08 / ASCE 59-11 response limits
- Open-source codes for detailed checks: Blast.FOAM (OpenFOAM), OpenRadioss

## Adding a new warhead type

Add the type to `Warhead.TYPES` in `js/warhead.js` and enable it, then add a load model next to
`blast.js`. The same pipeline is reused: setup → load on the target → response → damage → animation.
