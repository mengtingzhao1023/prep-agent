import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const port = 18000 + Math.floor(Math.random() * 1000);
const base = `http://127.0.0.1:${port}`;
const origin = 'https://mengtingzhao1023.github.io';
const child = spawn(process.execPath, [path.join(root, 'services/bridge/server.mjs')], {
  cwd: root,
  env: {
    ...process.env,
    HOST: '127.0.0.1',
    PORT: String(port),
    PUBLIC_DEMO: '1',
    ALLOWED_ORIGINS: origin,
    AI_API_KEY: 'test-only-secret-key',
    LLM_BASE_URL: 'http://127.0.0.1:9/v1',
    LLM_MODEL: 'test-model',
    LLM_RATE_LIMIT_PER_HOUR: '2',
    LLM_DAILY_REQUESTS: '100'
  },
  stdio: ['ignore', 'pipe', 'pipe']
});

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

async function waitForServer() {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(base + '/health');
      if (r.ok) return;
    } catch {}
    await new Promise(r => setTimeout(r, 100));
  }
  throw new Error('public demo server did not start');
}

try {
  await waitForServer();

  const statusRes = await fetch(base + '/llm/status', { headers: { Origin: origin } });
  const statusText = await statusRes.text();
  assert(statusRes.status === 200, 'llm/status should be 200');
  assert(statusRes.headers.get('access-control-allow-origin') === origin, 'allowed origin should be reflected');
  assert(!statusText.includes('test-only-secret-key') && !JSON.parse(statusText).apiKey, 'status must not leak API key');
  const status = JSON.parse(statusText);
  assert(status.hasKey === true, 'server env key should be visible as hasKey');
  assert(status.publicDemo === true && status.keyManagedByServer === true, 'public demo flags missing');

  const preflight = await fetch(base + '/llm/status', { method: 'OPTIONS', headers: { Origin: origin } });
  assert(preflight.status === 204 && preflight.headers.get('access-control-allow-origin') === origin, 'preflight CORS failed');

  const deniedOrigin = await fetch(base + '/llm/status', { headers: { Origin: 'https://evil.example' } });
  assert(deniedOrigin.status === 200 && !deniedOrigin.headers.get('access-control-allow-origin'), 'disallowed origin must not receive CORS allow header');

  const blockedLoad = await fetch(base + '/project/load?name=x', { headers: { Origin: origin } });
  assert(blockedLoad.status === 403 && (await blockedLoad.json()).code === 'PUBLIC_DEMO_FORBIDDEN', 'project API must be blocked in public demo');

  const blockedConfig = await fetch(base + '/llm/config', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin }, body: '{"baseUrl":"https://evil.example"}'
  });
  assert(blockedConfig.status === 403, 'llm/config must be blocked in public demo');

  const ip = '203.0.113.10';
  const requestOnce = () => fetch(base + '/llm/digest', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin, 'X-Forwarded-For': ip }, body: '{}'
  });
  const first = await requestOnce();
  const second = await requestOnce();
  const third = await requestOnce();
  assert(first.status === 400 && second.status === 400, 'empty digest requests should stop before LLM call');
  assert(third.status === 429, 'per-IP hourly rate limit should trigger on third request');
  assert(Number(third.headers.get('retry-after')) > 0, '429 should include Retry-After');

  console.log('public-demo-test PASS: env key, CORS whitelist, route lock and rate limit verified');
} finally {
  child.kill('SIGTERM');
  await new Promise(r => setTimeout(r, 150));
}