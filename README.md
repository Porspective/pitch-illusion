# Pitch Illusion

[Open the 3D pitch lab](https://porspective.github.io/pitch-illusion/)

Two pitches from Yoshinobu Yamamoto in St. Louis on June 7, 2025 passed **1.4 inches apart** at a common depth 23.8 feet before the plate. They finished **30.5 inches apart**. One was a 93.8 mph four-seam fastball. The other was a 73.8 mph curveball.

[![Pitch Illusion showing the two trajectories in the stadium](social.jpg)](https://porspective.github.io/pitch-illusion/)

## Try it

- Press play or scrub. Select **Tunnel** to see a cross section on a one-inch grid. The 2.9-inch circles mark ball centers and approximate overlap.
- Rotate with a drag, pinch or scroll to zoom, or choose a batter, side or overhead view. The eye buttons isolate a pitch. **Zone** and **Trails** control the overlays.
- **By distance** compares horizontal and vertical position at equal depth. **By time** compares full 3D separation at the same elapsed time. The first ball waits at the plate. Switch modes from the Separation panel.
- Search the **Pitch library** for a pitcher, team or pitch. The URL keeps the selected pair. **Details** shows each pitch's game, inning, at-bat, result, spin, release and plate coordinates.
- **Blind test** hides the labels and shows one of the two pitches up to the reference plane. Make five calls, then inspect a matchup or try another five. It is a perception game. The choices are curated and the playback is slowed by default.

## [Video to 3D](https://porspective.github.io/pitch-illusion/#video)

Choose a local clip or drag it onto the page. A stable center-field shot of a bright baseball works best. The browser must be able to decode the file. H.264 MP4 is a good starting point.

1. The first five seconds are scanned automatically. For a later pitch, scrub to just before release and choose **Scan next 5s**. A scan replaces the current marks.
2. Check the cyan dots against the ball. The orange ring identifies the current marked sample. Zoom in, step with the arrow buttons and tap the ball to add or replace a point. If the suggestion follows something else, clear it and mark at least three distinct samples across the flight.
3. Choose **Create 3D replay**. Compare the orbiting stadium view with the original frames, tap the thumbnail for a wider view and adjust the camera orientation, throwing hand and finish. Choose **Edit track** to revise points.
4. **Save animation** captures the current stadium camera as a short silent slow-motion video. Download it before closing the export window. Format and encoding support depend on the browser.

The clip is decoded on the device. The app does not upload the file, include it in the exported animation or store a copy between sessions. Switching to the lab or blind test releases the current clip.

### How the estimate works

The detector samples at 30 Hz with a maximum image dimension of 960 pixels. It looks for small, locally bright objects that change between neighboring samples. Candidate paths can bridge two missed samples. Scoring favors smooth motion, coverage and contrast. The detector rejects fast scene changes and discounts movement shared by nearby highlights. A partial track, a moving logo, camera motion, occlusion and unusual angles can still produce a wrong or missing suggestion. Always check the source.

The fit uses the two endpoint positions and a least-squares quadratic displacement from the chord through all intermediate marks. The source view shows this image-space fit. For the 3D estimate the visible segment is stretched over the final 48.6 feet with uniform depth progress, a 5.8-foot starting height and a starting offset of 1.7 feet on the selected side. The default finish is the center of the plate at 30 inches. Offsets use the catcher’s perspective. The assumed front/back scale is 30 feet across the longer image dimension. Side view uses apparent horizontal travel for scale and omits lateral curve. Curvature is bounded to keep extreme fits on screen. The clip clock follows the sampled segment and includes any slow motion in the input. Partial tracks can distort the result. A single uncalibrated view cannot establish exact depth, speed or spin. These replays are separate from the Statcast comparisons.

Run `npm test` to check detection on a generated trajectory with a missing sample, a stationary distractor, empty scenes, model fitting and endpoint calibration. For an optional browser check, `node scripts/test-video.cjs /path/to/fixtures` uses two local center-field clips named `7.mp4` and `12.mp4` with a visible pitch in the first five seconds, plus a two-second blank `blank.mp4`. The test writes screenshots and a replay into the fixture directory. Keep it outside the repository. No broadcast footage is distributed.

## What the numbers mean

The inputs are [Baseball Savant Statcast pitch records](https://baseballsavant.mlb.com/csv-docs) from June 1–8, October 17 and 27, and November 1, 2025. Each comparison uses different pitch types from one pitcher in one game. They often came from different at-bats. These overlay replays reconstruct two separate events. The same pitches never needed to be thrown consecutively.

Velocity is referenced to a plane 50 feet from the back tip of home plate. The time origin is at that plane. At depth y the program solves the inbound root of `y = 50 + vy0 t + ay t²/2`. Horizontal and vertical motion use the corresponding velocity and acceleration, offset by the release coordinates at release time. For example, `x(t) = release_x + vx0 (t − t_release) + ax (t² − t_release²)/2`. The 2025 plate plane is the front edge at y = 17/12 feet. The display converts Statcast (x, y, z) to Three.js (x, z, −y).

The 23.8-foot reference follows the [original Baseball Prospectus pitch tunnel framework](https://www.baseballprospectus.com/news/article/31030/prospectus-feature-introducing-pitch-tunnels/). [Their subsequent work](https://www.baseballprospectus.com/news/article/37436/prospectus-feature-updating-pitch-tunnels/) discusses time-dependent decisions. This demo uses a fixed spatial comparison for consistency. It cannot determine the instant a particular hitter decided to swing.

The distance replay advances both pitches evenly from the 50-foot plane over the longer transit duration. The time replay starts both clocks at that plane and follows the fitted accelerations. The milliseconds next to each pitch are the estimated full release-to-plate durations. The graph shows separation between both centers even when one trail is hidden.

The park is original procedural scenery. The batter view approximates a right-handed viewpoint. The first pitch sets the reference strike zone. Ball visibility increases at distance. Lighting, seams, starting orientation and the 3D spin axis are illustrative. The 2D axis and recorded RPM alone do not specify all rotational components.

## Reproduce

Serve this directory on HTTP. The static site has no build step or analytics. The standard renderer uses WebGL 2. A software projection keeps the camera and flight math available on devices without it.

```sh
python3 -m http.server 8412 --bind 127.0.0.1
```

Open http://127.0.0.1:8412/ in a recent browser. Run the numerical checks with Node 20 or later. Browser tests also require Playwright and Chrome.

```sh
npm test
node scripts/browser.cjs
SOFTWARE=1 node scripts/browser.cjs
```

To rebuild the gallery with Python 3.9 or later, run the following from the repo root. Omit the download flag to use an existing CSV cache.

```sh
python3 scripts/build.py ../statcast-cache --download
```

The script checks trajectories against recorded plate locations before selecting pairs. In the original download, 32,830 records had the necessary numeric fields. The median endpoint discrepancy was 0.048 inches and the maximum was 0.095 inches. These checks measure consistency within a fitted dataset. They do not measure sensor error or establish how accurately every intermediate point was observed.

Within a pitcher and game, the script compares unlike pitches. It limits the early gap to 5 inches at 50 feet and 3 inches at the tunnel and requires at least 11 inches at the plate. Ranking rewards a large final gap, small early gaps and pitches from the same at-bat. The final 36 pairs mix selected pitchers with additional pitch-type combinations. This deliberately highlights unusual examples. It cannot rank pitchers by deception or predict strikeouts.

## Credits

Built by Porter Robertson with AI assistance. Pitch data via MLB Statcast and Baseball Savant. Independent project. Bundled dependencies include [Three.js r169](assets/THREE-LICENSE.txt), [Archivo](assets/OFL-Archivo.txt) and [Barlow Condensed](assets/OFL-Barlow.txt).
