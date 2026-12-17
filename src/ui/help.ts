export const HELP_HTML = `
<h2>BeneSim – Tecnam P2002 / P2006T trainer – LKBE · LKPM · LKVL · LKPR · LKKV</h2>
<p>Pick your <b>Start</b> airport at the bottom: LKBE Benešov, LKPM Příbram, LKVL Vlašim, LKPR Praha or LKKV Karlovy Vary (the last two controlled – TOWER clearances). You can fly anywhere in Czechia: the airports are detailed islands (5 m terrain, 1 m photo), everything else streams in as you fly. To land at another airport, just line up on its final.<br>Real terrain (ČÚZK DMR 5G + Terrarium elevation), real orthophoto (ČÚZK), villages from OpenStreetMap / OpenFreeMap.
Fun physics – roughly P2002-like, not a certified simulator.</p>
<table>
<tr><td>E</td><td>Start / stop engine</td></tr>
<tr><td>W / S  (0 / 1)</td><td>Throttle up / down (full / idle)</td></tr>
<tr><td>↑ / ↓</td><td>Stick forward (nose down) / back (nose up)</td></tr>
<tr><td>← / →</td><td>Roll left / right</td></tr>
<tr><td>A / D  (Z / X)</td><td>Rudder + nose-wheel steering</td></tr>
<tr><td>Space or B</td><td>Brakes (hold) · <b>,</b> / <b>.</b> = left / right brake</td></tr>
<tr><td>P</td><td>Parking brake</td></tr>
<tr><td>F / R</td><td>Flaps down / up (UP → T/O 15° → LDG 40°)</td></tr>
<tr><td>G / T  ([ / ], PgDn / PgUp)</td><td>Elevator trim nose down / up – same keys on every aircraft</td></tr>
<tr><td>Shift + G</td><td>Landing gear up / down (P2006T) – 3 greens = down &amp; locked</td></tr>
<tr><td>U / I</td><td>Fail / restore left / right engine (P2006T training)</td></tr>
<tr><td>Y</td><td>Mouse yoke on/off (mouse position = stick)</td></tr>
<tr><td>Enter</td><td>Radio call (request taxi, ready for departure, vacated)</td></tr>
<tr><td>V</td><td>Controller voice on / off (the controller also calls you if you don't follow instructions)</td></tr>
<tr><td>O</td><td>Engine sound on / off (stall &amp; gear warning horns stay on) – also the 🔊 / 🗣 buttons at the bottom</td></tr>
<tr><td>C</td><td>Camera: cockpit → chase → tower · drag mouse to look · wheel = zoom</td></tr>
<tr><td>M</td><td>Map: small → big → wide (60 km) → small</td></tr>
<tr><td>Time</td><td>(bottom bar) ☀️ Midday or 🌇 Summer evening light</td></tr>
<tr><td>Direct to</td><td>(bottom bar) pick an airport: magenta course line on the map, bearing pointer on the heading indicator, marker in the 3D view, distance / course / ETE</td></tr>
<tr><td>L</td><td>Village name labels</td></tr>
<tr><td>N</td><td>Next parking stand</td></tr>
<tr><td>K</td><td>New lesson (new wind, runway in use)</td></tr>
<tr><td>Backspace</td><td>Restart at the stand</td></tr>
<tr><td>Esc</td><td>Pause</td></tr>
<tr><td>H</td><td>This help</td></tr>
<tr><td>🐞 Report</td><td>(bottom bar) Report a problem with the app – no account needed, device details are added automatically</td></tr>
</table>
<p><b>P2006T</b> (MTOW 1230 kg): rotate 65 kt · Vx 72 · Vy 84 · Vyse 84 (blue line) · Vmc 62 (red line) · final 85 kt (short runway 70–75) · Vfe 93 full / 122 T/O · Vle 122 · Vno 138 · Vne 171 · stall 66 / 54 kt. Engine failure: pitch for the blue line, rudder on the live engine, bank 3–5° towards it.</p>
<p><b>P2002 speeds:</b> rotate 40–42 kt · Vx 56 · Vy 66 · climb 70 · final 60 kt (flaps LDG) · Vfe 69 full / 101 T/O · Vno 114 · Vne 142 · stall 41 / 33 kt.
Circuit altitude 2460 ft AMSL (field 1322 ft). RWY 06 & 09 left-hand, 24 & 27 right-hand circuits.</p>
<p><b>Respect the limits – the airframe can break:</b> flaps out above <b>Vfe</b> (the T/O limit up to T/O flaps, the full one beyond) buffet, then jam and tear off (one side first – the aircraft rolls). Above <b>Vne</b> flutter shakes control surfaces off and then breaks the aircraft up. Full rudder or aileron well above <b>Va</b> (P2002 100 kt, P2006T 122 kt) can rip the surface off. Pulling more than the limit load (P2002 +4 / −2 g, P2006T +3.8 / −1.8 g) bends the wings for good; 1.5× that breaks them. P2006T with flaps out: more than +2 g damages the flaps. P2006T gear out above <b>Vle 122 kt</b>: the doors go and the gear jams down. Red warnings on screen tell you when you are past a limit.</p>
<p style="opacity:.7">Data: orthophoto &amp; DMR 5G elevation © ČÚZK (CC BY 4.0) · elevation tiles © Mapzen/Terrarium (AWS Open Data) · buildings, forests, places © OpenStreetMap contributors (ODbL), vector tiles OpenFreeMap · aerodrome chart: ŘLP ČR VFR Manual · Tecnam P2002 Sierra 3D model © Emmanuel Baranger (helijah), FlightGear FGAddon, GPL v2+.<br>Not for real-world navigation or training credit. Holding point positions are approximate.</p>
<p>Press <b>H</b> to close.</p>
`;

/** Touch layout (iPad), shown above the key table on touch devices. */
export const TOUCH_HELP_HTML = `
<h3>iPad / touch controls</h3>
<table>
<tr><td>STICK pad (left)</td><td>Drag: left/right = roll, <b>down = pull (nose up)</b>, up = push. Springs back when you let go.</td></tr>
<tr><td>RUDDER bar (right)</td><td>Rudder + nose-wheel steering on the ground – right thumb, so you can steer and use the stick at the same time. Springs back.</td></tr>
<tr><td>Throttle (right)</td><td>Slide up/down – stays where you leave it. Double-tap = idle.</td></tr>
<tr><td>BRAKE</td><td>Hold to brake · PARK = parking brake</td></tr>
<tr><td>FLAPS ▲ / ▼</td><td>Flaps up / down (UP → T/O → LDG)</td></tr>
<tr><td>TRIM UP / DN</td><td>Hold to trim nose up / down</td></tr>
<tr><td>GEAR</td><td>Landing gear (P2006T)</td></tr>
<tr><td>ENGINE · 📻 CALL</td><td>Start/stop engine · radio call (taxi request, ready for departure, vacated)</td></tr>
<tr><td>VIEW · MAP</td><td>Change camera · map size</td></tr>
<tr><td>Scenery</td><td>Drag with one finger to look around, pinch to zoom</td></tr>
<tr><td>Lesson box · radio</td><td>Tap the lesson box (top left) to fold it into a small pill and back · tap the controller messages to clear them</td></tr>
<tr><td>🐞 Report a problem</td><td>In the ☰ menu: describe what went wrong – device details are added automatically</td></tr>
<tr><td>☰</td><td>Pause menu: restart, new lesson, aircraft &amp; airport, <b>time of day</b>, sound/voice, <b>tilt steering</b> (fly by tilting the iPad), full screen</td></tr>
</table>
<p>Tip: in Safari use <b>Share → Add to Home Screen</b> for a full-screen app. Tap anywhere to close this help.</p>
<h3>Keyboard</h3>`;
