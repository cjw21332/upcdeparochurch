import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSnapshot, selectAttendees, saveSnapshot, readSnapshot, clearSnapshot, snapshotKey, snapshotLifetime } from '../src/utils/attendeeSnapshot.ts';

const row = (id, surname, firstName, date, extra = {}) => ({
  id, surname, firstName, name: `${surname}, ${firstName}`, middleName: '', suffix: '',
  email: `${firstName}@example.test`, phone: '0912-345-6789', address: '',
  attendeesStatus: '1st Time Guest', birthdate: '', dateOfSubmission: date,
  infoRequested: [], prayerRequest: '', ...extra,
});
const records = [row('1', 'Zulu', 'Amy', '12/31/2025'), row('2', 'Alpha', 'John', '01/02/2026', {
  attendeesStatus: 'Regular Attender', department: 'Youth Ministries Department (YMD)', infoRequested: ['Volunteer'],
}), row('3', 'Alpha', 'Beth', '01/01/2026')];
const filters = { search: '', status: 'All', department: 'all', from: '', to: '', info: [], sort: 'newest' };
const ids = options => selectAttendees(records, { ...filters, ...options }).map(row => row.id);

test('sorts the entire copy in all four directions without mutating it', () => {
  assert.deepEqual(ids({}), ['2', '3', '1']);
  assert.deepEqual(ids({ sort: 'oldest' }), ['1', '3', '2']);
  assert.deepEqual(ids({ sort: 'a-z' }), ['3', '2', '1']);
  assert.deepEqual(ids({ sort: 'z-a' }), ['1', '2', '3']);
  assert.deepEqual(records.map(row => row.id), ['1', '2', '3']);
});
test('combines status, department, inclusive dates and requested information', () => {
  assert.deepEqual(ids({ status: 'Regular Attender', department: 'ymd', from: '2026-01-02', to: '2026-01-02', info: ['Volunteer'] }), ['2']);
  assert.deepEqual(ids({ to: '2025-12-31' }), ['1']);
  assert.deepEqual(ids({ status: '1st Time Guest' }), ['3', '1']);
});
test('searches names in either order, email and formatted phone numbers', () => {
  assert.deepEqual(ids({ search: 'john alpha' }), ['2']);
  assert.deepEqual(ids({ search: 'JOHN@EXAMPLE' }), ['2']);
  assert.equal(ids({ search: '09123456789' }).length, 3);
  assert.deepEqual(ids({ search: 'nobody' }), []);
});
test('loads every page and rejects partial, duplicate and changing copies', async () => {
  const pages = [];
  const all = await loadSnapshot(async page => {
    pages.push(page);
    return { status: 'success', data: page === 1 ? records.slice(0, 2) : records.slice(2), pagination: { total: 3, pages: 2 } };
  });
  assert.deepEqual(pages, [1, 2]);
  assert.equal(all.length, 3);
  await assert.rejects(loadSnapshot(async () => ({ status: 'success', data: records.slice(0, 1), pagination: { total: 3, pages: 1 } })), /Incomplete/);
  await assert.rejects(loadSnapshot(async page => ({ status: 'success', data: [records[0]], pagination: { total: page === 1 ? 2 : 3, pages: 2 } })), /changed/);
  await assert.rejects(loadSnapshot(async () => ({ status: 'success', data: [records[0], records[0]], pagination: { total: 2, pages: 1 } })), /Incomplete/);
  await assert.rejects(loadSnapshot(async () => ({ status: 'error', message: 'Please sign in' })), /Please sign in/);
});
test('stores only records, expires old copies, removes invalid copies and handles quota errors', () => {
  const storage = new Map();
  globalThis.localStorage = { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value), removeItem: key => storage.delete(key) };
  try {
    assert.equal(saveSnapshot(records, Date.now()), true);
    assert.equal(readSnapshot().records.length, 3);
    assert.deepEqual(Object.keys(JSON.parse(storage.get(snapshotKey))).sort(), ['records', 'savedAt']);
    saveSnapshot(records, Date.now() - snapshotLifetime);
    assert.equal(readSnapshot(), null);
    assert.equal(storage.has(snapshotKey), false);
    storage.set(snapshotKey, '{bad');
    assert.equal(readSnapshot(), null);
    saveSnapshot(records, Date.now());
    clearSnapshot();
    assert.equal(readSnapshot(), null);
    localStorage.setItem = () => { throw new Error('Quota exceeded'); };
    assert.equal(saveSnapshot(records, Date.now()), false);
  } finally { delete globalThis.localStorage; }
});
