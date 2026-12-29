# GW University (GW Dashboard)

A Flask app for engineers who follow public defence information.
Everything is in `app.py`; Python packages are in `requirements.txt`.
Hosted on GitHub Pages as plain files (see **Deploy**). `app.py` still runs the same site locally with `py app.py`.

## Apps

| Page | Route | What it does |
|---|---|---|
| Home | `/` | "Welcome to ATLAS" landing page: ASPC-GW crest and welcome, a 3D cutaway model of a generic cruise missile (EO seeker, guidance, warhead bay, fuel tank, wings, S-duct intake, turbojet, booster) that spins left/right only by drag or arrow keys, with labels on the cut-away side, and an **Enter ATLAS** button. Uses Three.js from jsDelivr (`LANDING` in app.py). |
| Apps | `/apps` | Opened by **OPEN ATLAS**. Three module buttons: **GW University** (`/university`), **Wargaming** (`/wargaming`: Battle Lab and the simulators) and **Tools** (`/tools`: Top 10 News, Market Research, Standards Library). Each app's back link returns to its module page. |
| Battle Lab | `/battle-lab` | Visual map of publicly reported systems by country and category. Categories are by type of weapon (anti-ship missiles sit under Cruise missiles). Each weapon shows how that country launches it (Land / Ship / Submarine / Air launch, from public sources; table `_LAUNCH` in app.py). You can place as many strike and defence launchers as you like: land launchers inside the operating country, ships and submarines anywhere at sea (air-launched weapons cannot be placed yet), and show their published range rings; tap a launcher (or its chip) to move or remove it. It does not simulate engagements or intercepts. |
| Top 10 News | `/trends` | Four topic buttons (Hypersonic, Air & Missile Defence, Ballistic Missiles, Drones & Loitering Munitions). Each shows 10 stories as cards, each with a 3-line summary taken from the article: the 6am update's stories first, topped up with the newest stories from earlier days (up to 20 days old) when there are fewer than 10. Updates once a day at 6am only. |
| Market Research | `/research` | Finds systems of a type whose published specifications are closest to the range, speed and warhead you enter, using Wikipedia infoboxes. Also shows a "Market landscape": one chart of range and one of speed, each with every system that publishes that figure, and **Export** downloads the matches on screen as Excel (.xlsx) or, for Google Sheets, CSV (one column per system, a photo row, 12 specification rows, "Information Not Found" where the source doesn't state it). |
| Wargaming | `/wargaming` (old `/simulators` redirects here) | Battle Lab first, then the simulators. Hub of simulations in the same look as the home page. Each simulator is a folder of static files next to app.py, served at `/simulators/<slug>/` (folders listed in `SIM_DIRS`, cards in `SIMULATORS` in app.py). Live: **Warhead Effects Simulator** (`blast_tool/`, at `/simulators/warhead-effects/`, see `blast_tool/README.md`) and **Rocket Plume Thermal Analyst v29** (`plume_tool/`, at `/simulators/rocket-plume/`, see `plume_tool/README.md`) and **Drone Mission Simulator** (`drone_sim/`, at `/simulators/drone-mission/`: plan waypoints on a Mission Planner style screen, write them to a quadcopter over a radio link and watch it fly in 3D, or fly it by hand with an on-screen two-stick remote, with three guided lessons: Setup, Flight 1 by hand and Flight 2 a mission. A new visitor starts with an uncalibrated drone; each step shows only the parts it needs (`n:` on the step in `app.js`; the All controls button shows everything); finishing or skipping Setup is remembered in that browser (`droneSim.setup`). The first screen picks the drone and keeps it in the address (`?drone=quad` or `?drone=vtol`). The VTOL plane (ArduPilot QuadPlane style, saved as `droneSim.vtol`) has the same three lessons: `vtol.js` extends the quadcopter with flying on the wing and swaps in its modes and commands with `useVehicle()`, and `vtol_lessons.js` holds its steps, samples and help text. `setup.js` is the SETUP screen, `rc.js` the remote and the signal diagram, `sim.js` is the physics and autopilot, `world.js` the Three.js scene, `app.js` the planner and guide, `draw.js` the head-up display, gauges and aerial map, and `help.js` the hover explanations: every control has a `data-help` key that must have an entry there). The fourth card is a placeholder. |
| GW University | `/university` | Pick a class to attend. Classes are listed in `CLASSES` in app.py. A class with real content is a folder of static pages under `courses/` (listed in `COURSE_DIRS`), served at `/university/<slug>/`; the others show a placeholder page. **Hypersonics** (`courses/hypersonics/`) is open: a minimalist page of floating topic bubbles (listed in `TOPICS` in `course.js`). Five are open (What is hypersonic?, How fast is Mach 5?, Shock waves, How hot does it get?, A short history of going fast); each is one short page with an interactive simulation, a graphic, three key points and a video or video link. The other bubbles are dashed "coming soon" placeholders; to open one, add its page and set its `file` in `TOPICS`. |
| Standards Library | `/standards` | Free, publicly released DoD and NASA standards, each with a link to the official copy. First cut: **Ask this standard** (a keyword search inside the document that shows the best-matching passages word for word with their PDF page) is on for MIL-STD-461 (EMI/EMC) and MIL-STD-464 (E3, including HERO); the list is `STD_ASK` in app.py. Munition & fuze safety standards are listed as reference only (no overview, no search). |

## Ground rules

- Public information only. Do not add any test, qualification, design, performance-optimisation or integration guide for weapon subsystems or weapons, and no weapon-specific technical procedures. Keep to news, trends, public contracts, public specifications of existing systems and general reference material.
- Never put secrets in the code. Set them as environment variables on Render.
- Build page text with `textContent`, not `innerHTML`.
- Keep the 6am-only update. Do not add a user refresh button.
- Free services only: NewsData.io free plan, GDELT and Wikipedia.
- Make small changes. Test each page at phone width (390px) and desktop width, with no sideways scrolling and no console errors.
- Upload changes to a feature branch, then merge into `main`.
- The site is public: never add anything that should stay private. Notes on standards are kept in each visitor's own browser.
- `static_api.js` mirrors the search and matching rules in `app.py`. If you change one, change the other.

## Deploy

GitHub Pages cannot run Python, so GitHub builds the site into plain files first:

- `build_site.py` imports `app.py` and writes every page, plus the news, market research and standards data.
- `static_api.js` answers the pages' `/api/...` requests in the browser from those files.
- `.github/workflows/pages.yml` runs the build after every change to `main`, and every day just after 6am Singapore time to fetch the news. GitHub can start the daily run late when it is busy.
- News history and market research data are kept on the `data` branch.

### First-time setup

1. The repository must be **public** (GitHub's free plan needs this for Pages).
2. **Settings > Pages > Build and deployment > Source: GitHub Actions**.
3. **Settings > Secrets and variables > Actions > New repository secret**: name `NEWSDATA_API_KEY`, value: your NewsData.io key. Without it the news comes from GDELT only.
4. Upload to `main`: `app.py`, `build_site.py`, `static_api.js`, `requirements.txt`, `README.md`, and the folders `.github`, `assets`, `courses`, `blast_tool`, `plume_tool`, `drone_sim` and `standards_index`. Do not upload `standards_pdfs`, the zip or the backup file. The website takes at most 100 files at a time and `assets/voice` has more, so GitHub Desktop is easier.
5. Watch the **Actions** tab. When "Publish dashboard" turns green, the address is shown under **Settings > Pages**.

To update the site later, upload the changed files to `main`; it republishes itself. To refresh by hand: **Actions > Publish dashboard > Run workflow**.

### Try the built site on a PC

`py build_site.py --out <new empty folder>`, then `py -m http.server 8000 --directory <that folder>` and open http://localhost:8000.

## Standards search files

`standards_index/<NUMBER>.json.gz` holds the text of one standard, split into passages with section and PDF page. They are built on a PC from the official PDFs in `standards_pdfs/`. To add or update one, put the new PDF in `standards_pdfs/` (named like `MIL-STD-461.pdf`) and rebuild that file; the app picks it up on the next deploy.
