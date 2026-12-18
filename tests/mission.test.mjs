import assert from 'node:assert/strict';
import { MissionManager, MISSION_STEPS, MISSION_TOTAL_XP, FREE_PLAY_STEP } from '../src/mission.js';

const events = [];
const mission = new MissionManager(null, event => events.push(event.type));
assert.equal(MISSION_STEPS.length, 7);
assert.equal(MISSION_TOTAL_XP, 1300);
assert.equal(mission.current.id, 'move');
assert.equal(mission.progress('mine', 1), false, 'Out-of-order actions must not count');

mission.progress('move', 7.9);
assert.equal(mission.current.id, 'move');
mission.progress('move', 0.1);
assert.equal(mission.current.id, 'look');
assert.equal(mission.state.xp, 50);
mission.progress('look', 240);
assert.equal(mission.current.id, 'mine');
for (let i = 0; i < 3; i++) mission.progress('mine', 1);
assert.equal(mission.current.id, 'build');
assert.equal(mission.state.stats.mined, 3);
for (let i = 0; i < 5; i++) mission.progress('build', 1);
assert.equal(mission.current.id, 'portal');
assert.equal(mission.state.stats.placed, 5);

assert.equal(mission.interact('core'), false, 'The core must remain locked before the portal');
assert.equal(mission.interact('portal'), true);
assert.equal(mission.current.id, 'reach');
assert.equal(mission.state.portalActivated, true);
assert.equal(mission.updateReach(5.1), false);
assert.equal(mission.updateReach(5), true);
assert.equal(mission.current.id, 'core');
assert.equal(mission.interact('portal'), false, 'The portal cannot be activated twice');
assert.equal(mission.interact('core'), true);
assert.equal(mission.state.completed, true);
assert.equal(mission.state.coreActivated, true);
assert.equal(mission.state.xp, 1300);
assert.equal(mission.current, FREE_PLAY_STEP);
assert.equal(mission.ratio, 1);
assert.equal(mission.progress('build', 1), false, 'A completed mission must not award more XP');
assert.equal(mission.state.xp, 1300);

const restored = new MissionManager(JSON.parse(JSON.stringify(mission.state)));
assert.equal(restored.state.completed, true);
assert.equal(restored.state.coreActivated, true);
assert.equal(restored.state.xp, 1300);
assert.equal(restored.current.id, 'free');
restored.reset();
assert.equal(restored.current.id, 'move');
assert.equal(restored.state.xp, 0);
assert.equal(restored.state.portalActivated, false);
assert.equal(restored.state.coreActivated, false);
assert.deepEqual(restored.state.stats, { mined: 0, placed: 0, distance: 0, look: 0 });
assert.ok(events.includes('mission'));

console.log(`Mission logic PASS: ${MISSION_STEPS.length} steps, ${MISSION_TOTAL_XP} XP, ${events.length} events`);
