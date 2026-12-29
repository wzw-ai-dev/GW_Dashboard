# v29 technical overview

The application estimates plume/deflector intersection using two-dimensional geometry, free-plume axial/radial screening decay, a deflected wall-jet approximation and a downstream free-gap attenuation model. S-points on solid regions of a surrounding structure use locally estimated gas temperatures. The empirical plume transport coefficients are user assumptions, not validated rocket-specific correlations.

The v29 `solve(pt)` implementation uses a 64-cell implicit one-dimensional finite-volume conduction approximation, with a numerical far-field boundary at a depth selected from thermal diffusivity and exposure time. Surface forcing combines convection and greybody radiation; cooling intervals use an ambient convection coefficient. Optional temperature-dependent steel-property variation is illustrative, not grade-specific. A maximum of 1600 time steps is used; numerical convergence has not been demonstrated. The finite-depth approximation should be checked for independence from its far boundary.

The tool also contains legacy calculations for field visualizations, comparisons, sensitivity and damage screening. These may not use exactly the same numerical path as the v29 solver; reconcile before interpreting results as independently validated. Material dropdown entries do not guarantee verified thermal properties or damage thresholds. Erosion assessment is qualitative and does not compute material-loss depth.

## Outputs and reporting
The application provides localized impact-point and S-point surface-temperature results, temperature histories, perspective geometry and a generated HTML report. Surface temperature alone does not establish absence of damage, especially at opening edges.

## Engineering status
Preliminary engineering screening only. Do not use as a substitute for CFD, experimental testing, structural assessment or formal damage certification.
