// The VTOL plane's lessons, planner samples and help text. Steps shared with the quadcopter are passed in from app.js as `q`.
// Each step: n = parts to show, t = title, d = what to do, see = what should happen, q = control to outline, done = finished when true.

export const TICKS = ['All five propellers tight, and the right way round', 'Wings and tail locked on, flaps move freely', 'Battery charged and strapped down, balanced on the wing', 'Cover is on the airspeed tube', 'People and pets well clear, with open space to fly forward', 'Wind and weather are fine, and I am allowed to fly here'];

export function vtolSetup(S) {       // S: the quadcopter's setup steps
  const [off, usb, conn, , accel, compass, boot, remote, radio, modes, batt, test, fix, unplug, rcOff, on] = S;
  return drone => [
    { ...off, d: 'Setup is done with no propellers, so a motor that starts by surprise cannot hurt anyone. This drone has five: four to lift and one at the back to push.' }, usb, conn,
    { n: 'lap', t: 'Turn on the lift motors', d: 'Open SETUP and press Full Parameter List. Set Q_ENABLE to 1, then press Write Params.', see: 'You should see: a note asking for a restart. Without this setting, the autopilot thinks it is flying a plain aeroplane.', su: 'params', q: () => document.getElementById('qEnable') && document.getElementById('qEnable').value === '1' ? 'qWrite' : 'qEnable', done: () => drone.q.on },
    { n: 'lap', t: 'Restart the autopilot', d: 'Press Reboot autopilot, so the new setting is used.', see: 'You should see: more settings appear in the list. Check that Q_FRAME_CLASS is 1 (quad) and Q_FRAME_TYPE is 1 (X).', su: 'params', q: 'qBoot', done: () => drone.q.live },
    accel, compass, boot, remote, radio,
    { ...modes, d: 'Press Flight Modes. Set slot 1 to QHOVER, slot 4 to FBWA and slot 6 to QLOITER. Then press Save Modes.', see: 'You should see: the switch labels on the remote change to match. The two hovering modes sit either side of FBWA, so hovering is always one flick away.', q: () => { const v = i => document.getElementById('slot' + i); return !v(1) ? 'slot1' : v(1).value !== 'QHOVER' ? 'slot1' : v(4).value !== 'FBWA' ? 'slot4' : v(6).value !== 'QLOITER' ? 'slot6' : 'saveModes'; } },
    batt, { ...test, d: 'Press Motor Test, then test A, B, C and D. These are the four lift motors. Watch the orange tape and compare it with the green arrow.' }, fix,
    { n: 'lap rc', t: 'Check the flaps', d: 'Press Servo Output. Flip the remote’s switch to FBWA. Push the right stick right, then pull it back. Then push the left stick right.', see: 'You should see: the flaps on the wing and tail move. Compare each one with what its line says.', su: 'servo', q: () => drone.mode === 'FBWA' ? 'rcBody' : 'rcMode', conn: true, done: () => drone.stested.every(Boolean) || drone.surfOk },
    { n: 'lap rc', t: 'Fix the flap that moves the wrong way', d: 'One flap does not do what its line says. Tick Reverse beside it, then move that stick again.', see: 'You should see: “All three flaps move the right way”. If you are not sure which one it was, move the sticks again and read each line.', su: 'servo', q: '', conn: true, done: () => drone.surfOk },
    unplug, rcOff, { ...on, d: 'The four lift propellers go on top. Match each one to the way its motor turns. The fifth goes on the back and pushes.', see: 'You should see: five propellers on the drone.' }];
}

export function vtolLessons(q) {
  const { drone, rc, mark, up, down } = q, { LOOK, RCON, BATT, CONN, GPSW, LOIT, ARMS, UNPL, RCOF, PLAN, WRITE } = q.steps;
  const batt = { ...BATT, d: 'Then step back and leave the drone still for a few seconds. Its motion sensors are finding level. Keep the cover on the airspeed tube.' };
  const ZERO = { n: 'lap', t: 'Zero the airspeed sensor', d: 'In the Actions tab, choose Preflight_Calibration and press Do Action. The cover must still be on, so no wind blows into the tube. On a real drone, wait about a minute after power-up first.', see: 'You should see: “Airspeed 1 calibrated”. The drone needs its speed through the air to know when the wing can carry it.', q: () => document.getElementById('doList').value === 'Preflight_Calibration' ? 'doAct' : 'doList', tab: 'data', sub: 'actions', done: () => drone.zeroed };
  const COVER = { view: 'bench', t: 'Take the cover off the airspeed tube', d: 'It is the red cover on the nose. If you forget it, the drone reads no airspeed and never finishes changing to forward flight.', see: 'You should see: a thin bare tube on the nose.', q: 'cover', done: () => !drone.cover };
  const loit = { ...LOIT, t: 'Choose QLoiter mode', d: 'Move the switch on the remote to QLoiter. The Q means it hovers on the lift motors, just like Loiter on a quadcopter.', see: 'You should see: QLOITER on the remote’s screen.', done: () => drone.armed || drone.mode === 'QLOITER' };
  const arms = { ...ARMS, d: 'Check that everyone is clear. Hold the left stick in its bottom right corner for 3 seconds, or hold the keys S and D.', see: 'You should see: a countdown on the remote, then the four lift propellers spin slowly.' };
  const before = [LOOK, RCON, batt, CONN, GPSW, ZERO, COVER, loit, arms];
  return {
    hand: {
      before: [...before, { n: 'rc', t: 'Take off', d: 'Push the left stick up past the middle, gently, or hold W. It lifts straight up, like a quadcopter.', see: 'You should see: the drone rise off the pad with its wings level. To stop and read, put the stick back in the middle.', q: 'gimL', done: () => drone.flown }],
      air: 3, flown: [
        { n: 'rc', t: 'Climb to 30 m, then stop', d: 'You need height before you fly forward. Let it rise above 30 m, then bring the left stick back to the middle, where it clicks into place.', see: 'You should see: the height at the bottom left of the 3D view stay above 30 m.', q: 'gimL', done: () => up() && drone.pos[2] > 28 && drone.stickClimb === 0 && Math.abs(drone.vel[2]) < 0.6 },
        { n: 'rc', t: 'Change to forward flight', d: 'Flip the switch to FBWA. The left stick is now speed, not height. Push it up to about 70%.', see: 'You should see: the back propeller spin up. At 12 m/s the lift motors start to fade out, and about 5 seconds later the wing is doing all the work. It keeps moving now, so press Next step as soon as it lights up.', q: () => drone.mode === 'FBWA' ? 'gimL' : 'rcMode', done: () => drone.fw && drone.stage === 'wing' },
        { n: 'rc', t: 'Turn around', d: 'Hold the right stick to one side, or hold the left or right arrow, until the drone has turned around. If it sinks, pull the stick back a little. Turn before you reach the edge of the field.', see: 'You should see: the drone bank and turn in a wide curve. A plane cannot stop or turn on the spot.', q: 'gimR', done: () => !drone.fw || Math.abs(Math.atan2(Math.sin(drone.yaw - mark()[3]), Math.cos(drone.yaw - mark()[3]))) > 2.5 },
        { n: 'rc', t: 'Change back to a hover', d: 'Let go of the right stick so the wings level. Flip the switch to QLoiter and bring the left stick back to the middle.', see: 'You should see: the lift motors start at once and the back propeller stop. The drone needs a long way to slow down.', q: () => drone.mode === 'QLOITER' ? 'gimL' : 'rcMode', done: () => !drone.fw && drone.mode !== 'FBWA' && Math.hypot(drone.vel[0], drone.vel[1]) < 1.5 && Math.abs(rc.thr - 0.5) < 0.1 },
        { n: 'rc speed', t: 'Go home and land', d: 'Press RTL on the remote. If home is far, the drone flies there on the wing, slows to a hover over the pad and lands. If it is close, it hovers all the way.', see: 'You should see: QRTL on the remote for the last part, then a slow descent. You can also flip back to QLoiter and land by hand.', q: 'rcRtl', done: () => drone.landed },
        { n: 'rc', t: 'Disarm', d: 'Pull the left stick to the bottom left corner and hold it for 2 seconds, or hold S and A.', see: 'You should see: the propellers stop.', q: 'gimL', done: down }, UNPL, RCOF],
      end: 'You have taken off straight up, flown on the wing and landed on the spot. Next, try Flight 2, where the drone does it all by itself.',
    },
    auto: {
      before: [...before.slice(0, 7), { ...PLAN, d: 'Open PLAN. Press + VTOL Takeoff, click the map for each waypoint, then press + RTL to come home. Or pick a ready-made mission under Auto WP. Keep points at least 60 m apart, because the drone needs room to turn.' }, WRITE,
        { ...loit, n: 'lap rc' }, { ...arms, n: 'lap rc' },
        { n: 'lap rc', t: 'Start the mission', d: 'Check again that everyone is clear. Then press Auto in the Actions tab on the laptop. The drone takes off straight away.', see: 'You should see: the drone lift straight up to the height in your plan.', q: 'autoBtn', tab: 'data', sub: 'actions', done: () => drone.flown }],
      air: 1, flown: [
        { n: 'lap rc', t: 'Centre the left stick', d: 'The drone ignores the sticks in Auto. But if you take over in QLoiter while the left stick is low, the drone will sink. Put it in the middle now, so you are ready.', see: 'You should see: THR 50% on the remote.', q: 'gimL', done: () => Math.abs(rc.thr - 0.5) < 0.1 || down() },
        { n: 'lap rc speed', t: 'Watch the flight', d: 'Watch AS on the head-up display: that is the speed through the air. After take-off the drone points at the first waypoint, changes to forward flight, and changes back to a hover before it lands. To step in, flip the switch to QLoiter.', see: 'Compare the amps in each part. Hovering uses far more battery than flying on the wing, which is why VTOL planes can go so much further.', q: 'rcMode', done: down }, UNPL, RCOF],
      end: 'That is a full VTOL mission: up like a helicopter, across like a plane, and down on the spot. Press Reset flight to go again. To try wind or a blocked radio, press All controls at the top.',
    },
  };
}

export const SAMPLES = wp => {
  const top = alt => ({ cmd: 'VTOL_TAKEOFF', alt, p: 0 }), rtl = { cmd: 'RETURN_TO_LAUNCH', p: 0 };
  return {
    square: () => [top(40), wp(0, 170, 40), wp(220, 170, 40), wp(220, -150, 40), wp(0, -150, 40), { ...rtl }],
    survey: () => [top(45), ...[[40, -120], [40, 190], [110, 190], [110, -120], [180, -120], [180, 190]].map(([x, y]) => wp(x, y, 45)), { ...rtl }],
    tower: () => [top(45), wp(-40, 120, 45), { ...wp(125, 80, 50), cmd: 'LOITER_TIME', p: 40 }, { cmd: 'VTOL_LAND', x: 0, y: 0, alt: 0, p: 0 }],
  };
};

export const HELP = {
  tSetup: ['SETUP', 'Where you prepare a new drone: lift motor settings, sensor and remote calibration, flight modes, the motor test and the flap check.', 'You do this once, and again after a crash or a change of parts.'],
  setMode: ['Set Mode', 'Switches the drone to the flight mode chosen in the list on the left.', 'Modes that start with Q hover on the lift motors. The others fly on the wing.'],
  'mode:QSTABILIZE': ['QSTABILIZE mode', 'Hovers while a person flies. The autopilot only keeps the drone level. It does not hold height or position.', 'The hardest hovering mode: the left stick is raw motor power.'],
  'mode:QHOVER': ['QHOVER mode', 'Hovers and keeps height when the left stick is in the middle. It does not hold position, so wind pushes the drone along.', 'Works without GPS.'],
  'mode:QLOITER': ['QLOITER mode', 'Hovers and holds position, height and heading using GPS. Let go of the right stick and it stops by itself.', 'The easiest mode for take-off and landing by hand.'],
  'mode:FBWA': ['FBWA mode (Fly By Wire A)', 'Flies on the wing. The right stick banks the drone and tips the nose. The left stick is the push from the back propeller.', 'Let go and it levels, but it does not hold height. If it gets too slow, the lift motors help.'],
  'mode:GUIDED': ['GUIDED mode', 'The drone flies to single points you click on the map, then circles them. On the wing it cannot stop.', 'Click the map and choose “Fly to here”.'],
  'mode:AUTO': ['AUTO mode', 'Flies the mission stored on the drone, command by command.', 'If the drone is armed on the ground, it takes off as soon as you choose this.'],
  'mode:RTL': ['RTL mode (Return to Launch)', 'Flies home on the wing, slows to a hover over the launch point and lands.', 'The one to remember if something feels wrong.'],
  'mode:QRTL': ['QRTL mode', 'Return to launch for VTOL. Close to home it goes back hovering. Further away it flies on the wing first.', 'You see this name on the last part of any flight home.'],
  'mode:QLAND': ['QLAND mode', 'Switches to a hover if needed, then comes straight down and lands where it is.', 'It does not check what is underneath.'],
  auto: ['Auto', 'Shortcut to AUTO mode. If the drone is armed on the ground, it takes off straight away. In the air, it carries on with the mission.', 'Check that people are clear before you press it.'],
  loiter: ['QLoiter', 'Shortcut to QLOITER mode. The drone slows down and hovers.', 'From full speed it needs 40 m or more to stop.'],
  rtl: ['RTL', 'Shortcut to Return to Launch. The drone flies home, hovers over the pad and lands.'],
  'do:Loiter_Unlim': ['Loiter_Unlim', 'Stop and hover here with no time limit. Same as pressing QLoiter.'],
  'do:Preflight_Calibration': ['Preflight_Calibration', 'Zeroes the airspeed sensor before a flight. Keep the cover on the tube while you do it.', 'It only works on the ground with motors off.'],
  setSpeed: ['Change Speed', 'Changes the airspeed used on the wing, in metres per second.', 'Below 12 m/s the wing cannot carry this drone, so the lowest you can choose is 13.'],
  setAlt: ['Change Alt', 'Sends the drone to a new height above home. It switches to GUIDED and circles where it is.', 'Press Auto to go back to the mission.'],
  abort: ['Abort Landing', 'Stops a landing. The drone climbs to 30 m, changes to forward flight and circles.', 'Use it if someone walks under the drone.'],
  'q:3': ['Airspeed', 'Speed through the air, measured by the tube on the nose. The wing only cares about this, not the speed over the ground.', 'With wind behind it, a drone can move fast over the ground and still be too slow to fly.'],
  'hud:horizon': ['Artificial horizon', 'Blue is sky, green is ground. The line between them tilts as the drone banks. The red shape is the drone.', 'On the wing the nose points up to climb. In a hover it dips to move forward.'],
  'hud:speed': ['Airspeed', 'Speed through the air in metres per second. This drone needs 12 before the wing can carry it.'],
  'hud:gs': ['AS and GS', 'AS is airspeed, the speed through the air. GS is ground speed. The difference between them is the wind.'],
  ctxFly: ['Fly to here', 'Switches to GUIDED, flies to the point you clicked on the wing, and circles it.', 'This interrupts a mission. Press Auto to continue it.'],
  autowp: ['Auto WP', 'Makes a set of waypoints for you. Here it loads one of three ready-made missions.', 'All of them leave the drone plenty of room to turn.'],
  wpRad: ['WP Radius', 'How close the drone must get before a waypoint counts as reached. Then it turns for the next one.', 'Planes need a much larger radius than quadcopters, because they cannot turn on the spot.'],
  'add:VTOL_TAKEOFF': ['Add VTOL Takeoff', 'Adds a straight-up takeoff as the first command, using the Default Alt height.'], 'add:VTOL_LAND': ['Add VTOL Land', 'Adds a landing point at the launch pad. Drag it on the map to land somewhere else.'],
  'cmd:VTOL_TAKEOFF': ['VTOL_TAKEOFF', 'Climb straight up on the lift motors to the height in Alt. Then change to forward flight for the next point.', 'Pick a height above nearby trees and buildings.'],
  'cmd:WAYPOINT': ['WAYPOINT', 'Fly through this point on the wing. The drone does not stop there.'],
  'cmd:LOITER_TIME': ['LOITER_TIME', 'Fly to this point and circle it for a set time. The circle is 50 m in radius.'],
  'cmd:VTOL_LAND': ['VTOL_LAND', 'Fly to this point, slow to a hover and land straight down.', 'Commands after this one will not run.'],
  'rc:left': ['Left stick: throttle and turn', 'In Q modes, up and down is height, and left and right turns the drone on the spot. In FBWA, up and down is speed, and left and right moves the rudder.', 'It stays at the height you leave it. The middle clicks into place.'],
  'rc:right': ['Right stick: move or bank', 'In Q modes it moves the drone forward, back, left or right. In FBWA, left and right banks the drone to turn, and pulling back raises the nose.', 'It springs back to the middle when you let go.'],
  links: ['Signal path', 'Pink is the remote and green is the laptop. Both only make requests. The flight controller decides what each motor and flap does, hundreds of times a second.', 'The first four bars are the lift motors. The fifth is the push motor.'],
  'fl:setup': ['Setup', 'Prepare a brand new VTOL plane: turn on the lift motors, calibrate it, choose the flight modes, and test the motors and flaps.'],
  'fl:hand': ['Flight 1: by hand', 'Take off straight up, change to flying on the wing, turn around, change back to a hover and land.'],
  'su:nav-params': ['Full Parameter List', 'Every setting the autopilot has. This one shows only the few that matter for a VTOL plane.'], 'su:nav-servo': ['Servo Output', 'Shows the signal going to each flap, and lets you reverse one that moves the wrong way.'],
  'su:nav-esc': ['ESC Calibration', 'Matches the motor controllers to each other.'],
  'su:qenable': ['Q_ENABLE', 'Turns on the part of the autopilot that runs the lift motors.', 'The lift motor settings stay hidden until this is 1 and the autopilot has restarted.'],
  'su:qwrite': ['Write Params', 'Sends the changed settings to the drone. Until you press it, nothing changes.'],
  'su:rev': ['Reverse', 'Makes this flap move the other way for the same command. The setting is called SERVO_REVERSED.', 'Only fix the flap here. Do not reverse the stick on the remote.'],
  'su:mtall': ['Test all in Sequence', 'Spins the four lift motors one after the other: A, B, C, D.'],
  cover: ['Airspeed tube cover', 'A cap over the thin tube on the nose. It is on while the sensor is zeroed, and off for flying.', 'Leaving it on is a classic mistake: the drone thinks it is not moving.'],
  wind: ['Wind', 'Sets a wind from the west. Flying into it, the drone moves slower over the ground. Watch AS and GS on the head-up display.', '10 m/s is a strong breeze.'],
};
