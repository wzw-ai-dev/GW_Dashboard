# Instructions for Claude — Rocket Plume Thermal Analyst Tool v29

Treat `index.html` as the canonical editable application. Preserve its self-contained offline design, embedded image assets, Input/Output tabs, Perspective Setup View, selectable S-points, temperature plots, thermal damage/edge assessment, and Full Report / Download report HTML functionality.

Before editing, identify the relevant HTML elements, event handlers and numerical functions. Make minimal, traceable changes. Do not change equations, material assumptions, heat-transfer coefficients or empirical plume correlations without explicitly documenting the changes and their verification basis.

After changes, check inline script syntax and test in a real browser: initial load, Calculate, tab switching, Perspective Setup View, S-point add/drag, opening geometry, Generate Full Report, and report download. Test a single firing and repeated firings. Never claim validation from syntax checks alone.

Keep units visible: °C for user-facing temperatures, K for radiation calculations, s for time, m for distance, W/(m²·K) for convection and W/m² for heat flux. Report localized surface temperatures only.

This model is preliminary screening and is not a substitute for CFD, experiments, structural assessment or formal damage certification.
