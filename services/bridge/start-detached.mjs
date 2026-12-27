// 以脱离控制台的方式拉起桥接，避免父会话结束时收到 Ctrl+C 被杀
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const out = fs.openSync(path.join(root, 'services/bridge/server.out.log'), 'a');
const err = fs.openSync(path.join(root, 'services/bridge/server.err.log'), 'a');
const child = spawn(process.execPath, [path.join(root, 'services/bridge/server.mjs')], {
  cwd: root,
  detached: true,
  stdio: ['ignore', out, err],
  windowsHide: true
});
child.unref();
console.log('bridge detached pid=' + child.pid);