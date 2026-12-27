import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BASE = __dirname;

let html = fs.readFileSync(path.join(BASE, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(BASE, 'styles.css'), 'utf8');
const presets = fs.readFileSync(path.join(BASE, 'presets.js'), 'utf8');
const compile = fs.readFileSync(path.join(BASE, 'compile.js'), 'utf8');
const lint = fs.readFileSync(path.join(BASE, 'lint.js'), 'utf8');
const rules = ['beat', 'shot-grammar', 'physicalize', 'cinematic'].map(n => fs.readFileSync(path.join(BASE, 'rules', n + '.js'), 'utf8'));
const director = fs.readFileSync(path.join(BASE, 'director.js'), 'utf8');
const core = fs.readFileSync(path.join(BASE, 'core.js'), 'utf8');
const ui = fs.readFileSync(path.join(BASE, 'ui.js'), 'utf8');

html = html.replace('<link rel="stylesheet" href="styles.css">', () => '<style>\n' + css + '\n</style>');
html = html.replace('<script src="presets.js"></script>', () => '<script>\n' + presets + '\n</script>');
html = html.replace('<script src="compile.js"></script>', () => '<script>\n' + compile + '\n</script>');
html = html.replace('<script src="lint.js"></script>', () => '<script>\n' + lint + '\n</script>');
rules.forEach((code, i) => {
  const tag = '<script src="rules/' + ['beat', 'shot-grammar', 'physicalize', 'cinematic'][i] + '.js"></script>';
  html = html.replace(tag, () => '<script>\n' + code + '\n</script>');
});
html = html.replace('<script src="director.js"></script>', () => '<script>\n' + director + '\n</script>');
html = html.replace('<script src="core.js"></script>', () => '<script>\n' + core + '\n</script>');
const bridgeRaw = String(process.env.PREP_BRIDGE_URL || '').trim();
const sameOriginBridge = /^(same-origin|\/)$/i.test(bridgeRaw);
const bridgeUrl = sameOriginBridge ? '' : bridgeRaw.replace(/\/+$/, '');
if (bridgeUrl && !/^https?:\/\//i.test(bridgeUrl)) throw new Error('PREP_BRIDGE_URL must be http(s)://... or same-origin');
if (sameOriginBridge || bridgeUrl) {
  const safeBridge = JSON.stringify(bridgeUrl).replace(/</g, '\\u003c');
  html = html.replace('<script src="ui.js"></script>', () => '<script>window.PREP_BRIDGE_URL = ' + safeBridge + ';</script>\n<script src="ui.js"></script>');
}
html = html.replace('<script src="ui.js"></script>', () => '<script>\n' + ui + '\n</script>');

const leftovers = ['styles.css', 'presets.js', 'compile.js', 'lint.js', 'core.js', 'ui.js', 'director.js', 'rules/beat.js', 'rules/shot-grammar.js', 'rules/physicalize.js', 'rules/cinematic.js'];
const searchModules = [
  ['vendor/minisearch-7.1.2/dist/umd/index.js', 'vendor/minisearch-7.1.2/LICENSE.txt'],
  ['vendor/framewright/moves.js', 'vendor/framewright/LICENSE'],
  ['rules/preset-search.js'],
  ['rules/shot-reference-data.js'],
  ['rules/shot-reference.js'],
  ['vendor/js-yaml-5.6.0/browser.js','vendor/js-yaml-5.6.0/LICENSE'],
  ['vendor/exceljs-4.4.0/browser.js','vendor/exceljs-4.4.0/LICENSE'],
  ['vendor/mammoth-1.13.1/browser.js','vendor/mammoth-1.13.1/LICENSE'],
  ['vendor/papaparse-5.7.1/browser.js','vendor/papaparse-5.7.1/LICENSE'],
  ['vendor/diff-9.0.0/browser.js','vendor/diff-9.0.0/LICENSE'],
  ['vendor/production/browser.js','vendor/production/LICENSE'],
  ['rules/production-records.js'],
  ['rules/workflow.js'],
  ['rules/handoff.js'],
  ['rules/documents.js'],
  ['rules/import-records.js'],
  ['rules/workflow-panel.js'],
  ['rules/revisions.js'],
  ['rules/revision-panel.js'],
  ['rules/scene-state.js'],
  ['rules/spatial.js'],
  ['rules/production.js'],
  ['rules/production-delivery.js'],
  ['rules/shot-context.js'],
  ['rules/production-run.js'],
  ['rules/production-queue.js'],
  ['rules/production-panel.js']
];
let searchSource = '';
for (const [file, license] of searchModules) {
  const tag = '<script src="' + file + '"></script>';
  if (!html.includes(tag)) throw new Error('missing script: ' + file);
  const notice = license ? '/*!\n' + fs.readFileSync(path.join(BASE, license), 'utf8') + '\n*/\n' : '';
  const js = notice + fs.readFileSync(path.join(BASE, file), 'utf8').replace(/^\/\/# sourceMappingURL=.*$/gm, '');
  html = html.replace(tag, () => '<script>\n' + js + '\n</script>');
  searchSource += js;
  leftovers.push(file);
}
const stuck = leftovers.filter(f => html.includes('src="' + f + '"') || html.includes('href="' + f + '"'));
if (stuck.length) throw new Error('inline failed: ' + stuck.join(', '));

// 构建戳：时间 + 源码短哈希，刷新后一眼可辨加载的是哪一版
const crypto = await import('node:crypto');
const h = crypto.createHash('sha1').update(core + ui + compile + searchSource).digest('hex').slice(0, 6);
const d = new Date();
const pad = n => String(n).padStart(2, '0');
const stamp = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())} · ${h}`;
html = html.replace(/__BUILD_STAMP__/g, () => stamp);

const out = path.join(BASE, '预演室_单文件版.html');
fs.writeFileSync(out, html, 'utf8');
console.log('written', out, (fs.statSync(out).size / 1024).toFixed(0) + ' KB');
const siteDir = path.join(BASE, 'site');
fs.mkdirSync(siteDir, { recursive: true });
const siteOut = path.join(siteDir, 'index.html');
fs.writeFileSync(siteOut, html, 'utf8');
fs.writeFileSync(path.join(siteDir, '.nojekyll'), '');
console.log('written', siteOut, (fs.statSync(siteOut).size / 1024).toFixed(0) + ' KB');
