import test from 'node:test';
import assert from 'node:assert/strict';
import { availableCoordinatesForTask, claimability, coordinatesForTask, withinWorkDistance } from './eligibility.ts';

const stop = (sequence_no, latitude, longitude) => ({ sequence_no, latitude, longitude });
const task = (overrides = {}) => ({
  status: 'requested', assigned_hero_id: null, expires_at: null,
  task_stops: [], available_coordinates: [stop(0, 12, 77)], ...overrides,
});

test('claim gate rejects expired, assigned, and location-hidden requests', () => {
  assert.match(claimability(task({ expires_at: '2026-01-01T00:00:00Z' }), Date.parse('2026-01-02T00:00:00Z')), /expired/);
  assert.match(claimability(task({ assigned_hero_id: 'another-hero' })), /no longer available/);
  assert.match(claimability(task({ available_coordinates: [] })), /coordinates are unavailable/);
  assert.equal(claimability(task()), null);
});

test('work distance checks both first stop and full route independent of input order', () => {
  const preferences = { service_radius_m: 2000, max_task_distance_m: 2000 };
  const position = { latitude: 12, longitude: 77 };
  assert.equal(withinWorkDistance(task({ available_coordinates: [stop(1, 12.005, 77), stop(0, 12, 77)] }), position, preferences), true);
  assert.equal(withinWorkDistance(task({ available_coordinates: [stop(0, 12.03, 77)] }), position, preferences), false);
  assert.equal(withinWorkDistance(task({ available_coordinates: [stop(0, 12, 77), stop(1, 12.03, 77)] }), position, preferences), false);
  assert.equal(withinWorkDistance(task({ available_coordinates: [] }), position, preferences), false);
});

test('RPC coordinates are sanitized and cannot carry contact fields into preclaim task stops', () => {
  const rows = [
    { task_id: 'mine', sequence_no: 0, latitude: '12', longitude: '77', contact_phone: 'secret', address_snapshot: { label: 'private' } },
    { task_id: 'other', sequence_no: 1, latitude: 12, longitude: 77 },
    { task_id: 'mine', sequence_no: 2, latitude: null, longitude: 77 },
  ];
  const available_coordinates = availableCoordinatesForTask(rows, 'mine');
  assert.deepEqual(available_coordinates, [stop(0, 12, 77)]);
  assert.deepEqual(coordinatesForTask(task({ task_stops: [stop(0, 1, 1)], available_coordinates })), available_coordinates);
  assert.deepEqual(coordinatesForTask(task({ assigned_hero_id: 'me', task_stops: [stop(0, 1, 1)] })), [stop(0, 1, 1)]);
});
