import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WAKE, wakeUpPose } from '../src/wakeUp.js';
import { SETTINGS } from '../src/player.js';

test('po obudzeniu leżymy i patrzymy w sufit', () => {
  const pose = wakeUpPose(0);
  assert.equal(pose.pitch, WAKE.lookUp);
  assert.equal(pose.drop, WAKE.lying);
  assert.equal(pose.done, false);
  assert.ok(WAKE.lying < SETTINGS.eyeHeight, 'oczy nie mogą zejść pod łóżko');
});

test('powoli wstajemy, a na końcu patrzymy prosto i stoimy', () => {
  const half = wakeUpPose(WAKE.time / 2);
  assert.ok(half.pitch > 0 && half.pitch < WAKE.lookUp);
  assert.ok(half.drop > 0 && half.drop < WAKE.lying);
  const end = wakeUpPose(WAKE.time);
  assert.deepEqual(end, { pitch: 0, drop: 0, done: true });
  assert.deepEqual(wakeUpPose(WAKE.time + 5), end);
});
