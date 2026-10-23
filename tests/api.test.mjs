import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = (await readFile(new URL('../src/services/api.ts', import.meta.url), 'utf8'))
  .replaceAll('import.meta.env', '({})');
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const { apiService } = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`);

test('only a successful server login authorizes subsequent admin requests', async (context) => {
  const requests = [];
  context.mock.method(globalThis, 'fetch', async (url, options) => {
    requests.push({ url, ...options });
    return Response.json({ status: 'success', data: { token: 'server-token', expiresIn: 3600 } });
  });
  await apiService.login('password');
  assert.ok(apiService.sessionExpiresAt > Date.now());
  await apiService.getSubmissions({ attendeesStatus: 'Regular Attender', page: 2 });
  assert.deepEqual(JSON.parse(requests[0].body), { password: 'password' });
  assert.equal(requests[0].headers.Authorization, undefined);
  assert.equal(requests[1].headers.Authorization, 'Bearer server-token');
  assert.match(requests[1].url, /attendeesStatus=Regular\+Attender/);
  assert.equal(requests[1].cache, 'no-store');
  apiService.logout();
  assert.equal(apiService.sessionExpiresAt, 0);
  await apiService.getStats();
  assert.equal(requests[2].headers.Authorization, undefined);
});

test('an expired session clears the token and requests a sign-in', async (context) => {
  context.mock.method(console, 'error', () => {});
  let count = 0;
  const events = [];
  context.mock.method(globalThis, 'fetch', async () => {
    if (++count === 1) return Response.json({ status: 'success', data: { token: 'expired' } });
    return Response.json({ status: 'error', message: 'Please sign in' }, { status: 401 });
  });
  globalThis.window = { dispatchEvent: event => events.push(event.type) };
  context.after(() => { delete globalThis.window; });
  await apiService.login('password');
  const result = await apiService.getStats();
  assert.equal(result.status, 'error');
  assert.deepEqual(events, ['admin-session-expired']);
});
