// Writes the list of files to fetch ahead into index.html, so that a slow connection does not wait for one import after another.
// Run after adding or removing a module: node tools/preload.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), files = new Set(), A = '<!-- preload -->', B = '<!-- /preload -->';
const spec = s => s === 'three' ? 'vendor/three/three.module.js' : s.startsWith('three/addons/') ? 'vendor/three/addons/' + s.slice(13) : null;
function visit(f) { // follow static and dynamic imports from the entry module
  if (files.has(f)) return; files.add(f); if (f.endsWith('wood-data.js')) return; const src = fs.readFileSync(path.join(root, f), 'utf8').replace(/^\s*\*.*$/gm, '');
  for (const [, s] of src.matchAll(/(?:^|[;\s])(?:import|export)\b[^;'"]*?from\s*['"]([^'"]+)['"]|import\(['"]([^'"]+)['"]\)/g).map(m => [0, m[1] || m[2]])) { const t = spec(s) || path.posix.normalize(path.posix.join(path.posix.dirname(f), s)); if (fs.existsSync(path.join(root, t))) visit(t); }
}
visit('js/main.js'); for (const [, p] of fs.readFileSync(path.join(root, 'js/main.js'), 'utf8').matchAll(/\['\w+', '\.\/([\w/.-]+\.js)'/g)) visit('js/' + p);
for (const m of fs.readdirSync(path.join(root, 'js/fish/models'))) if (m.endsWith('.js')) visit('js/fish/models/' + m);
const at = path.join(root, 'index.html'), html = fs.readFileSync(at, 'utf8'), i = html.indexOf(A), j = html.indexOf(B); if (i < 0 || j < 0) throw new Error('markers missing in index.html');
fs.writeFileSync(at, html.slice(0, i + A.length) + '\n' + [...files].filter(f => f !== 'js/main.js').map(f => `<link rel="modulepreload" href="${f}">`).join('\n') + '\n' + html.slice(j)); console.log(files.size, 'files');
