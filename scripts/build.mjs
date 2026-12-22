// Собирает игру в один файл dist/index.html (его можно открыть двойным щелчком).
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
const worker = { name: 'worker', setup(b) {
  b.onResolve({ filter: /^worker:/ }, a => ({ path: path.resolve(a.resolveDir, a.path.slice(7)), namespace: 'wk' }));
  b.onLoad({ filter: /.*/, namespace: 'wk' }, async a => ({ contents: (await build({ entryPoints: [a.path], bundle: true, minify: true, write: false, format: 'iife' })).outputFiles[0].text, loader: 'text' }));
} };
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, write: false, outdir: 'dist', format: 'iife', target: 'chrome110', charset: 'utf8', loader: { '.jpg': 'dataurl' }, plugins: [worker] });
const get = e => r.outputFiles.find(f => f.path.endsWith(e)).text;
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/index.html', fs.readFileSync('src/index.html', 'utf8').replace('/*CSS*/', () => get('.css')).replace('/*JS*/', () => get('.js').replaceAll('</script', '<\\/script')));
console.log('dist/index.html', (fs.statSync('dist/index.html').size / 1024).toFixed(0), 'КБ');
if (process.argv.includes('--serve')) http.createServer((q, s) => { s.setHeader('content-type', 'text/html; charset=utf-8'); s.setHeader('cache-control', 'no-store'); s.end(fs.readFileSync('dist/index.html')); }).listen(5173, '0.0.0.0', () => console.log('http://localhost:5173'));
