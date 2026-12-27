import fs from 'node:fs/promises';
import path from 'node:path';

export function joinUrl(base, route) {
  return String(base || '').replace(/\/+$/, '') + route;
}

export async function readJson(file) {
  return JSON.parse(await fs.readFile(file, 'utf8'));
}

export async function requestJson(url, options = {}, timeoutMs = 60000) {
  const res = await fetch(url, { ...options, signal: AbortSignal.timeout(timeoutMs) });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch (e) { data = null; }
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} ${url}: ${(text || '').slice(0, 300)}`);
  }
  return data;
}

export async function uploadImage(base, apiPrefix, filePath, name, headers = {}) {
  const buf = await fs.readFile(filePath);
  const form = new FormData();
  form.append('image', new Blob([buf], { type: 'image/png' }), name);
  form.append('subfolder', 'prep-agent');
  form.append('type', 'input');
  form.append('overwrite', 'true');
  const res = await fetch(joinUrl(base, `${apiPrefix}/upload/image`), {
    method: 'POST', body: form, headers, signal: AbortSignal.timeout(60000)
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`upload failed HTTP ${res.status}: ${text.slice(0, 200)}`);
  const data = JSON.parse(text);
  if (!data.name) throw new Error('upload did not return a filename');
  return [data.subfolder, data.name].filter(Boolean).join('/');
}

export async function submitPrompt(base, apiPrefix, workflow, headers = {}, clientId = 'prep-agent') {
  return requestJson(joinUrl(base, `${apiPrefix}/prompt`), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify({ prompt: workflow, client_id: clientId })
  }, 60000);
}

export async function waitForHistory(base, apiPrefix, promptId, headers = {}, timeoutMs = 900000, onTick) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const history = await requestJson(joinUrl(base, `${apiPrefix}/history/${encodeURIComponent(promptId)}`), { headers }, 30000);
    if (history && history[promptId]) {
      const task = history[promptId];
      const status = task.status || {};
      if (status.status_str === 'error') {
        const messages = (status.messages || []).filter(m => m[0] === 'execution_error');
        const detail = messages.map(m => m[1]?.exception_message || m[1]?.message || '').join('; ').slice(0, 500);
        throw new Error('ComfyUI execution error: ' + (detail || 'unknown'));
      }
      return task;
    }
    if (onTick) onTick(Math.round((Date.now() - started) / 1000));
    await new Promise(r => setTimeout(r, 2000));
  }
  throw new Error('ComfyUI timeout after ' + Math.round(timeoutMs / 1000) + 's');
}

export function outputImages(task) {
  const out = [];
  for (const node of Object.values(task.outputs || {})) {
    for (const key of ['images', 'gifs', 'videos']) {
      for (const f of node[key] || []) {
        if (f && f.filename && (f.type || 'output') === 'output') out.push(f);
      }
    }
  }
  return out;
}

export async function downloadFile(base, apiPrefix, file, headers = {}) {
  const q = new URLSearchParams({
    filename: file.filename,
    subfolder: file.subfolder || '',
    type: file.type || 'output'
  });
  const res = await fetch(joinUrl(base, `${apiPrefix}/view?${q.toString()}`), {
    headers, signal: AbortSignal.timeout(120000)
  });
  if (!res.ok) throw new Error(`download failed HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}
