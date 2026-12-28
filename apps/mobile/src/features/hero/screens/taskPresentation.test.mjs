import test from 'node:test';
import assert from 'node:assert/strict';
import { taskDuration, taskSchedule, taskInstructions } from './taskPresentation.ts';

test('saved minute durations retain hours and whole days without rounding', () => {
  assert.equal(taskDuration(30), '30 min');
  assert.equal(taskDuration(60), '1 hour');
  assert.equal(taskDuration(90), '1 hour 30 min');
  assert.equal(taskDuration(1440), '1 day');
  assert.equal(taskDuration(2880), '2 days');
  assert.equal(taskDuration(1500), '25 hours');
  for (const value of [null, undefined, 0, -5, NaN, Infinity]) assert.equal(taskDuration(value), 'Not provided');
});

test('scheduled tasks use IST irrespective of the device timezone', () => {
  assert.match(taskSchedule('2026-12-18T18:30:00Z'), /19 Dec 2026.*12:00.*am IST/i);
  assert.equal(taskSchedule(null), 'As soon as possible');
  assert.equal(taskSchedule('invalid'), 'Schedule unavailable');
});


test('customer instructions show free text while structured requirements stay private', () => {
  assert.equal(taskInstructions('Please ring the bell'), 'Please ring the bell');
  assert.equal(taskInstructions(JSON.stringify({ helperRequirements: { helperType: 'heavy' }, instructions: 'Use the side gate' })), 'Use the side gate');
  assert.equal(taskInstructions(JSON.stringify({ helperRequirements: { helperType: 'heavy' } })), '');
  assert.equal(taskInstructions('{"helperRequirements":'), '');
  assert.equal(taskInstructions(null), '');
});
