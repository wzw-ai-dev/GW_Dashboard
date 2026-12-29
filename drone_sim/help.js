// Hover help. Any element with data-help="key" shows the matching entry on hover or keyboard focus.
// On a phone, press HELP in the planner and then tap a control.
// Each entry: [name, what it does, a tip (optional)]

export const HELP = {
  // menu
  tData: ['DATA (Flight Data)', 'The screen you fly from. It shows what the drone is doing now and has the buttons to command it.', 'Stay on this screen for the whole flight.'],
  tPlan: ['PLAN (Flight Plan)', 'The screen where you draw the route before flying. Click the map to add waypoints, then send them with Write.'],
  tSetup: ['SETUP', 'Where you prepare a new drone: frame type, sensor and remote calibration, flight modes and the motor test.', 'You do this once, and again after a crash or a change of parts.'],
  tConfig: ['CONFIG', 'In the real program: change how the drone behaves, such as top speed, return height and what it does if the battery runs low.'],
  tSim: ['SIMULATION', 'In the real program: fly a pretend drone on your computer. This whole page does that job here.'],
  help: ['HELP', 'Turns “tap to explain” on or off. While it is on, clicking a control explains it and does not press it.', 'Made for phones and tablets, where you cannot hover.'],
  port: ['Port', 'Which socket on the laptop the radio is plugged into. Windows gives each one a COM number.', 'If you do not know the number, unplug the radio and see which one disappears.'],
  baud: ['Baud rate', 'How fast the laptop and radio talk to each other. Both ends must match or nothing gets through.', 'Telemetry radios normally use 57600. A USB cable uses 115200.'],
  connect: ['Connect', 'Opens the radio link. The planner waits for the drone’s “heartbeat”, a small message sent every second, then reads its settings.', 'The drone must be powered on first. Pressing it in flight cuts your control.'],
  lk: ['Link status', 'Shows if the laptop can hear the drone, and any reason the drone will not arm yet.'],
  // data: action tab
  doList: ['Action to send', 'Choose a single command for the drone, then press Do Action to send it.'],
  'do:Mission_Start': ['Mission_Start', 'Starts the stored mission from the first command. The drone must be armed.', 'Takeoff is automatic. Check that people are clear before you send it.'],
  'do:Loiter_Unlim': ['Loiter_Unlim', 'Stop and hover here with no time limit. Same as pressing Loiter.'],
  'do:Return_To_Launch': ['Return_To_Launch', 'Fly home and land. Same as pressing RTL.'],
  'do:Preflight_Reboot': ['Preflight_Reboot', 'Restarts the autopilot, like restarting a computer. It only works on the ground with motors off.', 'The GPS and sensors have to start up again afterwards.'],
  doAct: ['Do Action', 'Sends the action chosen in the list on the left.'],
  wpList: ['Command number', 'Choose which row of the stored mission to jump to, then press Set WP.'],
  setWp: ['Set WP', 'Makes the drone skip to the chosen mission command. In Auto it turns there straight away.', 'It takes a direct line, so check that nothing is in the way.'],
  setMode: ['Set Mode', 'Switches the drone to the flight mode chosen in the list on the left.', 'Check the new mode name on the head-up display. The drone can refuse a change.'],
  'mode:STABILIZE': ['STABILIZE mode', 'A person flies with the sticks and the autopilot only keeps the drone level. It does not hold height or position.', 'The hardest mode here: the left stick is raw motor power. Try it last.'],
  'mode:ALT_HOLD': ['ALT_HOLD mode (Altitude Hold)', 'Keeps height for you when the left stick is in the middle. It does not hold position, so wind pushes the drone along.', 'A good step between Loiter and Stabilize. It works without GPS.'],
  'mode:LOITER': ['LOITER mode', 'Holds position, height and heading using GPS. Let go of the right stick and it stops by itself.', 'The easiest mode to fly by hand. With the left stick low it will descend, so keep it in the middle to hover.'],
  'mode:GUIDED': ['GUIDED mode', 'The drone goes to single points you click on the map, one at a time.', 'Click the map and choose “Fly to here”.'],
  'mode:AUTO': ['AUTO mode', 'Flies the mission stored on the drone, command by command.', 'You cannot arm in Auto. Arm in Loiter, then switch.'],
  'mode:RTL': ['RTL mode (Return to Launch)', 'Climbs to the RTL height, flies in a straight line to where it was armed, then lands.', 'The one to remember if something feels wrong.'],
  'mode:LAND': ['LAND mode', 'Comes straight down and lands where it is now, then stops the motors.', 'It does not check what is underneath.'],
  auto: ['Auto', 'Shortcut to AUTO mode. In the air, the drone carries on with the mission from where it stopped.'],
  loiter: ['Loiter', 'Shortcut to LOITER mode. The drone stops and hovers.', 'Press this first when you need time to think.'],
  rtl: ['RTL', 'Shortcut to Return to Launch. The drone climbs if needed, flies home and lands.'],
  arm: ['Arm / Disarm', 'Arming switches the motors on so the drone can take off. Disarming switches them off.', 'Treat an armed drone as dangerous even while it sits still. Here, disarming in the air is refused.'],
  restart: ['Restart Mission', 'Goes back to the first command of the mission. If the drone is flying in Auto, it starts again straight away.'],
  resume: ['Resume Mission', 'Goes back to the previous command and carries on in Auto.', 'Useful after a pause, so no part of the route is missed.'],
  setSpeed: ['Change Speed', 'Changes how fast the drone flies between points, in metres per second. Lasts until the mission changes it or you arm again.', '5 m/s is a gentle run. 10 m/s is a fast sprint.'],
  setAlt: ['Change Alt', 'Sends the drone to a new height above home, right where it is. It switches to GUIDED, so it leaves the mission.', 'Press Auto to go back to the mission.'],
  clearTrack: ['Clear Track', 'Wipes the purple line showing where the drone has been. It does not affect the drone.'],
  abort: ['Abort Landing', 'Stops a landing. The drone climbs back to at least 10 m and hovers.', 'Use it if someone walks under the drone. It leaves the drone in GUIDED mode.'],
  joystick: ['Joystick', 'In the real program: fly with a game controller plugged into the laptop.', 'Not needed here. Use the remote controller on the left of the page.'],
  // data: tabs
  'tab:quick': ['Quick', 'The six numbers you look at most, in large type.'],
  'tab:actions': ['Actions', 'The buttons that command the drone: arm, change mode, start a mission.'],
  'tab:messages': ['Messages', 'What the drone and planner have reported. If a button seems to do nothing, the reason is here.'],
  'tab:preflight': ['PreFlight', 'A checklist the planner fills in from live data. Everything should be green before you arm.'],
  'tab:gauges': ['Gauges', 'The main flight numbers as dials, like an aircraft cockpit.'],
  'tab:status': ['Status', 'Every value the drone is sending, with its technical name. Hover a name to see what it means.'],
  msgs: ['Message list', 'Newest at the bottom. Red is a problem or refusal, green is good news.'],
  gauges: ['Gauges', 'Top row: climb rate and ground speed. Bottom row: height and compass heading.'],
  // quick
  'q:0': ['Altitude', 'Height above the launch point, in metres. It is not height above whatever is underneath.', 'Many countries limit small drones to about 120 m (400 ft). Check your local rule.'],
  'q:1': ['Ground speed', 'How fast the drone moves over the ground, in metres per second. Wind can make this differ from its speed through the air.'],
  'q:2': ['Distance to waypoint', 'Metres left to the point it is flying to.'],
  'q:3': ['Yaw', 'Which way the nose points, in degrees: 0 north, 90 east, 180 south, 270 west.'],
  'q:4': ['Vertical speed', 'Climbing is positive, descending is negative, in metres per second.'],
  'q:5': ['Distance to home', 'Straight-line distance over the ground back to where it was armed.', 'Save enough battery for this distance, and more if the wind is against you.'],
  // HUD
  'hud:heading': ['Heading strip', 'The compass direction the nose points. The red mark shows the current heading.'],
  'hud:roll': ['Roll scale', 'How far the drone leans left or right. Each mark is a lean angle and the red pointer shows the current one.'],
  'hud:horizon': ['Artificial horizon', 'Blue is sky, green is ground. The line between them tilts as the drone leans. The red shape is the drone.', 'A quadcopter leans forward to move forward, so it is normal to see more green when it speeds up.'],
  'hud:speed': ['Speed', 'Speed over the ground in metres per second.'],
  'hud:gs': ['GS (ground speed)', 'The same ground speed in words.'],
  'hud:alt': ['Height', 'Height above home in metres. The blue bar beside it grows up when climbing and down when descending.'],
  'hud:link': ['Radio link and time', 'How well the laptop hears the drone (100% is perfect), and time since the simulator was reset.', 'It gets weaker with distance. If it drops out, the drone flies home by itself.'],
  'hud:mode': ['Flight mode', 'The mode the drone is really in. Below it: metres to the next point, then that command’s number.', 'Always confirm a mode change here.'],
  'hud:battery': ['Battery', 'Voltage, current being used, and how much is left.', 'Under 20% this drone returns home by itself.'],
  'hud:gps': ['GPS', '“3D Fix” means it knows its position and height. Without it, the drone cannot hold position or fly a mission.'],
  'hud:ready': ['Ready to Arm', 'The drone checks itself all the time. “Not Ready” means a check is failing. The reason is in Messages and the bar at the top.'],
  'hud:armed': ['Armed state', 'DISARMED means the motors cannot spin. ARMED shows for a few seconds after the motors are switched on.'],
  // map
  map: ['Map', 'The practice field from above. In DATA, click it to send the drone somewhere. In PLAN, click to add a waypoint and drag one to move it.', 'Drag to move the map, scroll or pinch to zoom.'],
  zin: ['Zoom in', 'Shows a smaller area in more detail.'], zout: ['Zoom out', 'Shows a larger area.'], zfit: ['Fit', 'Zooms so the whole plan and the launch pad are in view.'],
  sats: ['hdop and Sats', 'Sats is how many GPS satellites the drone hears. Hdop is how well spread they are: lower is better.', 'Look for 10 or more satellites and an hdop under about 1.'],
  legend: ['Line colours', 'Red: where the nose points. Orange: straight to the next point. Black: the way it is really moving. Purple: where it has been.', 'In wind the red and black lines can differ, because the drone is pushed sideways.'],
  autopan: ['Auto Pan', 'Keeps the map centred on the drone as it flies.', 'Turn it off to look at another part of the map.'],
  ctxAlt: ['Height', 'How high to fly, in metres above home.'],
  ctxFly: ['Fly to here', 'Switches to GUIDED and flies straight to the point you clicked, then hovers.', 'This interrupts a mission. Press Auto to continue it.'],
  ctxTo: ['TakeOff', 'Climbs straight up to this height and hovers. The drone must be armed and in GUIDED mode.'],
  // plan
  info: ['Route figures', 'Distance: length of the whole route. Prev: distance and direction (AZ) from the point before the selected one. Home: distance from the launch pad.'],
  coords: ['Mouse position', 'The latitude and longitude under your mouse pointer.'],
  autowp: ['Auto WP', 'Makes a set of waypoints for you. Here it loads one of three ready-made missions.', 'A survey pattern goes back and forth to cover a field, for example to photograph it.'],
  loadFile: ['Load File', 'Opens a mission saved on your computer (.waypoints). Points outside the practice field are left out.'],
  saveFile: ['Save File', 'Saves this mission to your computer, in the same text format Mission Planner uses.'],
  read: ['Read', 'Copies the mission stored on the drone back to this screen, replacing what is here.', 'A good way to check what the drone will really fly.'],
  write: ['Write', 'Sends this plan to the drone over the radio. Until you press it, the drone knows nothing about your changes.', 'Press it again after every change.'],
  home: ['Home Location', 'Where the drone returns to. It is set to wherever the drone is armed. Here that is the launch pad.'],
  wpRad: ['WP Radius', 'How close the drone must get before a waypoint counts as reached. Larger means it cuts corners more smoothly.', 'It only applies to waypoints with no delay.'],
  defAlt: ['Default Alt', 'The height given to each new waypoint you add. Existing rows do not change.'],
  rtlAlt: ['RTL Alt', 'The lowest height used when flying home. If the drone is lower, it climbs first. If higher, it stays there.', 'Set it above the tallest thing nearby. In the real program this is a setting called RTL_ALT, not on this screen.'],
  'add:TAKEOFF': ['Add Takeoff', 'Adds a takeoff as the first command, using the Default Alt height. Every mission from the ground needs one.'],
  'add:DO_CHANGE_SPEED': ['Add speed change', 'Adds a row that changes flying speed for everything after it.'],
  'add:RETURN_TO_LAUNCH': ['Add return home', 'Ends the mission by flying home and landing. The usual way to finish.'],
  'add:LAND': ['Add landing', 'Ends the mission by landing at the last point, not at home.'],
  clear: ['Clear Mission', 'Empties this screen. The drone keeps its old mission until you write a new one.'],
  planState: ['Plan status', 'Tells you if the plan on this screen is the one on the drone.'],
  'cmd:TAKEOFF': ['TAKEOFF', 'Climb straight up to the height in Alt.', 'Pick a height above nearby trees and buildings.'],
  'cmd:WAYPOINT': ['WAYPOINT', 'Fly in a straight line to this point. Delay makes it hover there for that many seconds.'],
  'cmd:LOITER_TIME': ['LOITER_TIME', 'Fly to this point and hover for a set time, for example to take a photo.'],
  'cmd:DO_CHANGE_SPEED': ['DO_CHANGE_SPEED', 'Change flying speed from here on. The drone does not stop for it.'],
  'cmd:RETURN_TO_LAUNCH': ['RETURN_TO_LAUNCH', 'Fly home at the RTL height or higher, then land.', 'Commands after this one will not run.'],
  'cmd:LAND': ['LAND', 'Land right where the drone is at this point in the mission.', 'Commands after this one will not run.'],
  'col:n': ['Row number', 'The order the drone flies the commands. It matches the numbers on the map.'],
  'col:cmd': ['Command', 'What the drone should do at this step. Hover a row’s command to see what it means.'],
  'col:p': ['Setting', 'The extra number this command needs: seconds for a delay, metres per second for a speed. The heading changes with the selected row.'],
  'col:lat': ['Lat', 'Latitude: how far north or south the point is, in degrees. South is negative.'],
  'col:lon': ['Long', 'Longitude: how far east or west the point is, in degrees.'],
  'col:alt': ['Alt', 'Height for this command, in metres above home.', 'Check it against the heights marked on the map.'],
  'col:frame': ['Frame', 'What the height is measured from. Relative means above home. The real program also offers Absolute (above sea level) and Terrain (above the ground below).', 'Mixing these up is a classic cause of crashes.'],
  'col:edit': ['Edit row', 'X deletes the row. The arrows move it earlier or later in the mission.'],
  'col:grad': ['Grad %', 'How steep the path to this point is. 0 is level, positive climbs, negative descends.'],
  'col:dist': ['Dist', 'Metres from the point before.'],
  'col:az': ['AZ (azimuth)', 'Compass direction from the point before: 0 north, 90 east.'],
  checks: ['Plan check', 'Problems found in your plan. Red must be fixed, yellow is worth a look. This helper is an extra, not part of the real program.'],
  // remote controller
  'rc:power': ['Remote power', 'Switches the remote on or off. Always on before the drone is powered, and off after it is unplugged, so the drone is never listening for a remote that is not there.', 'Switch it off in flight to test the radio failsafe: the drone flies home.'],
  'rc:left': ['Left stick: throttle and turn', 'Up and down is height. Left and right turns the drone on the spot. It stays at the height you leave it, but springs back from side to side.', 'In Loiter, the middle means “hold this height”. It clicks into place there.'],
  'rc:right': ['Right stick: move', 'Leans the drone so it moves forward, back, left or right. It springs back to the middle when you let go.', 'Directions are from the drone’s point of view. If it faces you, left and right feel swapped.'],
  'rc:rtl': ['RTL switch', 'Sends the drone home from the remote, with no laptop needed.', 'Pick a mode on the switch beside it to take back control.'],
  'rc:lcd': ['Remote screen', 'The drone’s real mode, how far up the throttle is (THR), and the strength of the radio signal (SIG).'],
  links: ['Signal path', 'Pink is the remote and green is the laptop. Both only make requests. The flight controller decides what each motor does, hundreds of times a second.', 'Watch the four motor bars change as you move the sticks.'],
  key: ['Radio links', 'Pink dots carry your stick movements to the drone. Green, gold and blue show the laptop radio, which works both ways.'],
  'fl:hand': ['Flight 1: by hand', 'Learn the sticks: take off, move, turn, land. Do this first. It is the skill that saves the drone when something goes wrong.'],
  'fl:auto': ['Flight 2: a mission', 'Plan a route on the laptop and let the drone fly it, with the remote ready to take over.'],
  // setup
  'fl:setup': ['Setup', 'Prepare a brand new drone before its first flight: calibrate it, choose the flight modes and test the motors.'],
  usb: ['USB cable', 'Joins the drone to the laptop. It powers the flight controller but not the motors, so it is the safe way to do setup.', 'Unplug it before flying.'],
  props: ['Propellers', 'Takes the propellers off or fits them. Always off for setup and motor tests. A spinning propeller can cut badly.', 'Unplug the battery before you touch them.'],
  'su:nav-firmware': ['Install Firmware', 'Loads the autopilot software onto the flight controller.'], 'su:nav-frame': ['Frame Type', 'The shape of the drone. The autopilot uses it to know which motor is where.'],
  'su:nav-accel': ['Accel Calibration', 'Teaches the motion sensors which way is down.'], 'su:nav-compass': ['Compass', 'Teaches the compass to read north correctly on this drone.'],
  'su:nav-radio': ['Radio Calibration', 'Records how far each stick on your remote moves.'], 'su:nav-modes': ['Flight Modes', 'Chooses what each switch position on the remote does.'],
  'su:nav-esc': ['ESC Calibration', 'Matches the four motor controllers to each other.'], 'su:nav-failsafe': ['FailSafe', 'What the drone does if the battery runs low or a radio link is lost.'], 'su:nav-motor': ['Motor Test', 'Spins one motor at a time to check its position and direction.', 'Propellers off, every time.'],
  'su:frame': ['Frame shape', 'Pick the shape that matches the arms when the front points forward.', 'The wrong shape makes the drone flip over as it takes off.'],
  'su:accel': ['Calibrate Accel', 'Starts the six-position calibration. The screen asks for one position at a time.', 'Holding it still matters more than a perfect angle, except for level.'], 'su:level': ['Calibrate Level', 'A quick touch-up that tells the drone “this is flat”. It cannot replace the full calibration.', 'Useful if the drone drifts to one side in Stabilize.'],
  'su:pose': ['Hold the drone this way', 'Turns the drone in your hands. Watch it move in the 3D view.'], 'su:done': ['Continue', 'Tells the autopilot you have finished this part.'], 'su:cancel': ['Cancel', 'Stops the calibration. The old values are kept.'],
  'su:mag': ['Start compass calibration', 'The drone begins recording while you turn it. Fill the green bar.', 'Do it again if you move the compass or add new wiring.'], 'su:magbar': ['Progress', 'Grows as the compass sees more directions.'], 'su:reboot': ['Reboot autopilot', 'Restarts the flight controller so it uses the new compass values. It will not arm until you do.'],
  'su:radio': ['Calibrate Radio', 'Starts recording the ends of each stick and switch.', 'Battery unplugged and propellers off, so nothing can start by accident.'],
  'su:ch0': ['Roll', 'Right stick, left and right. This is channel 1.'], 'su:ch1': ['Pitch', 'Right stick, forward and back. This is channel 2. The bar moves the opposite way to the stick.'], 'su:ch2': ['Throttle', 'Left stick, up and down. This is channel 3.'], 'su:ch3': ['Yaw', 'Left stick, left and right. This is channel 4.'], 'su:ch4': ['Mode switch', 'The three-position switch. This is channel 5.'],
  'su:saveModes': ['Save Modes', 'Stores these choices on the drone. Until you press it, nothing changes.'],
  'su:pct': ['Throttle %', 'How much power to give the motor in the test. Too little and it will not turn.', 'Start low. 10% is enough here.'], 'su:dur': ['Duration', 'How many seconds the motor turns for.'],
  'su:mt': ['Test this motor', 'Spins one motor for a few seconds. A strip of tape shows which way it turns.'], 'su:mtall': ['Test all in Sequence', 'Spins the four motors one after the other: A, B, C, D.'], 'su:mtstop': ['Stop all motors', 'Stops the test at once.'],
  'su:swap': ['Swap two wires', 'A motor has three wires. Swapping any two makes it turn the other way.', 'Unplug the battery first.'],
  'view:bench': ['Close-up view', 'Right beside the drone on its pad. Best for setup and the motor test.'],
  // field and cameras
  power: ['Battery', 'Plugs in or unplugs the drone’s battery. This is something you do by hand at the launch pad.'],
  cut: ['Block the laptop radio', 'Pretends something is blocking the laptop’s radio. After 5 seconds the drone should fly home by itself.', 'The remote has its own radio, so you can still take over with its mode switch.'],
  drain: ['Drain battery', 'Drops the battery to 21% so you can see the low-battery return a few seconds later.'],
  wind: ['Wind', 'Sets a wind from the west. The drone leans into it to hold its place. Watch the windsock.', '10 m/s is a strong breeze, too much for many small drones.'],
  reset: ['Reset flight', 'Puts the drone back on the pad, switched off with a full battery. Your plan is kept.'],
  'view:desk': ['Desk view', 'What the operator sees from their seat.'], 'view:chase': ['Follow view', 'Follows the drone. Drag to look around, scroll to zoom.'],
  'view:top': ['Above view', 'Looks straight down on the drone. North is up.'], 'view:cam': ['Drone camera', 'What the camera on the front of the drone sees.'],
  speed: ['Simulation speed', 'Runs time faster so waiting and long flights finish sooner. A real flight has no such button.'],
  show: ['Show me where', 'Opens the right screen and scrolls to the control for this step.'],
  next: ['Next step', 'Lights up when you have done this step. Take your time to check the result, then press it to move on.', 'If it stays grey, something in this step is not finished yet.'],
  steps: ['See all steps', 'Lists every step in this lesson and ticks the ones you have done.'],
  all: ['All controls', 'Shows everything at once: the laptop, the remote, the field controls such as wind, and the signal diagram.', 'Good for practising freely. Press it again to go back to one step at a time.'],
};

const box = document.createElement('div'); box.className = 'tip'; box.id = 'tip'; box.setAttribute('role', 'tooltip'); box.hidden = true;
const parts = ['b', 'p', 'p'].map(t => box.appendChild(document.createElement(t))); parts[2].className = 'more';
document.body.append(box);
let owner = null, timer = 0;
export let explain = false;

// A key ending in ":" is completed with the control's current value, e.g. data-help="mode:" on the mode list.
function entry(node, e) {
  let k = node.dataset.help; if (node.helpAt && e) k = node.helpAt(e) || k;
  if (k.endsWith(':')) k += (node.matches('select') ? node : node.querySelector('select')).value;
  return HELP[k] && [k, HELP[k]];
}
function show(node, e) {
  const f = entry(node, e); if (!f) { hide(); return; }
  const [k, [name, what, tip]] = f; if (owner === node && box.dataset.k === k && !box.hidden) return;
  if (owner && owner !== node) owner.removeAttribute('aria-describedby');
  owner = node; box.dataset.k = k; node.setAttribute('aria-describedby', 'tip');
  parts[0].textContent = name; parts[1].textContent = what; parts[2].textContent = tip || ''; parts[2].hidden = !tip; box.hidden = false;
  const r = node.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight, W = document.documentElement.clientWidth, H = innerHeight, gap = 9;
  let x = r.left + r.width / 2 - w / 2, y = r.bottom + gap;
  if (y + h > H - 6) y = r.top - h - gap;                                  // no room below: go above
  if (y < 6) { y = Math.max(6, Math.min(H - h - 6, r.top)); x = r.right + gap + w < W ? r.right + gap : r.left - w - gap; }   // tall control: go beside
  box.style.left = Math.max(6, Math.min(W - w - 6, x)) + 'px'; box.style.top = y + 'px';
}
export function hide() { clearTimeout(timer); box.hidden = true; if (owner) owner.removeAttribute('aria-describedby'); owner = null; }
export function setExplain(on) { explain = on; document.body.classList.toggle('explain', on); hide(); }

const find = e => e.target.closest && e.target.closest('[data-help]');
document.addEventListener('pointermove', e => {
  if (e.pointerType === 'touch' || e.buttons) return;
  const n = find(e); if (!n || (n.dataset.help === 'map' && !explain)) { if (owner || timer) hide(); return; }     // no pop-up over the map: it would be in the way
  if (!box.hidden) { show(n, e); return; }
  clearTimeout(timer); timer = setTimeout(() => { if (n.isConnected) show(n, e); }, 350);
});
document.addEventListener('pointerleave', hide); addEventListener('scroll', hide, true); addEventListener('blur', hide);
document.addEventListener('focusin', e => { const n = find(e); if (n && e.target.matches(':focus-visible') && !e.target.matches('input')) show(n); });
document.addEventListener('focusout', hide);
document.addEventListener('change', e => { const n = find(e); if (n && !box.hidden) show(n); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (explain) setExplain(false); hide(); } });
document.addEventListener('pointerdown', e => { if (!explain) hide(); }, true);
for (const ev of ['pointerdown', 'pointerup', 'mousedown', 'click']) document.addEventListener(ev, e => {     // tap to explain
  if (!explain) return; const n = find(e); if (n && n.dataset.help === 'help') return;
  if (!n) { if (ev === 'click') hide(); return; }
  e.preventDefault(); e.stopPropagation(); if (ev === 'click') { clearTimeout(timer); show(n, e); }
}, { capture: true, passive: false });
